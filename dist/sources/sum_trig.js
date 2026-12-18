"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trigSeries = exports.trigSum = exports.linearTrig = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const arctan_1 = require("./arctan");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const cos_1 = require("./cos");
const denominator_1 = require("./denominator");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const expand_1 = require("./expand");
const float_1 = require("./float");
const integral_heuristic_1 = require("./integral_heuristic");
const is_1 = require("./is");
const list_1 = require("./list");
const log_1 = require("./log");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const power_1 = require("./power");
const sgn_1 = require("./sgn");
const simplify_1 = require("./simplify");
const sin_1 = require("./sin");
const subst_1 = require("./subst");
const sum_1 = require("./sum");
const sum_symmetric_1 = require("./sum_symmetric");
const zeta_1 = require("./zeta");
// sin(k*x)^2 and other products as a sum of single sines and cosines
function linearTrig(f, x) {
    return (defs_1.isadd(f) ? f.tail() : [f]).reduce((sum, t) => {
        const s = integral_heuristic_1.trigProductToSum(t, x);
        return s
            ? s.terms.reduce((acc, p) => add_1.add(acc, s.others.reduce(multiply_1.multiply, p)), sum)
            : add_1.add(sum, t);
    }, defs_1.Constants.zero);
}
exports.linearTrig = linearTrig;
function trigOf(t, x) {
    const found = integral_heuristic_1.factorsOf(t).filter((p) => (integral_heuristic_1.isFn(p, defs_1.SIN) || integral_heuristic_1.isFn(p, defs_1.COS)) && find_1.Find(p, x));
    if (found.length !== 1) {
        return null;
    }
    const arg = defs_1.cadr(found[0]);
    const alpha = integral_heuristic_1.slope(arg, x);
    if (!alpha) {
        return null;
    }
    const c = multiply_1.divide(t, found[0]);
    const isSine = integral_heuristic_1.isFn(found[0], defs_1.SIN);
    return hasTrig(c, x)
        ? null
        : { c, isSine, trig: isSine ? sin_1.sine : cos_1.cosine, alpha, beta: eval_1.Eval(subst_1.subst(arg, x, defs_1.Constants.zero)) };
}
const hasTrig = (p, x) => integral_heuristic_1.factorsOf(p).some((q) => (integral_heuristic_1.isFn(q, defs_1.SIN) || integral_heuristic_1.isFn(q, defs_1.COS)) && find_1.Find(q, x));
const polynomial = (x) => (p) => !find_1.Find(p, x) || is_1.ispolyexpandedform(p, x);
// sum of p(x)*g(x) for a polynomial p from the sum S(alpha, beta) of g(x):
// d/dalpha of cos(alpha*x+beta-pi/2) is x*cos(alpha*x+beta)
function withPolynomial(p, x, { alpha, beta }, S) {
    const c = coeff_1.coeff(p, x);
    if (c.length <= 1) {
        return multiply_1.multiply(p, S(alpha, beta));
    }
    const y = symbol_1.usr_symbol('$a');
    return c.reduce((sum, cj, j) => {
        if (is_1.isZeroAtomOrTensor(cj)) {
            return sum;
        }
        let g = S(j ? y : alpha, add_1.subtract(beta, multiply_1.multiply(bignum_1.rational(j, 2), symbol_1.symbol(defs_1.PI))));
        for (let i = 0; i < j; i++) {
            g = derivative_1.derivative(g, y);
        }
        return add_1.add(sum, multiply_1.multiply(cj, eval_1.Eval(subst_1.subst(g, y, alpha))));
    }, defs_1.Constants.zero);
}
// sum_{x=a}^{b} p(x)*r^x*cos(alpha*x+beta), or sin
function trigSum(t, x, a, b) {
    const f = trigOf(t, x);
    const split = f && sum_1.splitPower(f.c, x, polynomial(x));
    if (!split) {
        return null;
    }
    const { p, r } = split;
    const n = add_1.add(add_1.subtract(b, a), defs_1.Constants.one);
    const half = bignum_1.rational(1, 2);
    if (!is_1.equaln(r, 1)) {
        const end = add_1.add(b, defs_1.Constants.one);
        const sum = withPolynomial(p, x, f, (al, be) => add_1.subtract(geometric(r, f, al, be, a), geometric(r, f, al, be, end)));
        return simplify_1.simplify(sum);
    }
    // alpha a multiple of 2*pi: the same term n times
    if (is_1.isZeroAtomOrTensor(sin_1.sine(multiply_1.multiply(f.alpha, half)))) {
        return find_1.Find(p, x) ? null : multiply_1.multiply(multiply_1.multiply(p, n), f.trig(add_1.add(multiply_1.multiply(f.alpha, a), f.beta)));
    }
    const sum = withPolynomial(p, x, f, (al, be) => multiply_1.multiply(multiply_1.divide(sin_1.sine(multiply_1.multiply(multiply_1.multiply(al, n), half)), sin_1.sine(multiply_1.multiply(al, half))), f.trig(misc_1.yyexpand(add_1.add(multiply_1.multiply(multiply_1.multiply(al, add_1.add(a, b)), half), be)))));
    return find_1.Find(p, x) ? simplify_1.simplify(sum) : sum;
}
exports.trigSum = trigSum;
// sum_{x>=a} r^x*cos(al*x+be), the real part of z^a/(1-z) for z = r*exp(i*al)
function geometric(r, f, al, be, a) {
    const at = (v) => f.trig(misc_1.yyexpand(add_1.add(multiply_1.multiply(al, v), be)));
    return multiply_1.divide(multiply_1.multiply(power_1.power(r, a), add_1.subtract(at(a), multiply_1.multiply(r, at(add_1.subtract(a, defs_1.Constants.one))))), distance(r, al));
}
// abs(1-r*exp(i*al))^2
const distance = (r, al) => add_1.subtract(add_1.add(defs_1.Constants.one, power_1.power(r, bignum_1.integer(2))), multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), r), cos_1.cosine(al)));
// abs(r), 0 for a symbolic r: the formula holds where the series converges
const size = (r) => {
    const v = float_1.zzfloat(r);
    return assume_1.hasSymbol(r) ? 0 : 'd' in v ? Math.abs(v.d) : NaN;
};
// the series up to infinity
function trigSeries(t, x, a) {
    const f = trigOf(t, x);
    const from = bignum_1.nativeInt(a);
    if (!f || isNaN(from)) {
        return null;
    }
    const split = sum_1.splitPower(f.c, x, polynomial(x));
    if (split) {
        const { p, r } = split;
        return size(r) < 1
            ? simplify_1.simplify(withPolynomial(p, x, f, (al, be) => geometric(r, f, al, be, a)))
            : null;
    }
    const term = (k) => eval_1.Eval(subst_1.subst(t, x, bignum_1.integer(k)));
    return overFactorial(f, x, from, term) || overPower(f, x, from);
}
exports.trigSeries = trigSeries;
// sum_{x>=0} r^x*cos(al*x+be)/x! = exp(r*cos(al))*cos(r*sin(al)+be)
function overFactorial(f, x, from, term) {
    const F = integral_heuristic_1.factorsOf(denominator_1.denominator(f.c)).find((p) => defs_1.isfactorial(p) && defs_1.cadr(p) === x);
    const split = F && sum_1.splitPower(simplify_1.simplify(multiply_1.multiply(f.c, F)), x, (p) => !find_1.Find(p, x));
    if (!split) {
        return null;
    }
    const { p, r } = split;
    const sum = multiply_1.multiply(multiply_1.multiply(p, misc_1.exponential(multiply_1.multiply(r, cos_1.cosine(f.alpha)))), f.trig(add_1.add(multiply_1.multiply(r, sin_1.sine(f.alpha)), f.beta)));
    return sum_symmetric_1.fromFirst(sum, 0, from, term);
}
// partial fractions p/(q*x+m)^s times r^x: with n = q*x+m the angle is
// al/q*n + be-al*m/q, over all n (q = 1) or the odd n (q = 2)
function overPower(f, x, from) {
    const split = sum_1.splitPower(f.c, x, sum_1.isRationalFunction(x));
    if (!split || !(size(split.r) <= 1)) {
        return null;
    }
    let { alpha } = f;
    let { r } = split;
    // (-1)^x*cos(al*x+be) = cos((al+pi)*x+be)
    if (!assume_1.hasSymbol(r) && is_1.equaln(r, -1)) {
        alpha = add_1.add(alpha, symbol_1.symbol(defs_1.PI));
        r = defs_1.Constants.one;
    }
    const P = expand_1.apart(split.p, x);
    let sum = defs_1.Constants.zero;
    for (const part of defs_1.isadd(P) ? P.tail() : [P]) {
        const g = onePower(part, r, Object.assign(Object.assign({}, f), { alpha }), x, from);
        if (!g) {
            return null;
        }
        sum = add_1.add(sum, g);
    }
    return sum;
}
function onePower(part, r, f, x, from) {
    const D = sum_symmetric_1.denominatorFactors(part, x);
    if (D.length !== 1 || find_1.Find(numerator_1.numerator(part), x)) {
        return null;
    }
    const [base, s] = defs_1.ispower(D[0]) ? [defs_1.cadr(D[0]), bignum_1.nativeInt(defs_1.caddr(D[0]))] : [D[0], 1];
    const k = is_1.ispolyexpandedform(base, x) ? coeff_1.coeff(base, x) : [];
    const c = simplify_1.simplify(multiply_1.multiply(part, power_1.power(base, bignum_1.integer(s))));
    // the base as a multiple of q*x+m
    const quotient = k.length === 2 ? multiply_1.divide(k[0], k[1]) : defs_1.Constants.zero;
    const q = bignum_1.nativeInt(quotient) === bignum_1.nativeInt(quotient) ? 1 : 2;
    const m = bignum_1.nativeInt(multiply_1.multiply(quotient, bignum_1.integer(q)));
    if (k.length !== 2 || !(s >= 1) || isNaN(m)) {
        return null;
    }
    const front = multiply_1.divide(c, power_1.power(multiply_1.divide(k[1], bignum_1.integer(q)), bignum_1.integer(s)));
    const theta = multiply_1.divide(f.alpha, bignum_1.integer(q));
    const phase = add_1.subtract(f.beta, multiply_1.multiply(theta, bignum_1.integer(m)));
    const odd = q === 2;
    const isOne = is_1.equaln(r, 1);
    if (!isOne && (s !== 1 || odd)) {
        return null; // shortcut: polylogarithms
    }
    // cos(theta*n+phase) = cos(phase)*cos(theta*n) - sin(phase)*sin(theta*n)
    const [C, S] = [cos_1.cosine(phase), sin_1.sine(phase)];
    const weights = f.isSine ? [S, C] : [C, multiply_1.negate(S)];
    let sum = defs_1.Constants.zero;
    for (const [i, w] of weights.entries()) {
        if (is_1.isZeroAtomOrTensor(w)) {
            continue;
        }
        const value = isOne ? fourierSum(theta, s, i === 1, odd) : logSum(r, theta, i === 1);
        if (!value) {
            return null;
        }
        sum = add_1.add(sum, multiply_1.multiply(w, value));
    }
    // sum over n of r^(n-m)/n^s
    const start = q * from + m;
    const total = sum_symmetric_1.fromFirst(sum, odd ? 0 : 1, odd ? (start - 1) / 2 : start, (j) => {
        const n = odd ? 2 * j + 1 : j;
        return multiply_1.divide(multiply_1.multiply(power_1.power(r, bignum_1.integer(n)), f.trig(add_1.add(multiply_1.multiply(theta, bignum_1.integer(n)), phase))), power_1.power(bignum_1.integer(n), bignum_1.integer(s)));
    });
    return start > 0 && total ? multiply_1.multiply(multiply_1.multiply(front, power_1.power(r, bignum_1.integer(-m))), total) : null;
}
// sum_{n>=1} r^n*cos(n*y)/n and r^n*sin(n*y)/n for abs(r) < 1
function logSum(r, y, isSine) {
    return isSine
        ? arctan_1.arctan(multiply_1.divide(multiply_1.multiply(r, sin_1.sine(y)), add_1.subtract(defs_1.Constants.one, multiply_1.multiply(r, cos_1.cosine(y)))))
        : multiply_1.multiply(bignum_1.rational(-1, 2), log_1.logarithm(distance(r, y)));
}
// sum cos(n*y)/n^s or sin(n*y)/n^s over n = 1, 2, ... or n = 1, 3, ...: on
// 0 <= y <= 2*pi a Bernoulli polynomial,
//   (-1)^(floor(s/2)+1)*(2*pi)^s/(2*s!)*B_s(y/(2*pi)),
// for even s with cos and odd s with sin. With v = arccos(cos(y)), the
// distance from y to the next multiple of 2*pi, the formula holds for every
// y. cos(n*y)/n is a logarithm, the others have no elementary value.
function fourierSum(y, s, isSine, odd) {
    const cos = cos_1.cosine(y);
    if (s === 1 && !isSine) {
        return odd
            ? multiply_1.multiply(bignum_1.rational(1, 4), log_1.logarithm(multiply_1.divide(add_1.add(defs_1.Constants.one, cos), add_1.subtract(defs_1.Constants.one, cos))))
            : multiply_1.multiply(bignum_1.rational(-1, 2), log_1.logarithm(add_1.subtract(bignum_1.integer(2), multiply_1.multiply(bignum_1.integer(2), cos))));
    }
    if ((s % 2 === 1) !== isSine || s > 20) {
        return null;
    }
    const pi = symbol_1.symbol(defs_1.PI);
    const arccos = (p) => integral_heuristic_1.isFn(p, defs_1.SIN)
        ? add_1.subtract(multiply_1.divide(pi, bignum_1.integer(2)), eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.ARCSIN), p)))
        : eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.ARCCOS), p));
    const v = is_1.isnegativeterm(cos) ? add_1.subtract(pi, arccos(multiply_1.negate(cos))) : arccos(cos);
    const twoPi = multiply_1.multiply(bignum_1.integer(2), pi);
    const B = (w) => {
        let binomial = defs_1.Constants.one;
        let sum = defs_1.Constants.zero;
        for (let j = 0; j <= s; j++) {
            // B_j*(2*pi)^j*w^(s-j)
            const part = multiply_1.multiply(multiply_1.multiply(zeta_1.bernoulliNumber(j), power_1.power(twoPi, bignum_1.integer(j))), power_1.power(w, bignum_1.integer(s - j)));
            sum = add_1.add(sum, multiply_1.multiply(binomial, part));
            binomial = multiply_1.divide(multiply_1.multiply(binomial, bignum_1.integer(s - j)), bignum_1.integer(j + 1));
        }
        return sum;
    };
    let front = bignum_1.rational(Math.floor(s / 2) % 2 === 0 ? -1 : 1, 2);
    for (let j = 2; j <= s; j++) {
        front = multiply_1.divide(front, bignum_1.integer(j));
    }
    // the even n are cos(m*2*y)/(2*m)^s, with 2*v in [0, 2*pi]
    const value = odd
        ? add_1.subtract(B(v), multiply_1.divide(B(multiply_1.multiply(bignum_1.integer(2), v)), power_1.power(bignum_1.integer(2), bignum_1.integer(s))))
        : B(v);
    const r = multiply_1.multiply(front, misc_1.yyexpand(value));
    return isSine ? multiply_1.multiply(r, sgn_1.sgn(sin_1.sine(y))) : r;
}
