import {
  caddr,
  cadr,
  car,
  Constants,
  COS,
  iscons,
  isdouble,
  isNumericAtom,
  ispower,
  isrational,
  istensor,
  noexpand,
  SECRETX,
  Tensor,
  U
} from '../runtime/defs';
import { alloc_tensor } from '../runtime/alloc';
import { constantSign, hasSymbol } from './assume';
import { imag } from './imag';
import { real } from './real';
import { stop } from '../runtime/run';
import { symbol } from '../runtime/symbol';
import { Find } from '../runtime/find';
import { add, subtract } from './add';
import { adj } from './adj';
import { integer, nativeDouble } from './bignum';
import { det } from './det';
import { withFractions } from './decimals';
import { Eval } from './eval';
import { gcd } from './gcd';
import { isinteger, isZeroAtomOrTensor } from './is';
import { divide, multiply, negate } from './multiply';
import { roots } from './roots';
import { simplify } from './simplify';
import { subst } from './subst';
import { check_tensor_dimensions } from './tensor';

// rref(M): reduced row echelon form, exact arithmetic.
export function Eval_rref(p1: U) {
  const [rows] = rowReduce(matrixArg(p1, 'rref'));
  return matrix(rows);
}

// matrixrank(M): number of pivots, the same as rank(M) for a matrix
export function Eval_matrixrank(p1: U) {
  return integer(matrixRank(matrixArg(p1, 'matrixrank')));
}

export function matrixRank(A: Tensor): number {
  return rowReduce(A)[1].length;
}

// nullspace(M): a matrix whose rows are a basis of the null space. One
// vector per free column: 1 there, minus the rref entries at the pivots.
// With no free column the only solution is the zero vector, returned as the
// single row, since there is no empty-list value.
export function Eval_nullspace(p1: U) {
  return withFractions((M: Tensor) => {
    const basis = nullBasis(M);
    return matrix(basis.length ? basis : [new Array(M.dim[1]).fill(Constants.zero)]);
  }, matrixArg(p1, 'nullspace'));
}

export function nullBasis(M: Tensor): U[][] {
  const n = M.dim[1];
  const [rows, pivots] = rowReduce(M);
  const basis: U[][] = [];
  for (let free = 0; free < n; free++) {
    if (pivots.includes(free)) {
      continue;
    }
    const v: U[] = new Array(n).fill(Constants.zero);
    v[free] = Constants.one;
    pivots.forEach((col, i) => (v[col] = negate(rows[i][free])));
    basis.push(v);
  }
  return basis;
}

// eigenvalues(M): the distinct roots of det(M-x*I), for any square matrix
// whose characteristic polynomial roots() can factor. (eigenval is the
// numerical one for symmetric matrices.)
export function Eval_eigenvalues(p1: U) {
  return withFractions((M: Tensor) => list(eigenvalues(M)), squareArg(p1, 'eigenvalues'));
}

// eigenvectors(M): the rows are a basis of each eigenspace, grouped in the
// order of eigenvalues(M). Fewer than n rows: M is not diagonalizable.
export function Eval_eigenvectors(p1: U) {
  return withFractions(eigenvectors, squareArg(p1, 'eigenvectors'));
}

function eigenvectors(M: Tensor): U {
  const values = eigenvalues(M);
  const hard = M.elem.every(isNumericAtom) && values.length === M.dim[0] && values.some(isCubicRoot);
  const v = hard && polynomialEigenvector(M);
  return matrix(
    ([] as U[][]).concat(
      ...values.map((lambda) => {
        if (v && isCubicRoot(lambda)) {
          return [v.map((e) => noexpand(Eval, subst(e, symbol(SECRETX), lambda)))];
        }
        const basis = nullBasis(shift(M, lambda));
        if (!basis.length) {
          // M-lambda*I is singular: a zero rowReduce cannot recognise
          stop(`eigenvectors: M-lambda*I not recognised as singular for lambda = ${lambda}`);
        }
        return basis;
      })
    )
  );
}

// The root of a cubic in radicals or as a cosine: elimination with it takes
// seconds to minutes
function isCubicRoot(p: U): boolean {
  return (
    car(p) === symbol(COS) ||
    (ispower(p) && isrational(caddr(p)) && !isinteger(multiply(integer(2), caddr(p)))) ||
    (iscons(p) && p.tail().some(isCubicRoot))
  );
}

