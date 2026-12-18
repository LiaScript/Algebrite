"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defintAtInfinity = exports.powerOverBinomial = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const defint_1 = require("./defint");
const denominator_1 = require("./denominator");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const fourier_1 = require("./fourier");
const is_1 = require("./is");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const power_1 = require("./power");
const simplify_1 = require("./simplify");
const sin_1 = require("./sin");
const subst_1 = require("./subst");
// Closed forms of integrals from 0 or -inf to inf whose antiderivative is
// not elementary or too long. undefined when none applies.
const termsOf = (p) => (defs_1.isadd(p) ? p.tail() : [p]);
const factorsOf = (p) => (defs_1.ismultiply(p) ? p.tail() : [p]);
const isFn = (p, name) => defs_1.iscons(p) && defs_1.car(p) === symbol_1.symbol(name);
// the range as 1 for [0,inf), 2 for (-inf,inf), undefined for any other
function rangeOf(A, B) {
    return B !== symbol_1.symbol(defs_1.INF)
        ? undefined
        : is_1.isZeroAtomOrTensor(A)
            ? 1
            : misc_1.equal(A, multiply_1.negate(symbol_1.symbol(defs_1.INF)))
                ? 2
                : undefined;
}
const isEven = (F, X) => misc_1.equal(F, eval_1.Eval(subst_1.subst(F, X, multiply_1.negate(X))));
// integral_0^inf X^m*log(X)^j/(p*X^n+q)^k dX for n, p, q > 0 and
// 0 < s < n*k, s = m+1: the j-th derivative with respect to s of
//   q^(s/n-k)*p^(-s/n)/n * Gamma(s/n)*Gamma(k-s/n)/Gamma(k),
// for k = 1 with pi/sin(pi*s/n). Term by term in a sum.
function powerOverBinomial(F, X, A, B) {
    const range = rangeOf(A, B);
    if (!range || (range === 2 && !isEven(F, X))) {
        return undefined;
    }
    const s = symbol_1.usr_symbol('integral_s');
    let sum = defs_1.Constants.zero;
    for (const term of termsOf(F)) {
        const isPowerOfX = (f) => defs_1.ispower(f) && defs_1.cadr(f) === X && !find_1.Find(defs_1.caddr(f), X);
        let [m, j, c, D] = [defs_1.Constants.zero, 0, defs_1.Constants.one, undefined];
        for (const f of factorsOf(term)) {
            if (!find_1.Find(f, X)) {
                c = multiply_1.multiply(c, f);
            }
            else if (f === X || isPowerOfX(f)) {
                m = add_1.add(m, f === X ? defs_1.Constants.one : defs_1.caddr(f));
            }
            else if (isFn(f, defs_1.LOG) && defs_1.cadr(f) === X && range === 1) {
                j += 1;
            }
            else if (defs_1.ispower(f) && isFn(defs_1.cadr(f), defs_1.LOG) && defs_1.cadr(defs_1.cadr(f)) === X && is_1.isposint(defs_1.caddr(f)) && range === 1) {
                j += bignum_1.nativeInt(defs_1.caddr(f));
            }
            else if (!D && defs_1.ispower(f) && defs_1.isadd(defs_1.cadr(f)) && !find_1.Find(defs_1.caddr(f), X)) {
                D = f;
            }
            else {
                return undefined;
            }
        }
        if (!D || j > 4) {
            return undefined;
        }
        const k = multiply_1.negate(defs_1.caddr(D));
        const parts = termsOf(defs_1.cadr(D));
        const withX = parts.filter((t) => find_1.Find(t, X));
        const [x] = factorsOf(withX[0]).filter((f) => find_1.Find(f, X));
        const p = multiply_1.multiply_all(factorsOf(withX[0]).filter((f) => f !== x));
        const q = add_1.add_all(parts.filter((t) => !find_1.Find(t, X)));
        if (withX.length !== 1 || find_1.Find(p, X) || !(x === X || isPowerOfX(x))) {
            return undefined;
        }
        const n = x === X ? defs_1.Constants.one : defs_1.caddr(x);
        const s0 = add_1.add(m, defs_1.Constants.one);
        if (![n, p, q, k, s0, add_1.subtract(multiply_1.multiply(n, k), s0)].every((e) => assume_1.isPositive(e) === true)) {
            return undefined;
        }
        const z = multiply_1.divide(s, n);
        const gamma = (e) => eval_1.Eval(list_1.makeList(symbol_1.usr_symbol('gamma'), e));
        const at = (e) => eval_1.Eval(subst_1.subst(e, s, s0));
        const front = multiply_1.divide(multiply_1.multiply(power_1.power(q, add_1.subtract(z, k)), power_1.power(p, multiply_1.negate(z))), n);
        let value;
        if (misc_1.equal(k, defs_1.Constants.one)) {
            value = multiply_1.divide(multiply_1.multiply(front, symbol_1.symbol(defs_1.PI)), sin_1.sine(multiply_1.multiply(z, symbol_1.symbol(defs_1.PI))));
        }
        else if (j === 0) {
            value = multiply_1.divide(multiply_1.multiply(at(front), multiply_1.multiply(gamma(at(z)), gamma(at(add_1.subtract(k, z))))), gamma(k));
        }
        else {
            return undefined;
        }
        for (let i = 0; i < j; i++) {
            value = derivative_1.derivative(value, s);
        }
        sum = add_1.add(sum, multiply_1.multiply(c, at(value)));
    }
    return simplify_1.simplify(multiply_1.multiply(bignum_1.integer(range), sum));
}
exports.powerOverBinomial = powerOverBinomial;
// integral_{-inf}^{inf} R(X)*cos(g) dX or with sin(g), g = k*X+c, R rational
// with a denominator of higher degree, through the transform
// F(w) = integral R(X)*exp(-i*w*X) dX; from 0 half of it when the integrand
// is even
function defintAtInfinity(F, X, A, B) {
    const range = rangeOf(A, B);
    const trig = factorsOf(F).filter((f) => isFn(f, defs_1.SIN) || isFn(f, defs_1.COS));
    if (!range || trig.length !== 1 || (range === 1 && !isEven(F, X))) {
        return undefined;
    }
    const g = defs_1.cadr(trig[0]);
    const k = derivative_1.derivative(g, X);
    const c = eval_1.Eval(subst_1.subst(g, X, defs_1.Constants.zero));
    const R = multiply_1.multiply_all(factorsOf(F).filter((f) => f !== trig[0]));
    const [N, D] = [numerator_1.numerator(R), denominator_1.denominator(R)];
    const degree = (p) => !find_1.Find(p, X) ? 0 : is_1.ispolyexpandedform(p, X) ? coeff_1.coeff(p, X).length - 1 : NaN;
    if (find_1.Find(k, X) ||
        (assume_1.isPositive(k) !== true && assume_1.isNegative(k) !== true) ||
        !(degree(N) < degree(D)) ||
        assume_1.isReal(R) === false ||
        // sin(x)/x at 0, where the search for poles inside does not look
        (is_1.isZeroAtomOrTensor(eval_1.Eval(subst_1.subst(D, X, defs_1.Constants.zero))) && defint_1.isRemovable(F, X, 0) !== true)) {
        return undefined;
    }
    const i = defs_1.Constants.imaginaryunit;
    const e = (p) => power_1.power(symbol_1.symbol(defs_1.E), multiply_1.multiply(i, p));
    // the rules of fourier differentiate with respect to w
    const w = symbol_1.usr_symbol('integral_w');
    const transform = fourier_1.fourier(R, X, w);
    const [minus, plus] = [multiply_1.negate(k), k].map((q) => eval_1.Eval(subst_1.subst(transform, w, q)));
    const [u, v] = [multiply_1.multiply(e(c), minus), multiply_1.multiply(e(multiply_1.negate(c)), plus)];
    const value = simplify_1.simplify(isFn(trig[0], defs_1.COS)
        ? multiply_1.divide(add_1.add(u, v), bignum_1.integer(2))
        : multiply_1.divide(add_1.subtract(u, v), multiply_1.multiply(bignum_1.integer(2), i)));
    const open = ['fourier', 'dirac'].some((name) => find_1.Find(value, symbol_1.usr_symbol(name)));
    return open || find_1.Find(value, i) ? undefined : multiply_1.divide(value, bignum_1.integer(3 - range));
}
exports.defintAtInfinity = defintAtInfinity;
