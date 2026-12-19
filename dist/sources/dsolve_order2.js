"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.besselBasis = exports.normalForm = exports.polynomialParticular = exports.exponentialPolynomials = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const besseli_1 = require("./besseli");
const besselj_1 = require("./besselj");
const bessely_1 = require("./bessely");
const coeff_1 = require("./coeff");
const denominator_1 = require("./denominator");
const derivative_1 = require("./derivative");
const dsolve_1 = require("./dsolve");
const eval_1 = require("./eval");
const integral_1 = require("./integral");
const is_1 = require("./is");
const lcm_1 = require("./lcm");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const rationalize_1 = require("./rationalize");
const roots_1 = require("./roots");
const rref_1 = require("./rref");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
// Solutions of a0 y + a1 y' + a2 y'' = 0 with coefficients that depend on x
// shortcut: no polynomial of a higher degree is looked for, raise it when a
// course needs the Legendre polynomial of degree 21
const HIGHEST_DEGREE = 20;
const isZero = (p) => is_1.isZeroAtomOrTensor(simplify_1.simplify(p));
const half = (p) => multiply_1.multiply(bignum_1.rational(1, 2), p);
// the coefficients of x^0, x^1, ..., none for 0, null when p is no polynomial
function coefficients(p, x) {
    p = eval_1.Eval(simplify_1.simplify(p)); // expanded
    if (!find_1.Find(p, x)) {
        return is_1.isZeroAtomOrTensor(p) ? [] : [p];
    }
    return is_1.ispolyexpandedform(p, x) ? coeff_1.coeff(p, x) : null;
}
const at = (cs, i) => cs[i] || defs_1.Constants.zero;
// Solutions exp(k x) v(x) or exp(k x^2/2) v(x) with a polynomial v, one for
// each k and the second one that belongs to a single v; none, one or two.
// Exponent and degree come from the highest powers of x: k is a zero of their
// coefficient, the degree d of v one of the coefficient after v = x^d.
function exponentialPolynomials(a, x) {
    var _a;
    for (let i = 0; i < 3; i++) {
        const D = denominator_1.denominator(rationalize_1.rationalize(a[i]));
        a = a.map((p) => multiply_1.multiply(p, D));
    }
    if (a.some((p) => coefficients(p, x) === null)) {
        return [];
    }
    const [a0, a1, a2] = a;
    const r = symbol_1.usr_symbol('$k');
    const sols = [];
    let second = null;
    for (const slope of [defs_1.Constants.one, x]) {
        const cs = a.map((p, j) => coefficients(multiply_1.multiply(p, power_1.power(slope, bignum_1.integer(j))), x));
        const top = Math.max(...cs.map((c) => c.length)) - 1;
        const L = polynomial(cs.map((c) => at(c, top)), r);
        for (const k of find_1.Find(L, r) ? roots_1.rootsList(L, r) : []) {
            if (assume_1.isReal(k) !== true || (slope === x && is_1.isZeroAtomOrTensor(k))) {
                continue;
            }
            const g1 = multiply_1.multiply(k, slope);
            const g2 = add_1.add(derivative_1.derivative(g1, x), multiply_1.multiply(g1, g1));
            // the equation of v in y = exp(g) v
            const b = [
                add_1.add(a0, add_1.add(multiply_1.multiply(a1, g1), multiply_1.multiply(a2, g2))),
                add_1.add(a1, multiply_1.multiply(bignum_1.integer(2), multiply_1.multiply(a2, g1))),
                a2,
            ];
            const v = polynomialSolution(b.map((p) => coefficients(p, x)), x);
            if (v) {
                const e = misc_1.exponential(slope === x ? half(multiply_1.multiply(g1, x)) : multiply_1.multiply(g1, x));
                const w = secondSolution(b, v, x);
                sols.push(multiply_1.multiply(e, v));
                second = w && multiply_1.multiply(e, w);
            }
        }
    }
    return (second ? [...sols.slice(0, 1), (_a = sols[1]) !== null && _a !== void 0 ? _a : second] : sols).slice(0, 2);
}
exports.exponentialPolynomials = exponentialPolynomials;
const upTo = (n) => Array.from({ length: n + 1 }, (_, i) => i);
const polynomial = (cs, x) => cs.reduce((sum, c, j) => add_1.add(sum, multiply_1.multiply(c, power_1.power(x, bignum_1.integer(j)))), defs_1.Constants.zero);
function polynomialSolution(b, x) {
    // x^j becomes the sum of image(i, j) x^i, i <= j + rise
    const image = (i, j) => [1, j, j * (j - 1)].reduce((sum, c, k) => add_1.add(sum, multiply_1.multiply(bignum_1.integer(c), at(b[k], i - j + k))), defs_1.Constants.zero);
    const rise = Math.max(...b.map((c, k) => c.length - 1 - k));
    for (const d of upTo(HIGHEST_DEGREE).filter((d) => isZero(image(d + rise, d)))) {
        const rows = upTo(d + rise).map((i) => upTo(d).map((j) => image(i, j)));
        const [v] = rows.length ? rref_1.nullBasis(rref_1.matrix(rows)) : [[defs_1.Constants.one]];
        if (v) {
            const D = v.filter(defs_1.isrational).map(denominator_1.denominator).reduce(lcm_1.lcm, defs_1.Constants.one); // 3*x^2-1
            return polynomial(v.map((c) => multiply_1.multiply(D, c)), x);
        }
    }
    return null;
}
// (1-x^2)^(-1/2) instead of (x^2-1)^(-1/2), which is the same up to a constant
const positiveAt0 = (W, x) => (defs_1.ismultiply(W) ? W.tail() : [W]).reduce((acc, q) => {
    const [base, n] = defs_1.ispower(q) ? [defs_1.cadr(q), defs_1.caddr(q)] : [q, defs_1.Constants.one];
    const isBelow = defs_1.isadd(base) && assume_1.isNegative(eval_1.Eval(subst_1.subst(base, x, defs_1.Constants.zero)));
    return multiply_1.multiply(acc, isBelow ? power_1.power(multiply_1.negate(base), n) : q);
}, defs_1.Constants.one);
// The solution W T + c v integral(W) beside the polynomial v, with the
// Wronskian W = exp(-integral(a1/a2)) and a polynomial T:
// a2 T'' - a1 T' + (a0 - a2 (a1/a2)') T + 2 c a2 v' = 0.
// log((1+x)/(1-x)) and Ei(x) are in the integral, where the one of W/v^2 has
// every zero of v in a log of its own.
function secondSolution([a0, a1, a2], v, x) {
    let W;
    try {
        W = positiveAt0(dsolve_1.stripAbs(simplify_1.simplify(misc_1.exponential(multiply_1.negate(integral_1.integral(simplify_1.simplify(multiply_1.divide(a1, a2)), x))))), x);
    }
    catch (e) {
        return null; // no integral
    }
    const image = (T, c) => {
        const [T1, v1] = [derivative_1.derivative(T, x), derivative_1.derivative(v, x)];
        const inner = add_1.subtract(multiply_1.multiply(a0, a2), add_1.subtract(multiply_1.multiply(a2, derivative_1.derivative(a1, x)), multiply_1.multiply(a1, derivative_1.derivative(a2, x))));
        const sum = add_1.add(multiply_1.multiply(a2, derivative_1.derivative(T1, x)), add_1.subtract(multiply_1.multiply(bignum_1.integer(2), multiply_1.multiply(c, multiply_1.multiply(a2, v1))), multiply_1.multiply(a1, T1)));
        return coefficients(add_1.add(multiply_1.multiply(a2, sum), multiply_1.multiply(inner, T)), x);
    };
    const size = coeff_1.coeff(v, x).length + 2;
    const columns = [
        ...upTo(size).map((j) => image(power_1.power(x, bignum_1.integer(j)), defs_1.Constants.zero)),
        image(defs_1.Constants.zero, defs_1.Constants.one),
    ];
    const rows = upTo(Math.max(...columns.map((c) => c.length))).map((i) => columns.map((c) => at(c, i)));
    for (const w of rref_1.nullBasis(rref_1.matrix(rows))) {
        const c = w.pop();
        let y = simplify_1.simplify(multiply_1.multiply(W, polynomial(w, x)));
        if (!is_1.isZeroAtomOrTensor(c)) {
            try {
                y = add_1.add(y, multiply_1.multiply(c, multiply_1.multiply(v, integral_1.realLogs(integral_1.integral(W, x), x))));
            }
            catch (e) {
                continue; // exp(x^2)
            }
        }
        if (!isZero(derivative_1.derivative(multiply_1.divide(y, v), x))) {
            return y;
        }
    }
    return null;
}
// A polynomial y with a0 y + a1 y' + a2 y'' = q, or null
function polynomialParticular(a, q, x) {
    const image = (y, right) => {
        const d = derivative_1.derivative(y, x);
        const left = [y, d, derivative_1.derivative(d, x)].reduce((sum, dy, k) => add_1.add(sum, multiply_1.multiply(a[k], dy)), defs_1.Constants.zero);
        return coefficients(add_1.subtract(left, right), x);
    };
    const right = image(defs_1.Constants.zero, q);
    const columns = right && upTo(right.length + 1).map((j) => image(power_1.power(x, bignum_1.integer(j)), defs_1.Constants.zero));
    if (!columns || columns.includes(null)) {
        return null;
    }
    columns.push(right);
    const rows = upTo(Math.max(...columns.map((c) => c.length))).map((i) => columns.map((c) => at(c, i)));
    const w = rref_1.nullBasis(rref_1.matrix(rows)).find((v) => !is_1.isZeroAtomOrTensor(v[v.length - 1]));
    return w ? polynomial(w.slice(0, -1), x) : null; // the last entry is 1
}
exports.polynomialParticular = polynomialParticular;
// y = s u with s = exp(-integral(a1/(2 a2))) leaves u'' + I u = 0
function normalForm([a0, a1, a2], x) {
    const P = simplify_1.simplify(multiply_1.divide(a1, a2));
    const square = multiply_1.multiply(bignum_1.rational(1, 4), power_1.power(P, bignum_1.integer(2)));
    const I = add_1.subtract(multiply_1.divide(a0, a2), add_1.add(square, half(derivative_1.derivative(P, x))));
    try {
        return { s: dsolve_1.stripAbs(simplify_1.simplify(misc_1.exponential(multiply_1.negate(half(integral_1.integral(P, x)))))), I: simplify_1.simplify(I) };
    }
    catch (e) {
        return null; // no integral
    }
}
exports.normalForm = normalForm;
// u'' + (A x^(m-2) + B/x^2) u = 0: x^(1/2) times the Bessel functions of order
// n = (1-4B)^(1/2)/abs(m) at 2 A^(1/2)/abs(m) x^(m/2), the modified ones for
// A < 0. null for these when n may be an integer: there is no besselk. Real
// for x > 0; constant factors are left out.
function besselBasis(I, x) {
    const all = simplify_1.simplify(multiply_1.multiply(I, power_1.power(x, bignum_1.integer(2)))); // A x^m + B
    const slope = simplify_1.simplify(multiply_1.multiply(x, derivative_1.derivative(all, x)));
    if (is_1.isZeroAtomOrTensor(slope)) {
        return null;
    }
    const m = simplify_1.simplify(multiply_1.divide(multiply_1.multiply(x, derivative_1.derivative(slope, x)), slope));
    if (!defs_1.isrational(m)) {
        return null;
    }
    const rest = multiply_1.divide(slope, m);
    const A = simplify_1.simplify(multiply_1.divide(rest, power_1.power(x, m)));
    const B = simplify_1.simplify(add_1.subtract(all, rest));
    const size = assume_1.isNegative(m) ? multiply_1.negate(m) : m;
    const isModified = assume_1.isNegative(A) === true;
    const D = power_1.power(simplify_1.simplify(add_1.subtract(defs_1.Constants.one, multiply_1.multiply(bignum_1.integer(4), B))), bignum_1.rational(1, 2));
    if (!(isModified || assume_1.isPositive(A)) || assume_1.isReal(D) !== true) {
        return null;
    }
    const n = dsolve_1.stripAbs(simplify_1.simplify(multiply_1.divide(D, size))); // n and -n are the same equation
    if (isModified && assume_1.isInteger(n) !== false) {
        return null;
    }
    const root = power_1.power(isModified ? multiply_1.negate(A) : A, bignum_1.rational(1, 2));
    const z = multiply_1.multiply(multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), root), size), power_1.power(x, half(m)));
    const f = isModified ? besseli_1.besseli : besselj_1.besselj;
    return assume_1.withSign(x, 'positive', () => [n, multiply_1.negate(n)].map((order, i) => {
        const u = i === 1 && assume_1.isInteger(n) !== false ? bessely_1.bessely(z, n) : f(z, order);
        const y = simplify_1.simplify(multiply_1.multiply(power_1.power(x, bignum_1.rational(1, 2)), u));
        return defs_1.ismultiply(y) ? y.tail().filter((q) => find_1.Find(q, x)).reduce(multiply_1.multiply) : y;
    }));
}
exports.besselBasis = besselBasis;
