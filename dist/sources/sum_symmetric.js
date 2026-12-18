"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shiftedPower = exports.fromFirst = exports.symmetricSum = exports.denominatorFactors = exports.powerSum = exports.squareRoot = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const cos_1 = require("./cos");
const cosh_1 = require("./cosh");
const denominator_1 = require("./denominator");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const expand_1 = require("./expand");
const is_1 = require("./is");
const log_1 = require("./log");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const power_1 = require("./power");
const rationalize_1 = require("./rationalize");
const simplify_1 = require("./simplify");
const sin_1 = require("./sin");
const sinh_1 = require("./sinh");
const subst_1 = require("./subst");
const zeta_1 = require("./zeta");
// more terms than this are not added to or taken from a known series
const MAX_HEAD = 50;
// r = s*y^2 with s = -1 for a term with a minus sign. y is any square root,
// x for x^2: it goes into even functions only.
function squareRoot(r) {
    const negative = is_1.isnegativeterm(r) || assume_1.isNegative(r) === true;
    const p = negative ? multiply_1.negate(r) : r;
    const half = bignum_1.rational(1, 2);
    const y = (defs_1.ismultiply(p) ? p.tail() : [p])
        .map((f) => defs_1.ispower(f) && defs_1.isNumericAtom(caddrOf(f))
        ? power_1.power(f.tail()[0], multiply_1.multiply(caddrOf(f), half))
        : power_1.power(f, half))
        .reduce(multiply_1.multiply, defs_1.Constants.one);
    return { y, negative };
}
exports.squareRoot = squareRoot;
const caddrOf = (p) => (defs_1.ispower(p) ? p.tail()[1] : defs_1.Constants.one);
// sum_{j>0} (+-1)^j/j^s on the grid, null without a closed form
function powerSum(s, { half, alternating }) {
    const two = (e) => power_1.power(bignum_1.integer(2), e);
    if (!half) {
        return !alternating
            ? zeta_1.zeta(s)
            : bignum_1.nativeInt(s) === 1
                ? multiply_1.negate(log_1.logarithm(bignum_1.integer(2)))
                : multiply_1.negate(multiply_1.multiply(add_1.subtract(defs_1.Constants.one, two(add_1.subtract(defs_1.Constants.one, s))), zeta_1.zeta(s)));
    }
    if (!alternating) {
        return multiply_1.multiply(add_1.subtract(two(s), defs_1.Constants.one), zeta_1.zeta(s));
    }
    // sum (-1)^n/(n+1/2)^(2m+1) = pi^(2m+1)/2*c(m), 1/cos(y) = sum c(m)*y^(2m)
    const n = bignum_1.nativeInt(s);
    if (isNaN(n) || n % 2 === 0 || n > 2 * MAX_HEAD) {
        return null;
    }
    const c = [defs_1.Constants.one];
    for (let m = 1; m <= (n - 1) / 2; m++) {
        let next = defs_1.Constants.zero;
        let f = defs_1.Constants.one; // (-1)^(k+1)/(2k)!
        for (let k = 1; k <= m; k++) {
            f = multiply_1.divide(f, bignum_1.integer((k === 1 ? 1 : -1) * 2 * k * (2 * k - 1)));
            next = add_1.add(next, multiply_1.multiply(f, c[m - k]));
        }
        c.push(next);
    }
    return multiply_1.multiply(multiply_1.divide(power_1.power(symbol_1.symbol(defs_1.PI), s), bignum_1.integer(2)), c[(n - 1) / 2]);
}
exports.powerSum = powerSum;
// the sum over j > 0 (with the factor j on the alternating half-integers) of
// 1/(j^2-t) at t = w^2, or t = -w^2 when negative
function simplePole(w, negative, { half, alternating }) {
    const pi = symbol_1.symbol(defs_1.PI);
    const z = multiply_1.multiply(pi, w);
    const [sin, cos] = negative ? [sinh_1.ysinh, cosh_1.ycosh] : [sin_1.sine, cos_1.cosine];
    const front = multiply_1.divide(pi, multiply_1.multiply(bignum_1.integer(2), w));
    if (half) {
        return alternating
            ? multiply_1.divide(pi, multiply_1.multiply(bignum_1.integer(2), cos(z)))
            : multiply_1.multiply(front, tangent(z, negative));
    }
    const edge = multiply_1.divide(defs_1.Constants.one, multiply_1.multiply(bignum_1.integer(2), power_1.power(w, bignum_1.integer(2))));
    const r = add_1.subtract(edge, multiply_1.divide(front, alternating ? sin(z) : tangent(z, negative)));
    return negative ? multiply_1.negate(r) : r;
}
const tangent = (z, hyperbolic) => eval_1.Eval(list_1.makeList(symbol_1.symbol(hyperbolic ? 'tanh' : 'tan'), z));
// the same for (e*t+f)/(t^2+b*t+c) at t = j^2, whose zeros are the conjugate
// numbers (p+i*q)^2 and (p-i*q)^2
function conjugatePoles(e, f, b, c, { half, alternating }) {
    const pi = symbol_1.symbol(defs_1.PI);
    const M = power_1.power(c, bignum_1.rational(1, 2));
    const u = multiply_1.divide(b, bignum_1.integer(-2));
    const v = power_1.power(add_1.subtract(c, multiply_1.multiply(u, u)), bignum_1.rational(1, 2));
    const part = (s) => simplify_1.simplify(power_1.power(multiply_1.divide(s, bignum_1.integer(2)), bignum_1.rational(1, 2)));
    const [p, q] = [part(add_1.add(M, u)), part(add_1.subtract(M, u))];
    const [P, Q] = [multiply_1.multiply(pi, p), multiply_1.multiply(pi, q)];
    const double = (t) => multiply_1.multiply(bignum_1.integer(2), t);
    const pair = (s, t) => multiply_1.multiply(double(s), t);
    const cosh2Q = cosh_1.ycosh(double(Q));
    const cos2P = cos_1.cosine(double(P));
    // C = cr+i*ci is cot, 1/sin, tan or 1/cos of pi*(p+i*q)
    const [cr, ci] = half
        ? alternating
            ? [pair(cos_1.cosine(P), cosh_1.ycosh(Q)), pair(sin_1.sine(P), sinh_1.ysinh(Q))]
            : [sin_1.sine(double(P)), sinh_1.ysinh(double(Q))]
        : alternating
            ? [pair(sin_1.sine(P), cosh_1.ycosh(Q)), multiply_1.negate(pair(cos_1.cosine(P), sinh_1.ysinh(Q)))]
            : [sin_1.sine(double(P)), multiply_1.negate(sinh_1.ysinh(double(Q)))];
    const size = half ? add_1.add(cosh2Q, cos2P) : add_1.subtract(cosh2Q, cos2P);
    // A = (e*t+f)/(p+i*q), without the division on the alternating half-integers
    const g = multiply_1.divide(f, M);
    const [ar, ai] = half && alternating
        ? [add_1.add(multiply_1.multiply(e, u), f), multiply_1.multiply(e, v)]
        : [multiply_1.multiply(add_1.add(e, g), p), multiply_1.multiply(add_1.subtract(e, g), q)];
    const im = multiply_1.divide(multiply_1.multiply(pi, add_1.add(multiply_1.multiply(ar, ci), multiply_1.multiply(ai, cr))), multiply_1.multiply(double(v), size));
    return half ? im : multiply_1.negate(add_1.add(multiply_1.divide(f, double(c)), im));
}
// the factors of the denominator with x in them, (x^2+1)^2 as it is
const denominatorFactors = (F, x) => {
    const D = defs_1.noexpand(denominator_1.denominator, F);
    return (defs_1.ismultiply(D) ? D.tail() : [D]).filter((p) => find_1.Find(p, x));
};
exports.denominatorFactors = denominatorFactors;
// one partial fraction in t = j^2
function fraction(F, t, grid) {
    var _a;
    const factors = exports.denominatorFactors(F, t);
    if (factors.length !== 1) {
        return null;
    }
    const [base, n] = defs_1.ispower(factors[0])
        ? [factors[0].tail()[0], bignum_1.nativeInt(factors[0].tail()[1])]
        : [factors[0], 1];
    const k = coeff_1.coeff(misc_1.yyexpand(base), t);
    const front = simplify_1.simplify(multiply_1.multiply(F, power_1.power(base, bignum_1.integer(n))));
    if (k.length === 2 && n >= 1 && !find_1.Find(front, t)) {
        const c = multiply_1.divide(front, power_1.power(k[1], bignum_1.integer(n)));
        const t0 = simplify_1.simplify(multiply_1.negate(multiply_1.divide(k[0], k[1])));
        if (is_1.isZeroAtomOrTensor(t0)) {
            const value = powerSum(bignum_1.integer(2 * n - (grid.half && grid.alternating ? 1 : 0)), grid);
            return value && multiply_1.multiply(c, value);
        }
        return multiply_1.multiply(c, higherPole(t0, n, grid));
    }
    if (k.length !== 3 || n !== 1) {
        return null; // shortcut: no repeated pair of complex zeros in j^2
    }
    const num = coeff_1.coeff(misc_1.yyexpand(front), t);
    const [c, b] = [multiply_1.divide(k[0], k[2]), multiply_1.divide(k[1], k[2])];
    const [f, e] = [num[0], (_a = num[1]) !== null && _a !== void 0 ? _a : defs_1.Constants.zero].map((q) => multiply_1.divide(q, k[2]));
    const square = simplify_1.simplify(add_1.subtract(multiply_1.multiply(b, b), multiply_1.multiply(bignum_1.integer(4), c)));
    if (assume_1.isNegative(square) === true) {
        return conjugatePoles(e, f, b, c, grid);
    }
    if (assume_1.isPositive(square) !== true) {
        return null;
    }
    const root = power_1.power(square, bignum_1.rational(1, 2));
    const [t1, t2] = [root, multiply_1.negate(root)].map((r) => multiply_1.divide(add_1.subtract(r, b), bignum_1.integer(2)));
    const residue = (p, q) => multiply_1.divide(add_1.add(multiply_1.multiply(e, p), f), add_1.subtract(p, q));
    return add_1.add(multiply_1.multiply(residue(t1, t2), higherPole(t1, 1, grid)), multiply_1.multiply(residue(t2, t1), higherPole(t2, 1, grid)));
}
// 1/(j^2-t)^n through (d/dt)^(n-1)/(n-1)!, d/dt = +-1/(2w)*d/dw
function higherPole(t0, n, grid) {
    const { y, negative } = squareRoot(t0);
    if (n === 1) {
        return simplePole(y, negative, grid);
    }
    const w = symbol_1.usr_symbol('$w');
    let g = simplePole(w, negative, grid);
    for (let k = 1; k < n; k++) {
        g = multiply_1.divide(derivative_1.derivative(g, w), multiply_1.multiply(bignum_1.integer((negative ? -2 : 2) * k), w));
    }
    return eval_1.Eval(subst_1.subst(g, w, y));
}
// sum_{x>=a} R(x), or (-1)^x*R(x), null when R is not symmetric
function symmetricSum(R, x, a, alternating) {
    const from = bignum_1.nativeInt(a);
    const D = misc_1.yyexpand(denominator_1.denominator(rationalize_1.rationalize(R)));
    const d = find_1.Find(D, x) && is_1.ispolyexpandedform(D, x) ? coeff_1.coeff(D, x) : [];
    const n = d.length - 1;
    if (isNaN(from) || n < 1) {
        return null;
    }
    const center = simplify_1.simplify(multiply_1.divide(d[n - 1], multiply_1.multiply(bignum_1.integer(-n), d[n])));
    const twice = bignum_1.nativeInt(multiply_1.multiply(bignum_1.integer(2), center));
    if (isNaN(twice)) {
        return null;
    }
    const grid = { half: twice % 2 !== 0, alternating };
    // R as a function of t = j^2, divided by j on the alternating half-integers
    const j = symbol_1.usr_symbol('$j');
    const t = symbol_1.usr_symbol('$t');
    const shifted = rationalize_1.rationalize(eval_1.Eval(subst_1.subst(R, x, add_1.add(j, center))));
    const [num, den] = [numerator_1.numerator(shifted), denominator_1.denominator(shifted)].map((p) => coeff_1.coeff(misc_1.yyexpand(p), j));
    if (grid.half && alternating) {
        den.unshift(defs_1.Constants.zero);
    }
    const only = (c, parity) => c.every((v, i) => i % 2 === parity || is_1.isZeroAtomOrTensor(simplify_1.simplify(v)));
    const parity = [0, 1].find((r) => only(num, r) && only(den, r));
    if (parity === undefined) {
        return null;
    }
    const inSquare = (c) => c
        .filter((_, i) => i % 2 === parity)
        .reduce((s, v, i) => add_1.add(s, multiply_1.multiply(v, power_1.power(t, bignum_1.integer(i)))), defs_1.Constants.zero);
    const P = expand_1.apart(multiply_1.divide(inSquare(num), inSquare(den)), t);
    let sum = defs_1.Constants.zero;
    for (const F of defs_1.isadd(P) ? P.tail() : [P]) {
        const value = fraction(F, t, grid);
        if (!value) {
            return null;
        }
        sum = add_1.add(sum, value);
    }
    // (-1)^x = (-1)^shift*(-1)^j, or (-1)^(j-1/2)
    const shift = Math.floor((twice + 1) / 2);
    if (alternating && shift % 2 !== 0) {
        sum = multiply_1.negate(sum);
    }
    return fromFirst(sum, Math.floor(twice / 2) + 1, from, (k) => {
        const value = eval_1.Eval(subst_1.subst(R, x, bignum_1.integer(k)));
        return alternating && k % 2 !== 0 ? multiply_1.negate(value) : value;
    });
}
exports.symmetricSum = symmetricSum;
// the sum over x >= from, when it is known over x >= first
function fromFirst(sum, first, from, term) {
    if (Math.abs(first - from) > MAX_HEAD) {
        return null;
    }
    for (let k = first; k < from; k++) {
        sum = add_1.subtract(sum, term(k));
    }
    for (let k = from; k < first; k++) {
        sum = add_1.add(sum, term(k));
    }
    return sum;
}
exports.fromFirst = fromFirst;
// sum_{x>=a} c/(q*x+p)^s, or with the sign (-1)^x, for 2*p/q an integer and
// a number s
function shiftedPower(u, x, a, alternating) {
    const f = exports.denominatorFactors(u, x);
    const from = bignum_1.nativeInt(a);
    if (f.length !== 1 || isNaN(from) || find_1.Find(numerator_1.numerator(u), x)) {
        return null;
    }
    const [base, s] = defs_1.ispower(f[0]) ? f[0].tail() : [f[0], defs_1.Constants.one];
    const k = is_1.ispolyexpandedform(base, x) ? coeff_1.coeff(base, x) : [];
    const twice = k.length === 2 ? bignum_1.nativeInt(multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), k[0]), k[1])) : NaN;
    if (isNaN(twice) || !defs_1.isrational(s) || assume_1.isPositive(s) !== true || (!is_1.isposint(s) && assume_1.isPositive(k[1]) !== true)) {
        return null;
    }
    const half = twice % 2 !== 0;
    const m = Math.floor(twice / 2); // j = x+m, or x+m+1/2
    const value = powerSum(s, { half, alternating });
    if (!value) {
        return null;
    }
    const c = (defs_1.ismultiply(u) ? u.tail() : [u])
        .filter((p) => !find_1.Find(p, x))
        .reduce(multiply_1.multiply, power_1.power(k[1], multiply_1.negate(s)));
    const sum = defs_1.noexpand(multiply_1.multiply, alternating && m % 2 !== 0 ? multiply_1.negate(c) : c, value);
    return fromFirst(sum, half ? -m : 1 - m, from, (i) => {
        const term = eval_1.Eval(subst_1.subst(u, x, bignum_1.integer(i)));
        return alternating && i % 2 !== 0 ? multiply_1.negate(term) : term;
    });
}
exports.shiftedPower = shiftedPower;
