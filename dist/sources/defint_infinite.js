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
const laplace_1 = require("./laplace");
const limit_1 = require("./limit");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const power_1 = require("./power");
const real_1 = require("./real");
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
// integral_{-inf}^{inf} F dX for an F with sin or cos: the value at w = 0 of
// its transform, where that is continuous and every term of F is O(1/X).
// From 0 half of it when F is even.
function defintAtInfinity(F, X, A, B) {
    const range = rangeOf(A, B);
    const damped = range === 1 ? dampedSteps(F, X) : undefined;
    if (damped) {
        return damped;
    }
    if (!range ||
        !termsOf(F).some((t) => factorsOf(t).some((f) => isOscillating(f, X))) ||
        !termsOf(F).every((t) => isSmallAtInfinity(t, X)) ||
        (range === 1 && !isEven(F, X))) {
        return undefined;
    }
    // sin(x)/x at 0, where the search for poles inside does not look
    const hasZero = (D) => is_1.isZeroAtomOrTensor(eval_1.Eval(subst_1.subst(D, X, defs_1.Constants.zero)));
    if (termsOf(F).some((t) => hasZero(denominator_1.denominator(t))) && !isFiniteAt0(F, X)) {
        return undefined;
    }
    // the rules of fourier differentiate with respect to w
    const w = symbol_1.usr_symbol('integral_w');
    const T = fourier_1.fourier(F, X, w);
    if (['fourier', 'dirac'].some((name) => find_1.Find(T, symbol_1.usr_symbol(name)))) {
        return undefined;
    }
    const [left, right] = [-1, 1].map((side) => besideZero(T, w, side));
    if (!left || !right || !is_1.isZeroAtomOrTensor(simplify_1.simplify(add_1.subtract(left, right)))) {
        return undefined;
    }
    const i = defs_1.Constants.imaginaryunit;
    let value = simplify_1.simplify(right);
    if (find_1.Find(value, i)) {
        value = simplify_1.simplify(real_1.real(right));
    }
    return find_1.Find(value, i) ? undefined : multiply_1.divide(value, bignum_1.integer(3 - range));
}
exports.defintAtInfinity = defintAtInfinity;
// exp(-a*X) times abs(sin(X)) or floor(X) from 0 on, a > 0: the laplace
// transform of the rest at a. Nothing in the rest may grow like exp(X).
function dampedSteps(F, X) {
    const s = symbol_1.usr_symbol('integral_s');
    let total = defs_1.Constants.zero;
    if (!fourier_1.steps(F, X).length && !fourier_1.kinks(F, X).some((u) => fourier_1.hasTrig(u, X))) {
        return undefined;
    }
    for (const term of termsOf(F)) {
        const isExp = (p) => defs_1.ispower(p) && defs_1.cadr(p) === symbol_1.symbol(defs_1.E);
        const exp = factorsOf(term).find(isExp);
        const lin = exp && laplace_1.linear(defs_1.caddr(exp), X);
        const rest = multiply_1.multiply_all(factorsOf(term).filter((p) => p !== exp));
        if (!lin ||
            assume_1.isNegative(lin[0]) !== true ||
            [defs_1.E, defs_1.SINH, defs_1.COSH].some((name) => find_1.Find(rest, symbol_1.symbol(name)))) {
            return undefined;
        }
        const L = laplace_1.laplace(rest, X, s);
        if (find_1.Find(L, symbol_1.symbol(defs_1.LAPLACE))) {
            return undefined;
        }
        total = add_1.add(total, multiply_1.multiply(power_1.power(symbol_1.symbol(defs_1.E), lin[1]), eval_1.Eval(subst_1.subst(L, s, multiply_1.negate(lin[0])))));
    }
    return simplify_1.simplify(total);
}
function isFiniteAt0(F, X) {
    const removable = defint_1.isRemovable(F, X, 0);
    // sin(a*x)/x has no number beside 0
    return removable === undefined ? limitAt0(F, X) !== undefined : removable;
}
function limitAt0(p, X) {
    try {
        const value = limit_1.limit(p, X, defs_1.Constants.zero);
        return [defs_1.INF, defs_1.LIMIT].some((name) => find_1.Find(value, symbol_1.symbol(name))) ? undefined : value;
    }
    catch (error) {
        return undefined;
    }
}
// sin(g)^n or cos(g)^n with a linear g
function isOscillating(f, X) {
    const g = defs_1.ispower(f) && is_1.isposint(defs_1.caddr(f)) ? defs_1.cadr(f) : f;
    return ((isFn(g, defs_1.SIN) || isFn(g, defs_1.COS)) && find_1.Find(g, X) && !find_1.Find(derivative_1.derivative(defs_1.cadr(g), X), X));
}
// bounded factors times a rational function of negative degree, or times a
// rational function and 1/cosh, 1/sinh or exp(-a*X^2)
function isSmallAtInfinity(t, X) {
    const others = factorsOf(t).filter((f) => !isOscillating(f, X));
    const decays = (f) => {
        if (!defs_1.ispower(f)) {
            return false;
        }
        if (defs_1.cadr(f) === symbol_1.symbol(defs_1.E)) {
            const c = is_1.ispolyexpandedform(defs_1.caddr(f), X) ? coeff_1.coeff(defs_1.caddr(f), X) : [];
            return c.length === 3 && assume_1.isNegative(c[2]) === true;
        }
        const g = defs_1.cadr(f);
        return ((isFn(g, defs_1.COSH) || isFn(g, defs_1.SINH)) &&
            is_1.isposint(multiply_1.negate(defs_1.caddr(f))) &&
            find_1.Find(g, X) &&
            !find_1.Find(derivative_1.derivative(defs_1.cadr(g), X), X));
    };
    const R = multiply_1.multiply_all(others.filter((f) => !decays(f)));
    const degree = (p) => !find_1.Find(p, X) ? 0 : is_1.ispolyexpandedform(p, X) ? coeff_1.coeff(p, X).length - 1 : NaN;
    const d = degree(numerator_1.numerator(R)) - degree(denominator_1.denominator(R));
    return others.some(decays) ? !isNaN(d) : d < 0;
}
// the limit of T for w -> 0 from one side, when only sgn(u) jumps there
function besideZero(T, w, side) {
    const at0 = (p) => eval_1.Eval(subst_1.subst(p, w, defs_1.Constants.zero));
    let p = T;
    for (const u of fourier_1.kinks(T, w)) {
        if (is_1.isZeroAtomOrTensor(at0(u))) {
            const slope = at0(derivative_1.derivative(u, w));
            const s = assume_1.isPositive(slope) ? side : assume_1.isNegative(slope) ? -side : 0;
            if (!s) {
                return undefined;
            }
            p = subst_1.subst(p, list_1.makeList(symbol_1.symbol(defs_1.SGN), u), bignum_1.integer(s));
        }
    }
    try {
        return at0(p);
    }
    catch (error) {
        return limitAt0(p, w); // w/sinh(w), or a pole
    }
}
