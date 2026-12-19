"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.overQuadratic = exports.invlaplace = exports.laplace = exports.linear = exports.Eval_invlaplace = exports.Eval_laplace = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const at_1 = require("./at");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const denominator_1 = require("./denominator");
const derivative_1 = require("./derivative");
const decimals_1 = require("./decimals");
const eval_1 = require("./eval");
const expand_1 = require("./expand");
const factorial_1 = require("./factorial");
const fourier_1 = require("./fourier");
const gamma_1 = require("./gamma");
const integral_1 = require("./integral");
const integral_heuristic_1 = require("./integral_heuristic");
const integral_algebraic_1 = require("./integral_algebraic");
const is_1 = require("./is");
const invlaplace_periodic_1 = require("./invlaplace_periodic");
const invlaplace_rules_1 = require("./invlaplace_rules");
const limit_1 = require("./limit");
const list_1 = require("./list");
const log_1 = require("./log");
const misc_1 = require("./misc");
const mod_1 = require("./mod");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const piecewise_1 = require("./piecewise");
const power_1 = require("./power");
const solve_inequality_1 = require("./solve_inequality");
const subst_1 = require("./subst");
const test_1 = require("./test");
// laplace(f, t, s) and invlaplace(F, s, t), table based.
// Rules not covered return the call unevaluated, like unknown functions.
function Eval_laplace(p1) {
    misc_1.checkArgCount(p1, 1, 3);
    return at_1.evalTransform(p1, symbol_1.symbol(defs_1.SYMBOL_T), symbol_1.symbol(defs_1.SYMBOL_S), (...args) => decimals_1.withFractions(laplace, ...args));
}
exports.Eval_laplace = Eval_laplace;
function Eval_invlaplace(p1) {
    misc_1.checkArgCount(p1, 1, 3);
    return at_1.evalTransform(p1, symbol_1.symbol(defs_1.SYMBOL_S), symbol_1.symbol(defs_1.SYMBOL_T), (...args) => decimals_1.withFractions(invlaplace, ...args));
}
exports.Eval_invlaplace = Eval_invlaplace;
const call = (name, ...xs) => eval_1.Eval(list_1.makeList(symbol_1.symbol(name), ...xs));
const factors = (p) => (defs_1.ismultiply(p) ? p.tail() : [p]);
const terms = (p) => (defs_1.isadd(p) ? p.tail() : [p]);
const product = (ps) => ps.reduce(multiply_1.multiply, defs_1.Constants.one);
const sum = (ps) => ps.reduce(add_1.add, defs_1.Constants.zero);
const isexp = (p) => defs_1.car(p) === symbol_1.symbol(defs_1.POWER) && defs_1.cadr(p) === symbol_1.symbol(defs_1.E);
// u = a*x + c with a, c free of x, else null
function linear(u, x) {
    const a = derivative_1.derivative(u, x);
    if (find_1.Find(a, x)) {
        return null;
    }
    return [a, eval_1.Eval(subst_1.subst(u, x, defs_1.Constants.zero))];
}
exports.linear = linear;
// ---------------------------------------------------------------- laplace
function laplace(f, t, s) {
    const unevaluated = list_1.makeList(symbol_1.symbol(defs_1.LAPLACE), f, t, s);
    if (!find_1.Find(f, t)) {
        return multiply_1.divide(f, s);
    }
    const steps = mod_1.modAsFloor(f, t);
    if (steps !== f) {
        const F = laplace(steps, t, s);
        return failed(F) ? unevaluated : F;
    }
    if (piecewise_1.hasExtremum(f, t)) {
        const F = laplace(piecewise_1.extremaAsAbs(f, t), t, s);
        return failed(F) ? unevaluated : F;
    }
    if (defs_1.isadd(f)) {
        const results = f.tail().map((g) => laplace(g, t, s));
        // 1/t and exp(-t)/t have no transform, their difference has one
        const open = f.tail().filter((_, k) => failed(results[k]));
        const group = open.length > 1 && open.every((g) => overPower(g, t)) ? divided(sum(open), t, s) : null;
        if (group) {
            return add_1.add(sum(results.filter((F) => !failed(F))), group);
        }
        // (t-floor(t))^2 is periodic, its terms are not
        return (open.length && periodic(f, t, s)) || sum(results);
    }
    const constant = factors(f).filter((g) => !find_1.Find(g, t));
    const dep = factors(f).filter((g) => find_1.Find(g, t));
    const c = product(constant);
    const result = (dep.length === 1 && single(dep[0], t, s)) ||
        productRule(dep, t, s) ||
        rewritten(product(dep), t, s) ||
        overPieces(product(dep), t, s) ||
        periodic(product(dep), t, s);
    return result === null
        ? is_1.isplusone(c)
            ? unevaluated
            : multiply_1.multiply(c, list_1.makeList(symbol_1.symbol(defs_1.LAPLACE), product(dep), t, s))
        : multiply_1.multiply(c, result);
}
exports.laplace = laplace;
const failed = (F) => find_1.Find(F, symbol_1.symbol(defs_1.LAPLACE));
// [a, C] when g = C*exp(a*t), also for 2^(t+1)
function exponent(g, t) {
    const isPower = defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && !find_1.Find(defs_1.cadr(g), t) && !is_1.isZeroAtomOrTensor(defs_1.cadr(g));
    const lin = isPower ? linear(defs_1.caddr(g), t) : null;
    return lin && [multiply_1.multiply(lin[0], log_1.logarithm(defs_1.cadr(g))), power_1.power(defs_1.cadr(g), lin[1])];
}
// Products of t-dependent factors: shift theorem and multiplication by t^n.
function productRule(dep, t, s) {
    const others = (k) => product(dep.filter((_, i) => i !== k));
    const e = dep.findIndex((g) => exponent(g, t));
    if (e >= 0) {
        // L{C exp(a t) g(t)} = C G(s - a)
        const [a, C] = exponent(dep[e], t);
        return multiply_1.multiply(C, eval_1.Eval(subst_1.subst(laplace(others(e), t, s), s, add_1.subtract(s, a))));
    }
    const p = dep.findIndex((g) => tPower(g, t) > 0);
    if (p >= 0) {
        // L{t^n g(t)} = (-1)^n d^n/ds^n G(s)
        const n = tPower(dep[p], t);
        let G = laplace(others(p), t, s);
        for (let i = 0; i < n; i++) {
            G = multiply_1.negate(derivative_1.derivative(G, s));
        }
        return G;
    }
    for (let k = 0; k < dep.length; k++) {
        const F = impulse(dep[k], others(k), t, s) || jump(dep[k], others(k), t, s);
        if (F && !failed(F)) {
            return F;
        }
    }
    return null;
}
// t0 and the sign of a for u = a*t + c = a*(t - t0)
function zeroOf(u, t) {
    const lin = linear(u, t);
    const sign = lin && test_1.cmp_values(lin[0], defs_1.Constants.zero);
    return sign ? [multiply_1.negate(multiply_1.divide(lin[1], lin[0])), sign] : null;
}
const before0 = (t0) => test_1.cmp_values(t0, defs_1.Constants.zero) === -1;
// L{dirac(a (t - t0)) g(t)} = exp(-t0 s) g(t0)/abs(a). A t0 of unknown sign
// counts as a delay, t0 >= 0, here and in jump().
function impulse(f, g, t, s) {
    const zero = defs_1.car(f) === symbol_1.symbol(defs_1.DIRAC) ? zeroOf(defs_1.cadr(f), t) : null;
    if (!zero) {
        return null;
    }
    const [t0, sign] = zero;
    if (before0(t0)) {
        return defs_1.Constants.zero;
    }
    const a = multiply_1.multiply(bignum_1.integer(sign), derivative_1.derivative(defs_1.cadr(f), t));
    try {
        return multiply_1.divide(multiply_1.multiply(misc_1.exponential(multiply_1.negate(multiply_1.multiply(t0, s))), eval_1.Eval(subst_1.subst(g, t, t0))), a);
    }
    catch (e) {
        return null; // a pole of g at t0
    }
}
// sgn(u)^n g(t) and abs(u)^n g(t) = sgn(u)^n u^n g(t) for linear u with its
// zero at t0. Even n: the sign is 1. Odd n: h(t) = sgn(a) u^n g(t) with the
// other sign before t0, so L = 2 exp(-t0 s) L{h(t + t0)} - L{h}
function jump(f, g, t, s) {
    const [base, n] = defs_1.car(f) === symbol_1.symbol(defs_1.POWER) ? [defs_1.cadr(f), bignum_1.nativeInt(defs_1.caddr(f))] : [f, 1];
    const isabs = defs_1.car(base) === symbol_1.symbol(defs_1.ABS);
    const zero = n > 0 && (isabs || defs_1.car(base) === symbol_1.symbol(defs_1.SGN)) ? zeroOf(defs_1.cadr(base), t) : null;
    if (!zero) {
        return null;
    }
    const [t0, sign] = zero;
    const h = isabs ? multiply_1.multiply(g, power_1.power(defs_1.cadr(base), bignum_1.integer(n))) : g;
    const H = laplace(h, t, s);
    if (n % 2 === 0) {
        return H;
    }
    if (before0(t0)) {
        return multiply_1.multiply(bignum_1.integer(sign), H);
    }
    const later = laplace(eval_1.Eval(subst_1.subst(h, t, add_1.add(t, t0))), t, s);
    const shift = misc_1.exponential(multiply_1.negate(multiply_1.multiply(t0, s)));
    return multiply_1.multiply(bignum_1.integer(sign), add_1.subtract(multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), shift), later), H));
}
// abs and sgn of anything with finitely many zeros for t > 0, abs(t^2-1) or
// one inside the other: the integral over each piece, the last one shifted to 0
function overPieces(f, t, s) {
    const ps = fourier_1.kinks(f, t).length ? fourier_1.pieces(f, t, defs_1.Constants.zero, symbol_1.symbol(defs_1.INF)) : null;
    if (!ps) {
        return null;
    }
    const last = ps[ps.length - 1];
    const parts = ps
        .slice(0, -1)
        .map((p) => call(defs_1.DEFINT, multiply_1.multiply(p.f, misc_1.exponential(multiply_1.negate(multiply_1.multiply(s, t)))), t, p.lo, p.hi));
    const rest = laplace(eval_1.Eval(subst_1.subst(last.f, t, add_1.add(t, last.lo))), t, s);
    const F = add_1.add(sum(parts), multiply_1.multiply(misc_1.exponential(multiply_1.negate(multiply_1.multiply(last.lo, s))), rest));
    return failed(F) || find_1.Find(F, symbol_1.symbol(defs_1.DEFINT)) ? null : F;
}
// f(t+T) = c*f(t) + d, with c = -1 for half a period of sgn(sin(t)) and d = 1
// for floor(t): the integral over [0,T] gives the transform. Only with jumps
// or kinks, anything else has a rule of its own or no antiderivative.
function periodic(f, t, s) {
    const jumps = fourier_1.steps(f, t);
    if (!jumps.length && !fourier_1.kinks(f, t).length) {
        return null;
    }
    const lengths = [
        ...fourier_1.argumentsOf([defs_1.SIN, defs_1.COS], f, t).map((u) => [u, multiply_1.multiply(bignum_1.integer(2), symbol_1.symbol(defs_1.PI))]),
        ...jumps.map((p) => [defs_1.cadr(p), defs_1.Constants.one]),
    ].map(([u, P]) => {
        var _a;
        const a = (_a = linear(u, t)) === null || _a === void 0 ? void 0 : _a[0];
        const sign = a ? test_1.cmp_values(a, defs_1.Constants.zero) : 0;
        return sign ? multiply_1.divide(P, multiply_1.multiply(bignum_1.integer(sign), a)) : null;
    });
    const P = lengths.length && !lengths.includes(null) ? solve_inequality_1.commonMultiple(lengths) : undefined;
    if (!P) {
        return null;
    }
    for (const T of [multiply_1.divide(P, bignum_1.integer(2)), P]) {
        // floor(a*t+b) grows by a*T when that is an integer
        const growth = jumps.map((p) => multiply_1.multiply(derivative_1.derivative(defs_1.cadr(p), t), T));
        if (!growth.every(is_1.isinteger)) {
            continue;
        }
        const later = jumps.reduce((g, p, k) => subst_1.subst(g, list_1.makeList(defs_1.car(p), eval_1.Eval(subst_1.subst(defs_1.cadr(p), t, add_1.add(t, T)))), add_1.add(p, growth[k])), eval_1.Eval(subst_1.subst(f, t, add_1.add(t, T))));
        for (const c of [1, -1]) {
            const d = add_1.subtract(eval_1.Eval(later), multiply_1.multiply(bignum_1.integer(c), f));
            if (find_1.Find(d, t)) {
                continue;
            }
            const parts = (fourier_1.pieces(f, t, defs_1.Constants.zero, T) || []).map((p) => fourier_1.integrate(multiply_1.multiply(p.f, misc_1.exponential(multiply_1.negate(multiply_1.multiply(s, t)))), t, p.lo, p.hi));
            if (!parts.length || parts.includes(null)) {
                return null;
            }
            const delay = misc_1.exponential(multiply_1.negate(multiply_1.multiply(s, T)));
            const total = add_1.add(sum(parts), multiply_1.divide(multiply_1.multiply(d, delay), s));
            return multiply_1.divide(total, add_1.subtract(defs_1.Constants.one, multiply_1.multiply(bignum_1.integer(c), delay)));
        }
    }
    return null;
}
// f in another form that has a transform, else null
function rewritten(f, t, s) {
    if (overPower(f, t)) {
        return divided(f, t, s);
    }
    // sin(t)^2, sin(t)*cos(2*t): a sum of single ones
    const trig = integral_heuristic_1.trigProductToSum(f, t);
    let g = trig ? sum(trig.terms.map((p) => multiply_1.multiply(p, product(trig.others)))) : f;
    // cosh(t)^2, sinh(t)*sin(t): through exp
    if (misc_1.equal(g, f) && factors(f).length + (defs_1.car(f) === symbol_1.symbol(defs_1.POWER) ? 1 : 0) > 1) {
        g = eval_1.Eval(withExp(f));
    }
    if (misc_1.equal(g, f)) {
        return null;
    }
    const F = laplace(g, t, s);
    return failed(F) ? null : F;
}
function withExp(p) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    const sign = defs_1.car(p) === symbol_1.symbol(defs_1.COSH) ? 1 : defs_1.car(p) === symbol_1.symbol(defs_1.SINH) ? -1 : 0;
    if (sign) {
        const [plus, minus] = [misc_1.exponential(defs_1.cadr(p)), misc_1.exponential(multiply_1.negate(defs_1.cadr(p)))];
        return multiply_1.divide(add_1.add(plus, multiply_1.multiply(bignum_1.integer(sign), minus)), bignum_1.integer(2));
    }
    return list_1.makeList(...[...p].map(withExp));
}
// g has a factor 1/t^n
const overPower = (g, t) => factors(g).some((p) => defs_1.car(p) === symbol_1.symbol(defs_1.POWER) && defs_1.cadr(p) === t && bignum_1.nativeInt(defs_1.caddr(p)) < 0);
// L{h(t)/t} = integral of L{h} from s to infinity, if h(0) = 0
function divided(f, t, s) {
    try {
        const h = multiply_1.multiply(t, f);
        if (!is_1.isZeroAtomOrTensor(limit_1.limit(h, t, defs_1.Constants.zero, [1]))) {
            return null;
        }
        const H = laplace(h, t, s);
        if (failed(H)) {
            return null;
        }
        // apart: one log per pole, with the pole itself as zero of its argument
        const G = sum(terms(expand_1.apart(H, s)).map((p) => integral_1.integral(p, s)));
        const end = limit_1.limit(G, s, symbol_1.symbol(defs_1.INF));
        return find_1.Find(end, symbol_1.symbol(defs_1.INF)) ? null : add_1.subtract(end, withoutAbs(G, s));
    }
    catch (e) {
        return null; // a limit or an integral that is not found
    }
}
// log(abs(u)) -> log(u): s is right of every pole, and the result has to hold
// for complex s, too
function withoutAbs(p, s) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    const lin = defs_1.car(p) === symbol_1.symbol(defs_1.ABS) ? linear(defs_1.cadr(p), s) : null;
    if (lin) {
        return multiply_1.multiply(bignum_1.integer(test_1.cmp_values(lin[0], defs_1.Constants.zero) || 1), defs_1.cadr(p));
    }
    return eval_1.Eval(list_1.makeList(...[...p].map((q) => withoutAbs(q, s))));
}
// n for t or t^n (n a positive integer), else 0
function tPower(g, t) {
    if (g === t) {
        return 1;
    }
    if (defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && defs_1.cadr(g) === t) {
        const n = bignum_1.nativeInt(defs_1.caddr(g));
        return n > 0 ? n : 0;
    }
    return 0;
}
function single(g, t, s) {
    const n = tPower(g, t);
    if (n > 0) {
        return multiply_1.divide(factorial_1.factorial(bignum_1.integer(n)), power_1.power(s, bignum_1.integer(n + 1)));
    }
    if (defs_1.car(g) === symbol_1.symbol(defs_1.DERIVATIVE) && defs_1.caddr(g) === t && defs_1.cadddr(g) === symbol_1.symbol(defs_1.NIL)) {
        // L{g'} = s G(s) - g(0)
        const inner = defs_1.cadr(g);
        return add_1.subtract(multiply_1.multiply(s, laplace(inner, t, s)), initialValue(inner, t));
    }
    const f = defs_1.car(g);
    if (f === symbol_1.symbol(defs_1.POWER)) {
        return powerOfT(defs_1.cadr(g), defs_1.caddr(g), t, s) || bellCurve(g, t, s);
    }
    const positive = (p) => test_1.cmp_values(p, defs_1.Constants.zero) === 1;
    const isI = f === symbol_1.usr_symbol(defs_1.BESSELI);
    const isBessel = isI || f === symbol_1.symbol(defs_1.BESSELJ);
    const special = isBessel ? defs_1.caddr(g) : defs_1.cadr(g);
    const lin = linear(special, t);
    if (lin === null) {
        return null;
    }
    const [a, c] = lin;
    if (is_1.isZeroAtomOrTensor(c) && positive(a)) {
        if (f === symbol_1.symbol(defs_1.LOG)) {
            // digamma(1) is -0.5772..., minus Euler's constant
            const euler = eval_1.Eval(list_1.makeList(symbol_1.usr_symbol('digamma'), defs_1.Constants.one));
            return multiply_1.divide(add_1.add(euler, add_1.subtract(log_1.logarithm(a), log_1.logarithm(s))), s);
        }
        if (f === symbol_1.symbol(defs_1.ERF)) {
            return multiply_1.divide(gaussErfc(multiply_1.divide(s, multiply_1.multiply(bignum_1.integer(2), a))), s);
        }
        if (f === symbol_1.symbol(defs_1.ERFC)) {
            return multiply_1.divide(add_1.subtract(defs_1.Constants.one, gaussErfc(multiply_1.divide(s, multiply_1.multiply(bignum_1.integer(2), a)))), s);
        }
        const n = isBessel ? bignum_1.nativeInt(defs_1.cadr(g)) : NaN;
        if (n >= 0) {
            const a2 = power_1.power(a, bignum_1.integer(2));
            const root = power_1.power(add_1.add(power_1.power(s, bignum_1.integer(2)), isI ? multiply_1.negate(a2) : a2), bignum_1.rational(1, 2));
            const difference = isI ? add_1.subtract(s, root) : add_1.subtract(root, s);
            return multiply_1.divide(power_1.power(multiply_1.divide(difference, a), bignum_1.integer(n)), root);
        }
    }
    // sin/cos(a t + c) = sin/cos(a t) cos(c) +/- cos/sin(a t) sin(c)
    const trig = (sq, x, y) => multiply_1.divide(add_1.add(multiply_1.multiply(a, x), multiply_1.multiply(s, y)), sq);
    const circ = add_1.add(power_1.power(s, bignum_1.integer(2)), power_1.power(a, bignum_1.integer(2)));
    const hyp = add_1.subtract(power_1.power(s, bignum_1.integer(2)), power_1.power(a, bignum_1.integer(2)));
    if (f === symbol_1.symbol(defs_1.SIN)) {
        return trig(circ, call(defs_1.COS, c), call(defs_1.SIN, c));
    }
    if (f === symbol_1.symbol(defs_1.COS)) {
        return trig(circ, multiply_1.negate(call(defs_1.SIN, c)), call(defs_1.COS, c));
    }
    if (f === symbol_1.symbol(defs_1.SINH)) {
        return trig(hyp, call(defs_1.COSH, c), call(defs_1.SINH, c));
    }
    if (f === symbol_1.symbol(defs_1.COSH)) {
        return trig(hyp, call(defs_1.SINH, c), call(defs_1.COSH, c));
    }
    return null;
}
// exp(x^2)*erfc(x)
const gaussErfc = (x) => multiply_1.multiply(misc_1.exponential(multiply_1.multiply(x, x)), call(defs_1.ERFC, x));
// (b t)^p -> b^p Gamma(p+1)/s^(p+1) for b > 0 and p > -1
function powerOfT(base, p, t, s) {
    const lin = find_1.Find(p, t) ? null : linear(base, t);
    if (!lin ||
        !is_1.isZeroAtomOrTensor(lin[1]) ||
        test_1.cmp_values(lin[0], defs_1.Constants.zero) !== 1 ||
        test_1.cmp_values(p, bignum_1.integer(-1)) !== 1) {
        return null;
    }
    const q = add_1.add(p, defs_1.Constants.one);
    const c = assume_1.isInteger(p) === true ? factorial_1.factorial(p) : gamma_1.gamma(q);
    return multiply_1.multiply(power_1.power(lin[0], p), multiply_1.divide(c, power_1.power(s, q)));
}
// exp(-a t^2 + b t + c), a > 0: with x = (s - b)/(2 sqrt(a)) it is
// exp(c) sqrt(pi)/(2 sqrt(a)) exp(x^2) erfc(x)
function bellCurve(g, t, s) {
    if (!isexp(g)) {
        return null;
    }
    const u = defs_1.caddr(g);
    const du = derivative_1.derivative(u, t);
    const lin = linear(du, t);
    if (!lin || test_1.cmp_values(lin[0], defs_1.Constants.zero) !== -1) {
        return null;
    }
    const r = power_1.power(multiply_1.multiply(bignum_1.integer(-2), lin[0]), bignum_1.rational(1, 2)); // 2 sqrt(a)
    const c = misc_1.exponential(eval_1.Eval(subst_1.subst(u, t, defs_1.Constants.zero)));
    const bell = multiply_1.divide(power_1.power(symbol_1.symbol(defs_1.PI), bignum_1.rational(1, 2)), r);
    return multiply_1.multiply(multiply_1.multiply(c, bell), gaussErfc(multiply_1.divide(add_1.subtract(s, lin[1]), r)));
}
// g(0); a derivative becomes y'(0)
function initialValue(g, t) {
    return eval_1.Eval(subst_1.subst(g, t, defs_1.Constants.zero));
}
// ------------------------------------------------------------- invlaplace
function invlaplace(F, s, t) {
    if (!find_1.Find(F, s)) {
        return multiply_1.multiply(F, call(defs_1.DIRAC, t));
    }
    if (defs_1.isadd(F)) {
        // log(s+1) and log(s) only have an inverse together
        const results = F.tail().map((G) => invlaplace(G, s, t));
        const isOpen = (f) => find_1.Find(f, symbol_1.symbol(defs_1.INVLAPLACE));
        const open = F.tail().filter((_, k) => isOpen(results[k]));
        const group = open.length > 1 ? invlaplace_rules_1.byRules(sum(open), s, t) : null;
        return group ? add_1.add(sum(results.filter((f) => !isOpen(f))), group) : sum(results);
    }
    const f0 = invlaplace_periodic_1.repeated(F, s, t);
    if (f0) {
        return f0;
    }
    // exp(-t0 s + c) G(s) -> exp(c) heaviside(t - t0) g(t - t0), t0 >= 0;
    // an impulse in g is only delayed, dirac(t - t0) needs no heaviside
    const fs = factors(F);
    const e = fs.findIndex((g) => isexp(g) && linear(defs_1.caddr(g), s));
    if (e >= 0) {
        const [a, c] = linear(defs_1.caddr(fs[e]), s);
        const t0 = multiply_1.negate(a);
        const g = invlaplace(product(fs.filter((_, i) => i !== e)), s, t);
        if (find_1.Find(g, symbol_1.symbol(defs_1.INVLAPLACE)) || test_1.cmp_values(t0, defs_1.Constants.zero) === -1) {
            return list_1.makeList(symbol_1.symbol(defs_1.INVLAPLACE), F, s, t);
        }
        const step = call('heaviside', add_1.subtract(t, t0));
        const shifted = eval_1.Eval(subst_1.subst(g, t, add_1.subtract(t, t0)));
        const terms = defs_1.isadd(shifted) ? shifted.tail() : [shifted];
        return multiply_1.multiply(misc_1.exponential(c), terms.reduce((acc, g) => add_1.add(acc, find_1.Find(g, symbol_1.symbol(defs_1.DIRAC)) ? g : multiply_1.multiply(step, g)), defs_1.Constants.zero));
    }
    // 1/(s^5+1) as a whole: apart leaves four terms over the same quartic
    const D = denominator_1.denominator(F);
    const whole = is_1.ispolyexpandedform(D, s) && coeff_1.coeff(D, s).length > 5 && !integral_algebraic_1.hasEasyFactors(D, s);
    const f = whole && invlaplace_rules_1.higherDegree(numerator_1.numerator(F), D, s, t);
    if (f) {
        return f;
    }
    const parts = expand_1.apart(F, s);
    const terms = defs_1.isadd(parts) ? parts.tail() : [parts];
    return terms.reduce((acc, G) => add_1.add(acc, invterm(G, s, t)), defs_1.Constants.zero);
}
exports.invlaplace = invlaplace;
function invterm(G, s, t) {
    if (!find_1.Find(G, s)) {
        return invlaplace(G, s, t);
    }
    return partialFraction(G, s, t) || invlaplace_rules_1.byRules(G, s, t) || list_1.makeList(symbol_1.symbol(defs_1.INVLAPLACE), G, s, t);
}
// c/(b1 s + b0)^n, (alpha s + beta)/(b2 s^2 + b1 s + b0)^n or a denominator
// without rational factors
function partialFraction(G, s, t) {
    const fractional = fractionalPower(G, s, t);
    if (fractional) {
        return fractional;
    }
    // the s-dependent factor with a negative integer exponent is the
    // denominator base^n; power() is avoided, it would expand (s+1)^3
    const isden = (g) => defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && bignum_1.nativeInt(defs_1.caddr(g)) < 0 && find_1.Find(g, s);
    const dens = factors(G).filter(isden);
    const N = product(factors(G).filter((g) => !isden(g)));
    if (dens.length !== 1) {
        return null;
    }
    const base = defs_1.cadr(dens[0]);
    const n = -bignum_1.nativeInt(defs_1.caddr(dens[0]));
    const zero = defs_1.Constants.zero;
    const d1 = derivative_1.derivative(base, s);
    const d2 = derivative_1.derivative(d1, s);
    const lin = linear(N, s);
    if (find_1.Find(d2, s)) {
        return n === 1 ? invlaplace_rules_1.higherDegree(N, base, s, t) : invlaplace_rules_1.overQuarticPower(N, base, n, s, t);
    }
    if (lin === null) {
        return null;
    }
    const [alpha, beta] = lin;
    if (is_1.isZeroAtomOrTensor(d2)) {
        // c/(s - a)^n -> c t^(n-1) exp(a t)/(n-1)!
        if (!is_1.isZeroAtomOrTensor(alpha)) {
            return null;
        }
        const a = multiply_1.negate(multiply_1.divide(eval_1.Eval(subst_1.subst(base, s, zero)), d1));
        const c = multiply_1.divide(beta, power_1.power(d1, bignum_1.integer(n)));
        return multiply_1.divide(multiply_1.multiply(multiply_1.multiply(c, power_1.power(t, bignum_1.integer(n - 1))), misc_1.exponential(multiply_1.multiply(a, t))), factorial_1.factorial(bignum_1.integer(n - 1)));
    }
    return overQuadratic(alpha, beta, [eval_1.Eval(subst_1.subst(base, s, zero)), eval_1.Eval(subst_1.subst(d1, s, zero)), multiply_1.divide(d2, bignum_1.integer(2))], n, t);
}
// (alpha s + beta)/(b2 s^2 + b1 s + b0)^n
function overQuadratic(alpha, beta, [b0, b1, b2], n, t) {
    const zero = defs_1.Constants.zero;
    // s^2 + b1/b2 s + b0/b2 = (s - h)^2 + w2, so with u = s - h this is
    // (A u + B)/(u^2 + w2)^n, shifted by exp(h t)
    const h = multiply_1.negate(multiply_1.divide(b1, multiply_1.multiply(bignum_1.integer(2), b2)));
    const w2 = add_1.subtract(multiply_1.divide(b0, b2), multiply_1.multiply(h, h));
    const bn = power_1.power(b2, bignum_1.integer(n));
    const A = multiply_1.divide(alpha, bn);
    const B = multiply_1.divide(add_1.add(beta, multiply_1.multiply(alpha, h)), bn);
    const eht = misc_1.exponential(multiply_1.multiply(h, t));
    const sign = test_1.cmp_values(w2, zero);
    if (sign === 0) {
        // (s - h)^2n: apart gives linear factors, so only n = 1 gets here
        return n === 1 ? multiply_1.multiply(eht, add_1.add(A, multiply_1.multiply(B, t))) : null;
    }
    const hyperbolic = sign === -1;
    const [p, q] = quadratic(n, hyperbolic ? multiply_1.negate(w2) : w2, hyperbolic, t);
    return multiply_1.multiply(eht, add_1.add(multiply_1.multiply(A, p), multiply_1.multiply(B, q)));
}
exports.overQuadratic = overQuadratic;
// c (b s + d)^(-p) -> c b^(-p) t^(p-1) exp(-d/b t)/Gamma(p), p > 0 no integer
function fractionalPower(G, s, t) {
    const dep = factors(G).filter((g) => find_1.Find(g, s));
    const [base, e] = [defs_1.cadr(dep[0]), defs_1.caddr(dep[0])];
    if (dep.length !== 1 || defs_1.car(dep[0]) !== symbol_1.symbol(defs_1.POWER) || find_1.Find(e, s) || !isNaN(bignum_1.nativeInt(e))) {
        return null;
    }
    const lin = linear(base, s);
    if (!lin || test_1.cmp_values(lin[0], defs_1.Constants.zero) !== 1 || test_1.cmp_values(e, defs_1.Constants.zero) !== -1) {
        return null;
    }
    const p = multiply_1.negate(e);
    const c = multiply_1.multiply(multiply_1.divide(G, dep[0]), power_1.power(lin[0], e));
    const shift = misc_1.exponential(multiply_1.negate(multiply_1.multiply(multiply_1.divide(lin[1], lin[0]), t)));
    return multiply_1.divide(multiply_1.multiply(multiply_1.multiply(c, power_1.power(t, add_1.subtract(p, defs_1.Constants.one))), shift), gamma_1.gamma(p));
}
// Inverses of u/(u^2 + c)^n and 1/(u^2 + c)^n (u^2 - c when hyperbolic).
// n = 1 is the table; since d/dc (u^2 + c)^-n = -n (u^2 + c)^-(n+1),
// each further power is -1/n (+1/n when hyperbolic) times the c-derivative.
function quadratic(n, c, hyperbolic, t) {
    const k = symbol_1.usr_symbol('$c'); // placeholder for c, the parser can't produce it
    const r = power_1.power(k, bignum_1.rational(1, 2));
    let p = call(hyperbolic ? defs_1.COSH : defs_1.COS, multiply_1.multiply(r, t));
    let q = multiply_1.divide(call(hyperbolic ? defs_1.SINH : defs_1.SIN, multiply_1.multiply(r, t)), r);
    for (let i = 1; i < n; i++) {
        const f = bignum_1.rational(hyperbolic ? 1 : -1, i);
        p = multiply_1.multiply(f, derivative_1.derivative(p, k));
        q = multiply_1.multiply(f, derivative_1.derivative(q, k));
    }
    return [eval_1.Eval(subst_1.subst(p, k, c)), eval_1.Eval(subst_1.subst(q, k, c))];
}
