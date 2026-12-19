"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signsOut = exports.repeated = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const factorial_1 = require("./factorial");
const is_1 = require("./is");
const laplace_1 = require("./laplace");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const solve_inequality_1 = require("./solve_inequality");
const subst_1 = require("./subst");
const test_1 = require("./test");
const call = (name, ...xs) => eval_1.Eval(list_1.makeList(symbol_1.usr_symbol(name), ...xs));
const factors = (p) => (defs_1.ismultiply(p) ? p.tail() : [p]);
const terms = (p) => (defs_1.isadd(p) ? p.tail() : [p]);
const product = (ps) => ps.reduce(multiply_1.multiply, defs_1.Constants.one);
const sum = (ps) => ps.reduce(add_1.add, defs_1.Constants.zero);
const isexp = (p) => defs_1.car(p) === symbol_1.symbol(defs_1.POWER) && defs_1.cadr(p) === symbol_1.symbol(defs_1.E);
// the a of every exp(a*s+b) in p; null in place of a for exp(1/s)
function slopes(p, s) {
    if (!defs_1.iscons(p) || !find_1.Find(p, s)) {
        return [];
    }
    const lin = isexp(p) ? laplace_1.linear(defs_1.caddr(p), s) : undefined;
    return lin !== undefined ? [lin && lin[0]] : [].concat(...p.tail().map((q) => slopes(q, s)));
}
function withExp(p) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    const isFn = (name) => defs_1.car(p) === symbol_1.symbol(name);
    if (![defs_1.SINH, defs_1.COSH, defs_1.TANH].some(isFn)) {
        return list_1.makeList(...[...p].map(withExp));
    }
    const [plus, minus] = [misc_1.exponential(defs_1.cadr(p)), misc_1.exponential(multiply_1.negate(defs_1.cadr(p)))];
    return isFn(defs_1.TANH)
        ? multiply_1.divide(add_1.subtract(plus, minus), add_1.add(plus, minus))
        : multiply_1.divide(isFn(defs_1.SINH) ? add_1.subtract(plus, minus) : add_1.add(plus, minus), bignum_1.integer(2));
}
// G(s)/(1-c*exp(-T*s))^m is the sum of C(n+m-1,m-1)*c^n*exp(-n*T*s)*G(s): the
// inverse g of G again and again, T later each time, n = 0 ... floor(t/T).
// null when F has no such denominator or the sum has no closed form.
function repeated(F, s, t) {
    F = eval_1.Eval(withExp(F));
    if (defs_1.isadd(F)) {
        const parts = F.tail().map((G) => repeated(G, s, t)); // tanh(s)/s
        return parts.includes(null) ? null : sum(parts);
    }
    const isden = (g) => defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && bignum_1.nativeInt(defs_1.caddr(g)) < 0 && slopes(defs_1.cadr(g), s).length > 0;
    const dens = factors(F).filter(isden);
    if (dens.length === 0) {
        return null;
    }
    let G = product(factors(F).filter((g) => !isden(g)));
    const bases = []; // without s outside of exp
    for (const den of dens) {
        const m = -bignum_1.nativeInt(defs_1.caddr(den));
        for (const [base, k] of separated(defs_1.cadr(den), s) || []) {
            if (slopes(base, s).length) {
                bases.push([base, k * m]);
            }
            else {
                G = multiply_1.divide(G, power_1.power(base, bignum_1.integer(k * m)));
            }
        }
    }
    if (!bases.length || bases.some(([, m]) => m !== bases[0][1])) {
        return null;
    }
    // lead*exp(a*s)*(1-c*exp(-T*s))
    const m = bases[0][1];
    const parts = terms(product(bases.map(([base]) => base)));
    if (parts.length !== 2) {
        return null;
    }
    const [p, q] = parts.map((term) => {
        const a = sum(slopes(term, s));
        return [multiply_1.multiply(term, misc_1.exponential(multiply_1.negate(multiply_1.multiply(a, s)))), a];
    });
    const order = test_1.cmp_values(p[1], q[1]);
    if (!order) {
        return null;
    }
    const [[lead, a], [other, b]] = order === 1 ? [p, q] : [q, p];
    const [T, c] = [add_1.subtract(a, b), multiply_1.negate(multiply_1.divide(other, lead))];
    G = multiply_1.divide(G, multiply_1.multiply(power_1.power(lead, bignum_1.integer(m)), misc_1.exponential(multiply_1.multiply(bignum_1.integer(m), multiply_1.multiply(a, s)))));
    const delayed = [];
    for (const term of terms(G)) {
        const as = slopes(term, s);
        if (as.includes(null)) {
            return null;
        }
        const d = multiply_1.negate(sum(as));
        const H = multiply_1.multiply(term, misc_1.exponential(multiply_1.multiply(d, s)));
        const same = delayed.find((e) => misc_1.equal(e.d, d));
        if (same) {
            same.H = add_1.add(same.H, H);
        }
        else {
            delayed.push({ d, H });
        }
    }
    const results = delayed
        .filter(({ H }) => !is_1.isZeroAtomOrTensor(H))
        .map(({ d, H }) => {
        const constant = product(factors(H).filter((g) => !find_1.Find(g, s)));
        const f = copies(laplace_1.invlaplace(multiply_1.divide(H, constant), s, t), t, d, T, c, m);
        return f && multiply_1.multiply(constant, f);
    });
    return results.includes(null) ? null : sum(results);
}
exports.repeated = repeated;
// base as product of powers, each free of s or of exp(s)
function separated(base, s) {
    if (terms(base).length === 2 && terms(base).every((g) => !find_1.Find(withoutExp(g), s))) {
        return [[base, 1]];
    }
    const as = slopes(base, s).filter((a) => a === null || !is_1.isZeroAtomOrTensor(a));
    const signs = as.map((a) => a && test_1.cmp_values(a, defs_1.Constants.zero));
    if (signs.some((sign) => !sign)) {
        return null;
    }
    const inverse = solve_inequality_1.commonMultiple(as.map((a, k) => multiply_1.divide(bignum_1.integer(signs[k]), a)));
    if (!inverse) {
        return null;
    }
    const z = symbol_1.usr_symbol('$z'); // exp(s/inverse)
    const asPower = (p) => {
        if (!defs_1.iscons(p) || !find_1.Find(p, s)) {
            return p;
        }
        if (isexp(p)) {
            const [a, b] = laplace_1.linear(defs_1.caddr(p), s);
            return multiply_1.multiply(misc_1.exponential(b), power_1.power(z, multiply_1.multiply(a, inverse)));
        }
        return list_1.makeList(...[...p].map(asPower));
    };
    const back = (p) => eval_1.Eval(subst_1.subst(p, z, misc_1.exponential(multiply_1.divide(s, inverse))));
    const lowest = Math.max(0, ...as.map((a) => -bignum_1.nativeInt(multiply_1.multiply(a, inverse))));
    const P = call(defs_1.FACTOR, multiply_1.multiply(eval_1.Eval(asPower(base)), power_1.power(z, bignum_1.integer(lowest))));
    const parts = factors(P).map((g) => defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && bignum_1.nativeInt(defs_1.caddr(g)) > 0 ? [defs_1.cadr(g), bignum_1.nativeInt(defs_1.caddr(g))] : [g, 1]);
    return parts.some(([g]) => find_1.Find(g, s) && find_1.Find(g, z))
        ? null
        : [...parts.map(([g, k]) => [back(g), k]), [back(power_1.power(z, bignum_1.integer(-lowest))), 1]];
}
const withoutExp = (p) => product(factors(p).filter((g) => !isexp(g)));
// sum over n = 0 ... N of C(n+m-1,m-1)*c^n*h(t-d-n*T), N = floor((t-d)/T)
function copies(h, t, d, T, c, m) {
    const early = test_1.cmp_values(d, defs_1.Constants.zero);
    if (early === undefined || early === -1 || [defs_1.INVLAPLACE, defs_1.DIRAC].some((name) => find_1.Find(h, symbol_1.symbol(name)))) {
        return null;
    }
    const [n, N, u] = ['$n', '$N', '$u'].map((name) => symbol_1.usr_symbol(name));
    const closed = assume_1.withSign(n, 'integer', () => assume_1.withSign(N, 'integer', () => {
        const weight = Array.from({ length: m - 1 }, (_, k) => add_1.add(n, bignum_1.integer(k + 1))).reduce(multiply_1.multiply, defs_1.Constants.one);
        const shifted = eval_1.Eval(subst_1.subst(wholeTurns(h, t, u, T, n), t, add_1.subtract(u, multiply_1.multiply(n, T))));
        const term = multiply_1.multiply(multiply_1.divide(multiply_1.multiply(weight, power_1.power(c, n)), factorial_1.factorial(bignum_1.integer(m - 1))), shifted);
        return sum(terms(term).map((g) => sumOver(g, n, N)));
    }));
    if (find_1.Find(closed, symbol_1.symbol(defs_1.SUM))) {
        return null;
    }
    const k = multiply_1.divide(d, T);
    const last = is_1.isinteger(k)
        ? add_1.subtract(call(defs_1.FLOOR, multiply_1.divide(t, T)), k)
        : call(defs_1.FLOOR, multiply_1.divide(add_1.subtract(t, d), T));
    const f = eval_1.Eval(signsOut(eval_1.Eval(subst_1.subst(subst_1.subst(closed, N, last), u, add_1.subtract(t, d)))));
    // the weight, and so the closed form, is 0 for N = -1 ... -m, but not before
    return test_1.cmp_values(d, multiply_1.multiply(bignum_1.integer(m), T)) === 1 ? multiply_1.multiply(call('heaviside', add_1.subtract(t, d)), f) : f;
}
// what does not depend on n stands before the sum, exp(n*T) without the
// exp(-u) beside it
function sumOver(g, n, N) {
    let [before, inside] = [defs_1.Constants.one, defs_1.Constants.one];
    for (const p of factors(g)) {
        const lin = isexp(p) ? laplace_1.linear(defs_1.caddr(p), n) : null;
        before = multiply_1.multiply(before, lin ? misc_1.exponential(lin[1]) : find_1.Find(p, n) ? defs_1.Constants.one : p);
        inside = multiply_1.multiply(inside, lin ? misc_1.exponential(multiply_1.multiply(lin[0], n)) : find_1.Find(p, n) ? p : defs_1.Constants.one);
    }
    return multiply_1.multiply(before, call(defs_1.SUM, inside, n, defs_1.Constants.zero, N));
}
// (-1)^(1+x) = -(-1)^x, so that the copies of both half periods of
// abs(sin(t)) come together
function signsOut(p) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    if (defs_1.car(p) === symbol_1.symbol(defs_1.POWER) && misc_1.equal(defs_1.cadr(p), defs_1.Constants.negOne) && defs_1.isadd(defs_1.caddr(p))) {
        const whole = sum(terms(defs_1.caddr(p)).filter(is_1.isinteger));
        return multiply_1.multiply(power_1.power(defs_1.Constants.negOne, whole), power_1.power(defs_1.Constants.negOne, add_1.subtract(defs_1.caddr(p), whole)));
    }
    return list_1.makeList(...[...p].map(signsOut));
}
exports.signsOut = signsOut;
// sin(w*t) with w*T = k*pi is (-1)^(k*n)*sin(w*u) for t = u-n*T
function wholeTurns(h, t, u, T, n) {
    if (!defs_1.iscons(h)) {
        return h;
    }
    if (defs_1.car(h) === symbol_1.symbol(defs_1.SIN) || defs_1.car(h) === symbol_1.symbol(defs_1.COS)) {
        const k = multiply_1.divide(multiply_1.multiply(derivative_1.derivative(defs_1.cadr(h), t), T), symbol_1.symbol(defs_1.PI));
        return is_1.isinteger(k) ? multiply_1.multiply(power_1.power(defs_1.Constants.negOne, multiply_1.multiply(k, n)), eval_1.Eval(subst_1.subst(h, t, u))) : h;
    }
    return list_1.makeList(...[...h].map((p) => wholeTurns(p, t, u, T, n)));
}
