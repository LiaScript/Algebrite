"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.growsFast = exports.asymptoticLimit = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const abs_1 = require("./abs");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const float_1 = require("./float");
const is_1 = require("./is");
const factorial_1 = require("./factorial");
const list_1 = require("./list");
const log_1 = require("./log");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const simplify_1 = require("./simplify");
const EPS = 1e-9;
const compare = (p, q) => Math.abs(p[0] - q[0]) > EPS ? p[0] - q[0] : Math.abs(p[1] - q[1]) > EPS ? p[1] - q[1] : 0;
const plus = (p, q) => [p[0] + q[0], p[1] + q[1]];
const larger = (p, q) => (!p ? q : !q ? p : compare(p, q) > 0 ? p : q);
const MAX_TERMS = 40;
const ORDERS = 6; // terms of log(1+u), 1/(1+u), (1+u)^r
const isZero = (c) => {
    if (is_1.isZeroAtomOrTensor(c)) {
        return true;
    }
    return !assume_1.hasSymbol(c) && !(Math.abs(toNumber(c)) > 1e-6) && assume_1.constantSign(c) === 0;
};
function collect(terms, err) {
    const groups = [];
    for (const t of terms) {
        const g = groups.find((h) => compare(h.o, t.o) === 0);
        if (g) {
            g.c = add_1.add(g.c, t.c);
        }
        else {
            groups.push(Object.assign({}, t));
        }
    }
    let result = groups
        .filter((t) => !err || compare(t.o, err) > 0)
        .map((t) => ({ c: simplify_1.simplify(t.c), o: t.o }))
        .filter((t) => !is_1.isZeroAtomOrTensor(t.c))
        .sort((p, q) => compare(q.o, p.o));
    // only the largest term has to be certified
    while (result.length > 0 && isZero(result[0].c)) {
        result.shift();
    }
    if (result.length > MAX_TERMS) {
        err = larger(err, result[MAX_TERMS].o);
        result = result.slice(0, MAX_TERMS);
    }
    return { terms: result, err };
}
const constant = (c) => collect([{ c, o: [0, 0] }]);
const sum = (p, q) => collect([...p.terms, ...q.terms], larger(p.err, q.err));
const scale = (p, c) => ({
    terms: p.terms.map((t) => ({ c: multiply_1.multiply(t.c, c), o: t.o })),
    err: p.err
});
function product(p, q) {
    run_1.check_esc_flag();
    const top = (s) => (s.terms.length ? s.terms[0].o : s.err);
    const error = (s, t) => s.err && top(t) && plus(s.err, top(t));
    const terms = [];
    p.terms.forEach((s) => q.terms.forEach((t) => terms.push({ c: multiply_1.multiply(s.c, t.c), o: plus(s.o, t.o) })));
    return collect(terms, larger(error(p, q), error(q, p)));
}
// p = T*(1+u) with the largest term T
function split(p) {
    if (p.terms.length === 0) {
        return undefined;
    }
    const T = p.terms[0];
    const inverse = { terms: [{ c: multiply_1.divide(defs_1.Constants.one, T.c), o: [-T.o[0], -T.o[1]] }] };
    return { T, u: product({ terms: p.terms.slice(1), err: p.err }, inverse) };
}
// sum of a(n)*u^n for n < ORDERS
function powerSeries(u, a) {
    var _a;
    let result = constant(a(0));
    if (u.terms.length === 0 && !u.err) {
        return result;
    }
    let un = constant(defs_1.Constants.one);
    for (let n = 1; n < ORDERS; n++) {
        un = product(un, u);
        result = sum(result, scale(un, a(n)));
    }
    const rest = product(un, u);
    return sum(result, { terms: [], err: larger((_a = rest.terms[0]) === null || _a === void 0 ? void 0 : _a.o, rest.err) });
}
function powerOf(p, r) {
    const s = split(p);
    const e = toNumber(r);
    if (!s || isNaN(e) || (!is_1.isinteger(r) && assume_1.isPositive(s.T.c) !== true)) {
        return undefined;
    }
    const T = { c: power_1.power(s.T.c, r), o: [s.T.o[0] * e, s.T.o[1] * e] };
    const binomials = [defs_1.Constants.one];
    for (let n = 1; n < ORDERS; n++) {
        binomials.push(multiply_1.divide(multiply_1.multiply(binomials[n - 1], add_1.add(r, bignum_1.integer(1 - n))), bignum_1.integer(n)));
    }
    return product({ terms: [T] }, powerSeries(s.u, (n) => binomials[n]));
}
// log(abs(p))
function logOfSeries(p) {
    const s = split(p);
    if (!s || Math.abs(s.T.o[1]) > EPS) {
        return undefined; // log(log(X)) is no term
    }
    return sum(collect([
        { c: log_1.logarithm(abs_1.abs(s.T.c)), o: [0, 0] },
        { c: toRational(s.T.o[0]), o: [0, 1] }
    ]), powerSeries(s.u, (n) => (n ? bignum_1.rational(n % 2 ? 1 : -1, n) : defs_1.Constants.zero)));
}
// an order is a sum of fractions with small denominators
function toRational(x) {
    for (let q = 1; q <= 60; q++) {
        if (Math.abs(x * q - Math.round(x * q)) < EPS * q) {
            return multiply_1.divide(bignum_1.integer(Math.round(x * q)), bignum_1.integer(q));
        }
    }
    return run_1.stop('limit: exponent');
}
const toNumber = (p) => {
    const v = float_1.zzfloat(p);
    return defs_1.isdouble(v) ? v.d : NaN;
};
const isFn = (p, name) => defs_1.iscons(p) && defs_1.car(p) === symbol_1.usr_symbol(name);
// p itself as a series
function valueOf(p, X) {
    if (!find_1.Find(p, X)) {
        return constant(p);
    }
    if (p === X) {
        return { terms: [{ c: defs_1.Constants.one, o: [1, 0] }] };
    }
    if (defs_1.isadd(p) || defs_1.ismultiply(p)) {
        const parts = p.tail().map((q) => valueOf(q, X));
        return parts.every((s) => s)
            ? parts.reduce(defs_1.isadd(p) ? sum : product)
            : defs_1.ismultiply(p)
                ? expOfLog(p, X)
                : undefined;
    }
    if (defs_1.ispower(p)) {
        const s = find_1.Find(defs_1.caddr(p), X) ? undefined : valueOf(defs_1.cadr(p), X);
        return (s && powerOf(s, defs_1.caddr(p))) || expOfLog(p, X);
    }
    if (defs_1.car(p) === symbol_1.symbol(defs_1.LOG)) {
        const g = logOf(defs_1.cadr(p), X);
        return g && g.sign === 1 ? g.log : undefined;
    }
    if (isFn(p, 'harmonic')) {
        // digamma(g+1) plus Euler's constant -digamma(1)
        const digamma = (q) => list_1.makeList(symbol_1.usr_symbol('digamma'), q);
        return valueOf(add_1.subtract(digamma(add_1.add(defs_1.cadr(p), defs_1.Constants.one)), digamma(defs_1.Constants.one)), X);
    }
    if (isFn(p, 'digamma')) {
        // log(g) - 1/(2g) - 1/(12g^2) + O(1/g^4)
        const g = valueOf(defs_1.cadr(p), X);
        const L = g && growsToInfinity(g) && logOfSeries(g);
        const inverse = g && powerOf(g, defs_1.Constants.negOne);
        if (!L || !inverse) {
            return undefined;
        }
        const square = product(inverse, inverse);
        const rest = product(square, square);
        return [
            scale(inverse, bignum_1.rational(-1, 2)),
            scale(square, bignum_1.rational(-1, 12)),
            { terms: [], err: rest.terms[0].o }
        ].reduce(sum, L);
    }
    if (isFn(p, 'polygamma')) {
        // +-((n-1)!/g^n + n!/(2*g^(n+1)) + (n+1)!/(12*g^(n+2)) + O(1/g^(n+4)))
        const n = bignum_1.nativeInt(defs_1.cadr(p));
        const g = n > 0 && n <= 20 ? valueOf(defs_1.caddr(p), X) : undefined;
        if (!g || !growsToInfinity(g)) {
            return undefined;
        }
        const powers = [n, n + 1, n + 2, n + 4].map((k) => powerOf(g, bignum_1.integer(-k)));
        if (powers.some((s) => !s)) {
            return undefined;
        }
        const [a, b, c, rest] = powers;
        const front = multiply_1.multiply(bignum_1.integer(Math.pow((-1), (n + 1))), factorial_1.factorial(bignum_1.integer(n - 1)));
        return [
            scale(b, multiply_1.multiply(front, bignum_1.rational(n, 2))),
            scale(c, multiply_1.multiply(front, bignum_1.rational(n * (n + 1), 12))),
            { terms: [], err: rest.terms[0].o }
        ].reduce(sum, scale(a, front));
    }
    return undefined;
}
// (X+1)!/X!, Gamma(X+1/2)/Gamma(X): what grows faster than X^n cancels in
// the logarithm c + r*log(X) + u with u -> 0, the value is exp(c)*X^r*exp(u)
function expOfLog(p, X) {
    const g = logOf(p, X);
    if (!g || !g.sign) {
        return undefined;
    }
    const front = { c: bignum_1.integer(g.sign), o: [0, 0] };
    const small = [];
    for (const t of g.log.terms) {
        const order = compare(t.o, [0, 0]);
        if (order < 0) {
            small.push(t);
        }
        else if (order === 0) {
            front.c = multiply_1.multiply(front.c, expOfSum(t.c));
        }
        else if (compare(t.o, [0, 1]) === 0 && defs_1.isNumericAtom(t.c)) {
            front.o = [toNumber(t.c), 0];
        }
        else {
            return undefined;
        }
    }
    if (g.log.err && compare(g.log.err, [0, 0]) >= 0) {
        return undefined;
    }
    let factorial = defs_1.Constants.one;
    const exp = powerSeries({ terms: small, err: g.log.err }, (n) => {
        factorial = n ? multiply_1.multiply(factorial, bignum_1.integer(n)) : factorial;
        return multiply_1.divide(defs_1.Constants.one, factorial);
    });
    return product({ terms: [front] }, exp);
}
// exp(log(2)/2 + log(pi)/2) as 2^(1/2)*pi^(1/2)
function expOfSum(c) {
    const p = misc_1.yyexpand(c);
    return (defs_1.isadd(p) ? p.tail() : [p]).map(misc_1.exponential).reduce(multiply_1.multiply);
}
const growsToInfinity = (g) => g.terms.length > 0 && compare(g.terms[0].o, [0, 0]) > 0 && assume_1.isPositive(g.terms[0].c) === true;
function logOf(p, X) {
    var _a;
    if (!find_1.Find(p, X)) {
        const sign = assume_1.isPositive(p) === true ? 1 : assume_1.isNegative(p) === true ? -1 : 0;
        return is_1.isZeroAtomOrTensor(p) ? undefined : { log: constant(log_1.logarithm(abs_1.abs(p))), sign };
    }
    if (defs_1.ismultiply(p)) {
        let result = { log: { terms: [] }, sign: 1 };
        for (const q of p.tail()) {
            const s = logOf(q, X);
            if (!s) {
                return undefined;
            }
            result = {
                log: sum(result.log, s.log),
                sign: (result.sign * s.sign),
                alternating: result.alternating || s.alternating
            };
        }
        return result;
    }
    if (defs_1.isfactorial(p) || isFn(p, 'gamma') || isFn(p, 'Gamma')) {
        return stirling(p, X);
    }
    if ((isFn(p, defs_1.BESSELI) || isFn(p, defs_1.BESSELK)) && !find_1.Find(defs_1.cadr(p), X)) {
        return bessel(p, X);
    }
    if (defs_1.ispower(p)) {
        const [b, e] = [defs_1.cadr(p), defs_1.caddr(p)];
        const g = logOf(b, X);
        const exponent = valueOf(e, X);
        if (!g || !exponent) {
            return undefined;
        }
        const log = product(exponent, g.log);
        if (g.sign === 1) {
            return { log, sign: 1 };
        }
        const n = is_1.isinteger(e) ? toNumber(e) : NaN;
        return isNaN(n)
            ? { log, sign: 0, alternating: g.sign < 0 && find_1.Find(e, X) ? p : g.alternating }
            : { log, sign: n % 2 === 0 ? 1 : g.sign, alternating: n % 2 === 0 ? undefined : g.alternating };
    }
    const value = valueOf(p, X);
    if (value) {
        const log = logOfSeries(value);
        const c = (_a = value.terms[0]) === null || _a === void 0 ? void 0 : _a.c;
        return log && { log, sign: assume_1.isPositive(c) === true ? 1 : assume_1.isNegative(c) === true ? -1 : 0 };
    }
    // the term that outgrows all others exponentially
    if (defs_1.isadd(p)) {
        const terms = p.tail();
        const logs = terms.map((q) => logOf(q, X));
        const i = logs.every((g) => g)
            ? logs.findIndex((g) => logs.every((h) => {
                const d = h === g ? undefined : sum(g.log, scale(h.log, defs_1.Constants.negOne));
                return !d || (growsToInfinity(d) && d.terms[0].o[0] > EPS);
            }))
            : -1;
        return i < 0 ? undefined : Object.assign(Object.assign({}, logs[i]), { main: terms[i] });
    }
    return undefined;
}
// log(g!) = (g+1/2)*log(g) - g + log(2*pi)/2 + 1/(12g) - 1/(360g^3) + O(1/g^5),
// log(Gamma(g)) is less by log(g)
function stirling(p, X) {
    const g = valueOf(defs_1.cadr(p), X);
    if (!g || !growsToInfinity(g)) {
        return undefined;
    }
    const L = logOfSeries(g);
    const inverse = powerOf(g, defs_1.Constants.negOne);
    if (!L || !inverse) {
        return undefined;
    }
    const cube = product(inverse, product(inverse, inverse));
    const rest = product(cube, product(inverse, inverse));
    const front = sum(g, constant(bignum_1.rational(defs_1.isfactorial(p) ? 1 : -1, 2)));
    const log = [
        scale(g, defs_1.Constants.negOne),
        constant(multiply_1.divide(log_1.logarithm(multiply_1.multiply(bignum_1.integer(2), symbol_1.symbol(defs_1.PI))), bignum_1.integer(2))),
        scale(inverse, bignum_1.rational(1, 12)),
        scale(cube, bignum_1.rational(-1, 360)),
        { terms: [], err: rest.terms[0].o }
    ].reduce(sum, product(front, L));
    return { log, sign: 1 };
}
// I_n(g) = exp(g)/sqrt(2*pi*g)*(1 - a1 + a2 - a3 + O(1/g^4)),
// a_k = a_(k-1)*(4n^2-(2k-1)^2)/(8k*g), and
// K_n(g) = sqrt(pi/(2*g))*exp(-g)*(1 + a1 + a2 + a3 + O(1/g^4))
function bessel(p, X) {
    const g = valueOf(defs_1.caddr(p), X);
    const L = g && growsToInfinity(g) && logOfSeries(g);
    const inverse = g && powerOf(g, defs_1.Constants.negOne);
    if (!L || !inverse) {
        return undefined;
    }
    const isK = isFn(p, defs_1.BESSELK);
    const mu = multiply_1.multiply(bignum_1.integer(4), power_1.power(defs_1.cadr(p), bignum_1.integer(2)));
    let a = constant(defs_1.Constants.one);
    let S = a;
    for (let k = 1; k <= 3; k++) {
        const c = multiply_1.divide(add_1.subtract(bignum_1.integer(Math.pow((2 * k - 1), 2)), mu), bignum_1.integer(8 * k));
        a = scale(product(a, inverse), isK ? multiply_1.negate(c) : c);
        S = sum(S, a);
    }
    const square = product(inverse, inverse);
    const correction = logOfSeries(sum(S, { terms: [], err: product(square, square).terms[0].o }));
    const pi = log_1.logarithm(symbol_1.symbol(defs_1.PI));
    const front = multiply_1.divide(add_1.add(log_1.logarithm(bignum_1.integer(2)), isK ? multiply_1.negate(pi) : pi), bignum_1.integer(-2));
    return correction && {
        log: [scale(L, bignum_1.rational(-1, 2)), constant(front), correction].reduce(sum, isK ? scale(g, defs_1.Constants.negOne) : g),
        sign: 1
    };
}
// the limit of a series: a value, +-inf, or undefined
function limitOf(s) {
    const zero = [0, 0];
    const T = s.terms[0];
    if (!T || compare(T.o, zero) < 0) {
        return !s.err || compare(s.err, zero) < 0 ? defs_1.Constants.zero : undefined;
    }
    if (compare(T.o, zero) === 0) {
        return !s.err || compare(s.err, zero) < 0 ? T.c : undefined;
    }
    const sign = assume_1.isPositive(T.c) === true ? 1 : assume_1.isNegative(T.c) === true ? -1 : 0;
    if (!sign) {
        run_1.stop(`limit: the result depends on the sign of ${T.c}, use assume`);
    }
    return multiply_1.multiply(bignum_1.integer(sign), symbol_1.symbol(defs_1.INF));
}
// lim F for X -> inf, undefined when F has no such expansion
function asymptoticLimit(F, X) {
    // a constant factor of unknown sign, 1/k!
    const constants = defs_1.ismultiply(F) ? F.tail().filter((p) => !find_1.Find(p, X)) : [];
    if (constants.length > 0) {
        const c = constants.reduce(multiply_1.multiply);
        const r = asymptoticLimit(multiply_1.divide(F, c), X);
        return r === undefined || is_1.isZeroAtomOrTensor(r)
            ? r
            : !find_1.Find(r, symbol_1.symbol(defs_1.INF))
                ? multiply_1.multiply(c, r)
                : assume_1.isPositive(c) === true
                    ? r
                    : assume_1.isNegative(c) === true
                        ? multiply_1.negate(r)
                        : run_1.stop(`limit: the result depends on the sign of ${c}, use assume`);
    }
    const value = valueOf(F, X);
    if (value) {
        return limitOf(value);
    }
    const g = logOf(F, X);
    if (!g) {
        return undefined;
    }
    const L = limitOf(g.log);
    if (L === undefined) {
        return undefined;
    }
    if (g.main && L === symbol_1.symbol(defs_1.INF)) {
        return asymptoticLimit(g.main, X); // says whose sign is not known
    }
    if (equalsMinusInf(L)) {
        return defs_1.Constants.zero; // whatever the sign
    }
    if (g.alternating) {
        run_1.stop(`limit: the limit does not exist: ${g.alternating} keeps changing its sign`);
    }
    return g.sign ? multiply_1.multiply(bignum_1.integer(g.sign), L === symbol_1.symbol(defs_1.INF) ? L : expOfSum(L)) : undefined;
}
exports.asymptoticLimit = asymptoticLimit;
const equalsMinusInf = (p) => defs_1.ismultiply(p) && multiply_1.negate(p) === symbol_1.symbol(defs_1.INF);
// X inside a factorial, gamma, digamma, besseli or besselk, where the general methods of limit()
// cannot differentiate or substitute, or in an exponent: L'Hopital takes long
// on 27^X*exp(2*X)/X^X
function growsFast(p, X) {
    return (defs_1.iscons(p) &&
        find_1.Find(p, X) &&
        (defs_1.isfactorial(p) ||
            (defs_1.ispower(p) && find_1.Find(defs_1.caddr(p), X)) ||
            ['gamma', 'Gamma', 'digamma', 'harmonic', 'polygamma', defs_1.BESSELI, defs_1.BESSELK].some((name) => isFn(p, name)) ||
            p.tail().some((q) => growsFast(q, X))));
}
exports.growsFast = growsFast;
