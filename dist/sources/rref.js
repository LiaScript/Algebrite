"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rowReduce = exports.matrix = exports.shift = exports.eigenvalues = exports.Eval_eigenvectors = exports.Eval_eigenvalues = exports.nullBasis = exports.Eval_nullspace = exports.matrixRank = exports.Eval_matrixrank = exports.Eval_rref = void 0;
const defs_1 = require("../runtime/defs");
const alloc_1 = require("../runtime/alloc");
const assume_1 = require("./assume");
const imag_1 = require("./imag");
const real_1 = require("./real");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const find_1 = require("../runtime/find");
const add_1 = require("./add");
const adj_1 = require("./adj");
const bignum_1 = require("./bignum");
const det_1 = require("./det");
const decimals_1 = require("./decimals");
const eval_1 = require("./eval");
const gcd_1 = require("./gcd");
const is_1 = require("./is");
const multiply_1 = require("./multiply");
const roots_1 = require("./roots");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
const tensor_1 = require("./tensor");
// rref(M): reduced row echelon form, exact arithmetic.
function Eval_rref(p1) {
    const [rows] = rowReduce(matrixArg(p1, 'rref'));
    return matrix(rows);
}
exports.Eval_rref = Eval_rref;
// matrixrank(M): number of pivots, the same as rank(M) for a matrix
function Eval_matrixrank(p1) {
    return bignum_1.integer(matrixRank(matrixArg(p1, 'matrixrank')));
}
exports.Eval_matrixrank = Eval_matrixrank;
function matrixRank(A) {
    return rowReduce(A)[1].length;
}
exports.matrixRank = matrixRank;
// nullspace(M): a matrix whose rows are a basis of the null space. One
// vector per free column: 1 there, minus the rref entries at the pivots.
// With no free column the only solution is the zero vector, returned as the
// single row, since there is no empty-list value.
function Eval_nullspace(p1) {
    return decimals_1.withFractions((M) => {
        const basis = nullBasis(M);
        return matrix(basis.length ? basis : [new Array(M.dim[1]).fill(defs_1.Constants.zero)]);
    }, matrixArg(p1, 'nullspace'));
}
exports.Eval_nullspace = Eval_nullspace;
function nullBasis(M) {
    const n = M.dim[1];
    const [rows, pivots] = rowReduce(M);
    const basis = [];
    for (let free = 0; free < n; free++) {
        if (pivots.includes(free)) {
            continue;
        }
        const v = new Array(n).fill(defs_1.Constants.zero);
        v[free] = defs_1.Constants.one;
        pivots.forEach((col, i) => (v[col] = multiply_1.negate(rows[i][free])));
        basis.push(v);
    }
    return basis;
}
exports.nullBasis = nullBasis;
// eigenvalues(M): the distinct roots of det(M-x*I), for any square matrix
// whose characteristic polynomial roots() can factor. (eigenval is the
// numerical one for symmetric matrices.)
function Eval_eigenvalues(p1) {
    return decimals_1.withFractions((M) => list(eigenvalues(M)), squareArg(p1, 'eigenvalues'));
}
exports.Eval_eigenvalues = Eval_eigenvalues;
// eigenvectors(M): the rows are a basis of each eigenspace, grouped in the
// order of eigenvalues(M). Fewer than n rows: M is not diagonalizable.
function Eval_eigenvectors(p1) {
    return decimals_1.withFractions(eigenvectors, squareArg(p1, 'eigenvectors'));
}
exports.Eval_eigenvectors = Eval_eigenvectors;
function eigenvectors(M) {
    const values = eigenvalues(M);
    const hard = M.elem.every(defs_1.isNumericAtom) && values.length === M.dim[0] && values.some(isCubicRoot);
    const v = hard && polynomialEigenvector(M);
    return matrix([].concat(...values.map((lambda) => {
        if (v && isCubicRoot(lambda)) {
            return [v.map((e) => defs_1.noexpand(eval_1.Eval, subst_1.subst(e, symbol_1.symbol(defs_1.SECRETX), lambda)))];
        }
        const basis = nullBasis(shift(M, lambda));
        if (!basis.length) {
            // M-lambda*I is singular: a zero rowReduce cannot recognise
            run_1.stop(`eigenvectors: M-lambda*I not recognised as singular for lambda = ${lambda}`);
        }
        return basis;
    })));
}
// The root of a cubic in radicals or as a cosine: elimination with it takes
// seconds to minutes
function isCubicRoot(p) {
    return (defs_1.car(p) === symbol_1.symbol(defs_1.COS) ||
        (defs_1.ispower(p) && defs_1.isrational(defs_1.caddr(p)) && !is_1.isinteger(multiply_1.multiply(bignum_1.integer(2), defs_1.caddr(p)))) ||
        (defs_1.iscons(p) && p.tail().some(isCubicRoot)));
}
// For simple eigenvalues adj(M-x*I) = v*w^T at x = lambda, so adj(M-x*I)*u is
// an eigenvector for every one of them, unless w*u = 0. With
// u = [1,k,k^2,...] that happens for finitely many k, and exactly when the
// entries have a common zero with the characteristic polynomial.
function polynomialEigenvector(M) {
    const A = shift(M, symbol_1.symbol(defs_1.SECRETX));
    const p = det_1.det(A);
    const rows = adj_1.adj(A);
    const n = M.dim[0];
    for (let k = 0;; k++) {
        const v = Array.from({ length: n }, (_, i) => rows.elem
            .slice(i * n, (i + 1) * n)
            .reduce((sum, e, j) => add_1.add(sum, multiply_1.multiply(e, bignum_1.integer(Math.pow(k, j)))), defs_1.Constants.zero));
        if (!find_1.Find(v.reduce(gcd_1.gcd, p), symbol_1.symbol(defs_1.SECRETX))) {
            return v;
        }
    }
}
function eigenvalues(M) {
    const x = symbol_1.symbol(defs_1.SECRETX);
    const r = roots_1.roots(det_1.det(shift(M, x)), x);
    return defs_1.istensor(r) ? r.tensor.elem : [r];
}
exports.eigenvalues = eigenvalues;
// M - lambda*I
function shift(M, lambda) {
    const n = M.dim[0];
    return matrix(Array.from({ length: n }, (_, i) => M.elem
        .slice(i * n, (i + 1) * n)
        .map((e, j) => (i === j ? add_1.subtract(e, lambda) : e))));
}
exports.shift = shift;
function squareArg(p1, name) {
    const M = eval_1.Eval(defs_1.cadr(p1));
    if (!defs_1.istensor(M) || M.ndim !== 2 || M.dim[0] !== M.dim[1]) {
        run_1.stop(name + ': square matrix expected');
    }
    return M;
}
function list(elems) {
    const T = alloc_1.alloc_tensor(elems.length);
    T.ndim = 1;
    T.dim = [elems.length];
    T.elem = elems;
    return T;
}
function matrixArg(p1, name) {
    const M = eval_1.Eval(defs_1.cadr(p1));
    if (!defs_1.istensor(M) || M.ndim !== 2) {
        run_1.stop(name + ': matrix expected');
    }
    return M;
}
function matrix(rows) {
    const n = rows[0].length;
    const T = alloc_1.alloc_tensor(rows.length * n);
    T.ndim = 2;
    T.dim = [rows.length, n];
    T.elem = [].concat(...rows);
    tensor_1.check_tensor_dimensions(T);
    return T;
}
exports.matrix = matrix;
// Gauss-Jordan elimination. Returns the reduced rows and the pivot columns.
// The pivot is the first entry of the column that is not identically zero,
// so a symbolic entry counts as nonzero, as in other CAS. Symbolic entries
// are simplified after each step, otherwise zeros such as d/(d-b*c/a)-...
// are not recognised.
function rowReduce(M) {
    const tidy = (e) => {
        if (defs_1.isNumericAtom(e)) {
            return e;
        }
        e = simplify_1.simplify(e);
        return isHiddenZero(e) ? defs_1.Constants.zero : e;
    };
    // 0.3-3*0.1 = 5.6e-17 is a rounding error, not a pivot
    const minus = (a, b) => {
        const d = add_1.subtract(a, b);
        return defs_1.isdouble(d) && defs_1.isNumericAtom(a) && Math.abs(d.d) < 1e-12 * Math.abs(bignum_1.nativeDouble(a))
            ? defs_1.Constants.zero
            : d;
    };
    const [m, n] = M.dim;
    const R = [];
    for (let i = 0; i < m; i++) {
        const row = M.elem.slice(i * n, (i + 1) * n);
        R.push(row.map((e) => (isHiddenZero(e) ? defs_1.Constants.zero : e)));
    }
    const pivots = [];
    for (let c = 0, r = 0; c < n && r < m; c++) {
        const p = R.findIndex((row, i) => i >= r && !is_1.isZeroAtomOrTensor(row[c]));
        if (p < 0) {
            continue;
        }
        [R[r], R[p]] = [R[p], R[r]];
        const pivot = R[r][c];
        R[r] = R[r].map((e) => tidy(multiply_1.divide(e, pivot)));
        for (let i = 0; i < m; i++) {
            const f = R[i][c];
            if (i !== r && !is_1.isZeroAtomOrTensor(f)) {
                R[i] = R[i].map((e, j) => tidy(minus(e, multiply_1.multiply(f, R[r][j]))));
            }
        }
        pivots.push(c);
        r++;
    }
    return [R, pivots];
}
exports.rowReduce = rowReduce;
// a constant such as 8*cos(pi/9)^3-6*cos(pi/9)-1 or a difference of Cardano
// radicals that simplify does not reduce to 0: certified sign 0, for complex
// ones of the real and the imaginary part
function isHiddenZero(e) {
    if (defs_1.isNumericAtom(e) || assume_1.hasSymbol(e)) {
        return false;
    }
    const sign = assume_1.constantSign(e);
    if (sign !== undefined) {
        return sign === 0;
    }
    return assume_1.constantSign(real_1.real(e)) === 0 && assume_1.constantSign(imag_1.imag(e)) === 0;
}
