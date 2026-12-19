"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.byRules = exports.overQuarticPower = exports.higherDegree = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const abs_1 = require("./abs");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const defint_1 = require("./defint");
const derivative_1 = require("./derivative");
const dsolve_ansatz_1 = require("./dsolve_ansatz");
const eval_1 = require("./eval");
const factorial_1 = require("./factorial");
const integral_algebraic_1 = require("./integral_algebraic");
const integral_heuristic_1 = require("./integral_heuristic");
const is_1 = require("./is");
const laplace_1 = require("./laplace");
const limit_1 = require("./limit");
const list_1 = require("./list");
const log_1 = require("./log");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const quartic_power_1 = require("./quartic_power");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
// invlaplace beyond partial fractions with linear and quadratic denominators.
// Every function returns null when it does not apply.
const factors = (p) => (defs_1.ismultiply(p) ? p.tail() : [p]);
const product = (ps) => ps.reduce(multiply_1.multiply, defs_1.Constants.one);
const sum = (ps) => ps.reduce(add_1.add, defs_1.Constants.zero);
const call = (name, ...xs) => eval_1.Eval(list_1.makeList(symbol_1.usr_symbol(name), ...xs));
const isFn = (p, name) => defs_1.iscons(p) && defs_1.car(p) === symbol_1.symbol(name);
const isexp = (p) => isFn(p, defs_1.POWER) && defs_1.cadr(p) === symbol_1.symbol(defs_1.E);
const sqrt = (p) => power_1.power(p, bignum_1.rational(1, 2));
const openIn = (p) => [defs_1.INVLAPLACE, defs_1.DEFINT, defs_1.INTEGRAL, defs_1.LIMIT, defs_1.INF].some((name) => find_1.Find(p, symbol_1.symbol(name)));
// ------------------------------------------- denominators of degree > 2
// N/D with an irreducible D of degree 3, D a divisor of s^n-q (s^4+1), or
// D = d4*s^4+d2*s^2+d0
function higherDegree(N, D, s, t) {
    const [constant, rest] = [false, true].map((b) => product(factors(N).filter((g) => !!find_1.Find(g, s) === b)));
    const f = overHigherDegree(rest, D, s, t);
    return f && multiply_1.multiply(constant, f);
}
exports.higherDegree = higherDegree;
function overHigherDegree(N, D, s, t) {
    const n = find_1.Find(N, s) ? (is_1.ispolyexpandedform(N, s) ? coeff_1.coeff(N, s) : null) : [N];
    const d = is_1.ispolyexpandedform(D, s) ? coeff_1.coeff(D, s) : [];
    if (!n || n.length >= d.length) {
        return null;
    }
    const e = (c, omega, C, S) => multiply_1.multiply(misc_1.exponential(multiply_1.multiply(c, t)), omega
        ? add_1.add(multiply_1.multiply(C, call(defs_1.COS, multiply_1.multiply(omega, t))), multiply_1.multiply(S, call(defs_1.SIN, multiply_1.multiply(omega, t))))
        : C);
    const parts = integral_algebraic_1.binomialParts(multiply_1.divide(N, D), s);
    if (parts) {
        const two = bignum_1.integer(2);
        return sum(parts.map(({ C, S, c, e: omega }) => omega ? e(c, omega, multiply_1.multiply(two, C), multiply_1.multiply(bignum_1.integer(-2), S)) : e(c, undefined, C, S)));
    }
    if (d.length === 4) {
        return dsolve_ansatz_1.irreducibleCubic(D, s) && dsolve_ansatz_1.inverseOverCubic(n, D, s, defs_1.Constants.zero, t);
    }
    return d.length === 5 && [d[1], d[3]].every(is_1.isZeroAtomOrTensor) ? biquadratic(n, d, t) : null;
}
// N/D^n for D = d4*s^4+d2*s^2+d0: 1/D^n and its first 4*n-2 derivatives are 0
// at t = 0, so that s stands for d/dt
function overQuarticPower(N, D, n, s, t) {
    const d = is_1.ispolyexpandedform(D, s) ? coeff_1.coeff(D, s) : [];
    const c = find_1.Find(N, s) ? (is_1.ispolyexpandedform(N, s) ? coeff_1.coeff(N, s) : null) : [N];
    if (d.length !== 5 || ![d[1], d[3]].every(is_1.isZeroAtomOrTensor) || !c || c.length > 4 * n) {
        return null;
    }
    const half = (u) => multiply_1.divide(u, bignum_1.integer(2));
    // 1/(s^2+r)
    const over = (r, value) => {
        const sign = assume_1.isPositive(value) === true ? 1 : assume_1.isPositive(multiply_1.negate(value)) === true ? -1 : 0;
        const w = sqrt(sign < 0 ? multiply_1.negate(r) : r);
        return sign ? multiply_1.divide(call(sign < 0 ? defs_1.SINH : defs_1.SIN, multiply_1.multiply(w, t)), w) : null;
    };
    // ((s+m)/(s^2+m*s+q)-(s-m)/(s^2-m*s+q))/(2*m*q)
    const joined = (q, m, v) => {
        const at = (b) => multiply_1.multiply(misc_1.exponential(multiply_1.negate(multiply_1.multiply(b, t))), add_1.add(call(defs_1.COS, multiply_1.multiply(v, t)), multiply_1.multiply(multiply_1.divide(b, v), call(defs_1.SIN, multiply_1.multiply(v, t)))));
        return multiply_1.divide(add_1.subtract(at(half(m)), at(multiply_1.negate(half(m)))), multiply_1.multiply(bignum_1.integer(2), multiply_1.multiply(m, q)));
    };
    let f = quartic_power_1.quarticPower(multiply_1.divide(d[2], d[4]), multiply_1.divide(d[0], d[4]), n, over, joined);
    if (!f) {
        return null;
    }
    let total = defs_1.Constants.zero;
    for (const ck of c) {
        total = add_1.add(total, multiply_1.multiply(ck, f));
        f = derivative_1.derivative(f, t);
    }
    return multiply_1.divide(total, power_1.power(d[4], bignum_1.integer(n)));
}
exports.overQuarticPower = overQuarticPower;
// with p = d2/d4, q2 = d0/d4: for p^2 > 4*q2 over (s^2+r1)*(s^2+r2), else over
// (s^2+m*s+q)*(s^2-m*s+q) with q^2 = q2, m^2 = 2*q-p
function biquadratic(n, d, t) {
    const [p0, p1, p2, p3] = [0, 1, 2, 3].map((k) => (n[k] ? multiply_1.divide(n[k], d[4]) : defs_1.Constants.zero));
    const [p, q2] = [multiply_1.divide(d[2], d[4]), multiply_1.divide(d[0], d[4])];
    // (A*s+B)/(s^2+b*s+c)
    const over = (A, B, b, c) => laplace_1.overQuadratic(A, B, [c, b, defs_1.Constants.one], 1, t);
    const disc = add_1.subtract(power_1.power(p, bignum_1.integer(2)), multiply_1.multiply(bignum_1.integer(4), q2));
    if (assume_1.isPositive(disc) === true) {
        const w = simplify_1.simplify(sqrt(disc));
        const [r1, r2] = [add_1.subtract(p, w), add_1.add(p, w)].map((r) => multiply_1.divide(r, bignum_1.integer(2)));
        const at = (r, sign) => {
            const c = bignum_1.integer(sign);
            const part = (u, v) => multiply_1.multiply(c, multiply_1.divide(add_1.subtract(u, multiply_1.multiply(v, r)), w));
            return over(part(p1, p3), part(p0, p2), defs_1.Constants.zero, r);
        };
        return add_1.add(at(r1, 1), at(r2, -1));
    }
    if (assume_1.isPositive(q2) !== true) {
        return null;
    }
    const q = sqrt(q2);
    const m2 = add_1.subtract(multiply_1.multiply(bignum_1.integer(2), q), p);
    if (assume_1.isPositive(m2) !== true) {
        return null;
    }
    const m = simplify_1.simplify(sqrt(m2));
    // A*s+B over the first, C*s+D over the second factor
    const [AC, BD] = [p3, multiply_1.divide(p0, q)]; // A+C, B+D
    const [CA, DB] = [multiply_1.divide(add_1.subtract(p2, BD), m), multiply_1.divide(add_1.subtract(p1, multiply_1.multiply(q, p3)), m)]; // C-A, D-B
    const half = (u) => multiply_1.divide(u, bignum_1.integer(2));
    return add_1.add(over(half(add_1.subtract(AC, CA)), half(add_1.subtract(BD, DB)), m, q), over(half(add_1.add(AC, CA)), half(add_1.add(BD, DB)), multiply_1.negate(m), q));
}
// ------------------------------------------------- roots, logs, exp(-1/s)
let depth = 0;
function byRules(F, s, t) {
    // ponytail: every rule takes a factor away, more levels only cost time
    if (depth > 4) {
        return null;
    }
    depth++;
    try {
        const c = product(factors(F).filter((g) => !find_1.Find(g, s)));
        const dep = factors(F).filter((g) => find_1.Find(g, s));
        for (const rule of [table, byDerivative, timesS, overLinear]) {
            const f = rule(dep, s, t);
            if (f && !openIn(f)) {
                return multiply_1.multiply(c, f);
            }
        }
        return null;
    }
    catch (error) {
        return null; // a limit or an integral that is not found
    }
    finally {
        depth--;
    }
}
exports.byRules = byRules;
const others = (dep, g) => product(dep.filter((h) => h !== g));
// k for s^k, k = 0 without s
function exponentOfS(p, s) {
    return !find_1.Find(p, s) ? defs_1.Constants.zero : p === s ? defs_1.Constants.one : isFn(p, defs_1.POWER) && defs_1.cadr(p) === s && !find_1.Find(defs_1.caddr(p), s) ? defs_1.caddr(p) : null;
}
function table(dep, s, t) {
    const e = dep.find(isexp);
    if (e) {
        return overExp(defs_1.caddr(e), others(dep, e), s, t);
    }
    const l = dep.find((g) => isFn(g, defs_1.LOG));
    if (l) {
        return dep.length === 2 ? logOverPower(defs_1.cadr(l), others(dep, l), s, t) : null;
    }
    // 1/(b2*((s-h)^2+a^2))^(n+1/2) ->
    // exp(h*t)*(t/a)^n*besselj(n,a*t)/(1*3*...*(2*n-1)*b2^(n+1/2)), -a^2: besseli
    // 1/(sqrt(s)*sqrt(s+1)) is 1/sqrt(s^2+s)
    const rising = (p) => {
        const lin = isFn(p, defs_1.POWER) ? laplace_1.linear(defs_1.cadr(p), s) : null;
        return !!lin && assume_1.isPositive(lin[0]) === true;
    };
    const joined = dep.length === 2 && dep.every(rising) && misc_1.equal(defs_1.caddr(dep[0]), defs_1.caddr(dep[1]));
    const g = joined ? power_1.power(misc_1.yyexpand(multiply_1.multiply(defs_1.cadr(dep[0]), defs_1.cadr(dep[1]))), defs_1.caddr(dep[0])) : dep[0];
    const n = isFn(g, defs_1.POWER) ? bignum_1.nativeInt(add_1.subtract(bignum_1.rational(-1, 2), defs_1.caddr(g))) : NaN;
    if ((dep.length !== 1 && !joined) || !(n >= 0 && n <= 20) || !is_1.ispolyexpandedform(defs_1.cadr(g), s)) {
        return null;
    }
    const b = coeff_1.coeff(defs_1.cadr(g), s);
    if (b.length !== 3 || assume_1.isPositive(b[2]) !== true) {
        return null;
    }
    const h = multiply_1.divide(b[1], multiply_1.multiply(bignum_1.integer(-2), b[2]));
    const w2 = add_1.subtract(multiply_1.divide(b[0], b[2]), power_1.power(h, bignum_1.integer(2)));
    const isJ = assume_1.isPositive(w2);
    if (!isJ && assume_1.isNegative(w2) !== true) {
        return null;
    }
    const a = sqrt(isJ ? w2 : multiply_1.negate(w2));
    const odd = product(Array.from({ length: n }, (_, k) => bignum_1.integer(2 * k + 1)));
    const J = multiply_1.multiply(power_1.power(multiply_1.divide(t, a), bignum_1.integer(n)), call(isJ ? defs_1.BESSELJ : defs_1.BESSELI, bignum_1.integer(n), multiply_1.multiply(a, t)));
    return multiply_1.divide(multiply_1.multiply(misc_1.exponential(multiply_1.multiply(h, t)), J), multiply_1.multiply(odd, power_1.power(b[2], multiply_1.negate(defs_1.caddr(g)))));
}
function overExp(u, rest, s, t) {
    // exp(-a/s)/s^(n+1) -> (t/a)^(n/2)*besselj(n,2*sqrt(a*t)), a < 0: besseli
    const k = exponentOfS(rest, s);
    const u1 = multiply_1.multiply(u, s);
    const isJ = assume_1.isNegative(u1);
    const a = isJ ? multiply_1.negate(u1) : u1;
    const n = k && -bignum_1.nativeInt(k) - 1;
    if (!find_1.Find(a, s) && assume_1.isPositive(a) === true && n >= 0) {
        const J = call(isJ ? defs_1.BESSELJ : defs_1.BESSELI, bignum_1.integer(n), multiply_1.multiply(bignum_1.integer(2), sqrt(multiply_1.multiply(a, t))));
        return multiply_1.multiply(power_1.power(multiply_1.divide(t, a), bignum_1.rational(n, 2)), J);
    }
    // exp(-b*sqrt(s)), also over sqrt(s) and s
    const b = multiply_1.negate(multiply_1.divide(u, sqrt(s)));
    if (k && !find_1.Find(b, s) && assume_1.isPositive(b) === true) {
        const bell = multiply_1.divide(misc_1.exponential(multiply_1.divide(power_1.power(b, bignum_1.integer(2)), multiply_1.multiply(bignum_1.integer(-4), t))), multiply_1.multiply(sqrt(symbol_1.symbol(defs_1.PI)), sqrt(t)));
        return is_1.isZeroAtomOrTensor(k)
            ? multiply_1.divide(multiply_1.multiply(b, bell), multiply_1.multiply(bignum_1.integer(2), t))
            : misc_1.equal(k, bignum_1.rational(-1, 2))
                ? bell
                : misc_1.equal(k, bignum_1.integer(-1))
                    ? call(defs_1.ERFC, multiply_1.divide(b, multiply_1.multiply(bignum_1.integer(2), sqrt(t))))
                    : null;
    }
    // exp(x^2+c)*erfc(x), x = l*s+m -> exp(c-t^2/(4*l^2)-m/l*t)/(l*sqrt(pi))
    const lin = isFn(rest, defs_1.ERFC) ? laplace_1.linear(defs_1.cadr(rest), s) : null;
    const c = lin && add_1.subtract(u, power_1.power(defs_1.cadr(rest), bignum_1.integer(2)));
    if (lin && !find_1.Find(c, s) && assume_1.isPositive(lin[0]) === true) {
        const [l, m] = lin;
        const x = multiply_1.divide(t, multiply_1.multiply(bignum_1.integer(2), l));
        return multiply_1.divide(misc_1.exponential(add_1.subtract(add_1.subtract(c, power_1.power(x, bignum_1.integer(2))), multiply_1.multiply(multiply_1.divide(m, l), t))), multiply_1.multiply(l, sqrt(symbol_1.symbol(defs_1.PI))));
    }
    return null;
}
// log(b*s+c)/(v1*s+v0)^n, with s = h at the pole and b*s+c = b*(s-h+r):
// r = 0: t^(n-1)/(n-1)!*(log(b)+digamma(n)-log(t))
// n = 1: log(b)+log(abs(r))-Ei(-r*t), both times exp(h*t)/v1^n
function logOverPower(u, rest, s, t) {
    const n = isFn(rest, defs_1.POWER) ? -bignum_1.nativeInt(defs_1.caddr(rest)) : 0;
    const [lu, lv] = [laplace_1.linear(u, s), n > 0 ? laplace_1.linear(defs_1.cadr(rest), s) : null];
    if (!lu || !lv || assume_1.isPositive(lu[0]) !== true) {
        return null;
    }
    const h = multiply_1.negate(multiply_1.divide(lv[1], lv[0]));
    const r = simplify_1.simplify(add_1.add(multiply_1.divide(lu[1], lu[0]), h));
    const scale = multiply_1.divide(misc_1.exponential(multiply_1.multiply(h, t)), power_1.power(lv[0], bignum_1.integer(n)));
    const log = log_1.logarithm(lu[0]);
    if (is_1.isZeroAtomOrTensor(r)) {
        const p = multiply_1.divide(power_1.power(t, bignum_1.integer(n - 1)), factorial_1.factorial(bignum_1.integer(n - 1)));
        const harmonic = sum(Array.from({ length: n - 1 }, (_, k) => bignum_1.rational(1, k + 1)));
        const digamma = add_1.add(call('digamma', defs_1.Constants.one), harmonic);
        return multiply_1.multiply(multiply_1.multiply(scale, p), add_1.subtract(add_1.add(log, digamma), log_1.logarithm(t)));
    }
    return n === 1
        ? multiply_1.multiply(scale, add_1.subtract(add_1.add(log, log_1.logarithm(abs_1.abs(r))), call('Ei', multiply_1.negate(multiply_1.multiply(r, t)))))
        : null;
}
// t*f(t) has the transform -F'(s); a limit c of F at infinity is c*dirac(t)
function byDerivative(dep, s, t) {
    const F = product(dep);
    const hasLog = (p) => [defs_1.LOG, defs_1.ARCTAN].some((name) => find_1.Find(p, symbol_1.symbol(name)));
    const dF = hasLog(F) ? derivative_1.derivative(F, s) : null;
    if (!dF || hasLog(dF)) {
        return null;
    }
    const g = laplace_1.invlaplace(integral_heuristic_1.together(dF), s, t);
    const c = openIn(g) ? null : limit_1.limit(F, s, symbol_1.symbol(defs_1.INF));
    return c && !openIn(c) ? add_1.subtract(multiply_1.multiply(c, call(defs_1.DIRAC, t)), multiply_1.divide(simplify_1.simplify(g), t)) : null;
}
// s*G(s) is the transform of g'(t)+g(0)*dirac(t)
function timesS(dep, s, t) {
    if (!dep.some((g) => assume_1.isPositive(exponentOfS(g, s) || defs_1.Constants.zero))) {
        return null;
    }
    const g = laplace_1.invlaplace(multiply_1.divide(product(dep), s), s, t);
    if (openIn(g) || find_1.Find(g, symbol_1.symbol(defs_1.DIRAC))) {
        return null;
    }
    const g0 = limit_1.limit(g, t, defs_1.Constants.zero, [1]);
    return openIn(g0) ? null : add_1.add(derivative_1.derivative(g, t), multiply_1.multiply(g0, call(defs_1.DIRAC, t)));
}
// G(s)/(b*s+c) is exp(a*t)/b times the integral of exp(-a*x)*g(x) from 0 to t,
// a = -c/b
function overLinear(dep, s, t) {
    for (const p of dep) {
        const lin = isFn(p, defs_1.POWER) && bignum_1.nativeInt(defs_1.caddr(p)) < 0 ? laplace_1.linear(defs_1.cadr(p), s) : null;
        const G = lin && multiply_1.multiply(others(dep, p), power_1.power(defs_1.cadr(p), add_1.add(defs_1.caddr(p), defs_1.Constants.one)));
        const g = G && find_1.Find(G, s) ? laplace_1.invlaplace(G, s, t) : null;
        if (!g || openIn(g) || find_1.Find(g, symbol_1.symbol(defs_1.DIRAC))) {
            continue;
        }
        const a = multiply_1.negate(multiply_1.divide(lin[1], lin[0]));
        const x = symbol_1.usr_symbol('$x'); // the parser can't produce it
        const h = multiply_1.multiply(misc_1.exponential(multiply_1.negate(multiply_1.multiply(a, x))), eval_1.Eval(subst_1.subst(g, t, x)));
        const I = assume_1.withSign(x, 'positive', () => assume_1.withSign(t, 'positive', () => defint_1.definite(h, x, defs_1.Constants.zero, t)));
        if (!openIn(I)) {
            return multiply_1.divide(multiply_1.multiply(misc_1.exponential(multiply_1.multiply(a, t)), I), lin[0]);
        }
    }
    return null;
}