// For simple eigenvalues adj(M-x*I) = v*w^T at x = lambda, so adj(M-x*I)*u is
// an eigenvector for every one of them, unless w*u = 0. With
// u = [1,k,k^2,...] that happens for finitely many k, and exactly when the
// entries have a common zero with the characteristic polynomial.
function polynomialEigenvector(M: Tensor): U[] {
  const A = shift(M, symbol(SECRETX));
  const p = det(A);
  const rows = adj(A) as Tensor;
  const n = M.dim[0];
  for (let k = 0; ; k++) {
    const v = Array.from({ length: n }, (_, i) =>
      rows.elem
        .slice(i * n, (i + 1) * n)
        .reduce((sum: U, e, j) => add(sum, multiply(e, integer(k ** j))), Constants.zero)
    );
    if (!Find(v.reduce(gcd, p), symbol(SECRETX))) {
      return v;
    }
  }
}

export function eigenvalues(M: Tensor): U[] {
  const x = symbol(SECRETX);
  const r = roots(det(shift(M, x)), x);
  return istensor(r) ? r.tensor.elem : [r];
}

// M - lambda*I
export function shift(M: Tensor, lambda: U): Tensor {
  const n = M.dim[0];
  return matrix(
    Array.from({ length: n }, (_, i) =>
      M.elem
        .slice(i * n, (i + 1) * n)
        .map((e, j) => (i === j ? subtract(e, lambda) : e))
    )
  );
}

function squareArg(p1: U, name: string): Tensor {
  const M = Eval(cadr(p1));
  if (!istensor(M) || M.ndim !== 2 || M.dim[0] !== M.dim[1]) {
    stop(name + ': square matrix expected');
  }
  return M as Tensor;
}

function list(elems: U[]): Tensor {
  const T = alloc_tensor(elems.length);
  T.ndim = 1;
  T.dim = [elems.length];
  T.elem = elems;
  return T;
}

function matrixArg(p1: U, name: string): Tensor {
  const M = Eval(cadr(p1));
  if (!istensor(M) || M.ndim !== 2) {
    stop(name + ': matrix expected');
  }
  return M as Tensor;
}

export function matrix(rows: U[][]): Tensor {
  const n = rows[0].length;
  const T = alloc_tensor(rows.length * n);
  T.ndim = 2;
  T.dim = [rows.length, n];
  T.elem = ([] as U[]).concat(...rows);
  check_tensor_dimensions(T);
  return T;
}

// Gauss-Jordan elimination. Returns the reduced rows and the pivot columns.
// The pivot is the first entry of the column that is not identically zero,
// so a symbolic entry counts as nonzero, as in other CAS. Symbolic entries
// are simplified after each step, otherwise zeros such as d/(d-b*c/a)-...
// are not recognised.
export function rowReduce(M: Tensor): [U[][], number[]] {
  const tidy = (e: U) => {
    if (isNumericAtom(e)) {
      return e;
    }
    e = simplify(e);
    return isHiddenZero(e) ? Constants.zero : e;
  };
  // 0.3-3*0.1 = 5.6e-17 is a rounding error, not a pivot
  const minus = (a: U, b: U) => {
    const d = subtract(a, b);
    return isdouble(d) && isNumericAtom(a) && Math.abs(d.d) < 1e-12 * Math.abs(nativeDouble(a))
      ? Constants.zero
      : d;
  };
  const [m, n] = M.dim;
  const R: U[][] = [];
  for (let i = 0; i < m; i++) {
    const row = M.elem.slice(i * n, (i + 1) * n);
    R.push(row.map((e) => (isHiddenZero(e) ? Constants.zero : e)));
  }

  const pivots: number[] = [];
  for (let c = 0, r = 0; c < n && r < m; c++) {
    const p = R.findIndex((row, i) => i >= r && !isZeroAtomOrTensor(row[c]));
    if (p < 0) {
      continue;
    }
    [R[r], R[p]] = [R[p], R[r]];
    const pivot = R[r][c];
    R[r] = R[r].map((e) => tidy(divide(e, pivot)));
    for (let i = 0; i < m; i++) {
      const f = R[i][c];
      if (i !== r && !isZeroAtomOrTensor(f)) {
        R[i] = R[i].map((e, j) => tidy(minus(e, multiply(f, R[r][j]))));
      }
    }
    pivots.push(c);
    r++;
  }
  return [R, pivots];
}

// a constant such as 8*cos(pi/9)^3-6*cos(pi/9)-1 or a difference of Cardano
// radicals that simplify does not reduce to 0: certified sign 0, for complex
// ones of the real and the imaginary part
function isHiddenZero(e: U): boolean {
  if (isNumericAtom(e) || hasSymbol(e)) {
    return false;
  }
  const sign = constantSign(e);
  if (sign !== undefined) {
    return sign === 0;
  }
  return constantSign(real(e)) === 0 && constantSign(imag(e)) === 0;
}
