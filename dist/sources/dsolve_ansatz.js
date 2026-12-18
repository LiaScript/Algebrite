"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inverseOverCubic = exports.initialValueSolution = exports.cubicBasis = exports.irreducibleCubic = exports.undeterminedCoefficients = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const factor_1 = require("./factor");
const imag_1 = require("./imag");
const integral_heuristic_1 = require("./integral_heuristic");
const is_1 = require("./is");
const laplace_1 = require("./laplace");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const quotient_1 = require("./quotient");
const real_1 = require("./real");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
const sum_trig_1 = require("./sum_trig");
// A solution of P(d/dx) y = g for g a sum of p(x)*exp(a*x)*cos(b*x+c) and
// the like with a polynomial p, or null. The zeros of P are not needed.
//
// With lambda = a+i*b the shift rule P(D)(exp(lambda*x)*q) =
// exp(lambda*x)*P(lambda+D)q leaves P(lambda+D)q = p. For a k-fold zero
// lambda of P this is D^k*R(D)q = p with R(0) != 0: p goes through the power
// series of 1/R, which ends at the degree of p, and is integrated k times.
function undeterminedCoefficients(P, r, g, x) {
    g = sum_trig_1.linearTrig(defs_1.doexpand(eval_1.Eval, hyperbolicAsExp(g)), x);
    let sum = defs_1.Constants.zero;
    for (const term of defs_1.isadd(g) ? g.tail() : [g]) {
        const y = forTerm(P, r, term, x);
        if (y === null) {
            return null;
        }
        sum = add_1.add(sum, y);
    }
    return sum;
}
exports.undeterminedCoefficients = undeterminedCoefficients;
function hyperbolicAsExp(p) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    const args = p.tail().map(hyperbolicAsExp);
    if (integral_heuristic_1.isFn(p, defs_1.SINH) || integral_heuristic_1.isFn(p, defs_1.COSH)) {
        const [plus, minus] = [misc_1.exponential(args[0]), misc_1.exponential(multiply_1.negate(args[0]))];
        return multiply_1.divide(integral_heuristic_1.isFn(p, defs_1.SINH) ? add_1.subtract(plus, minus) : add_1.add(plus, minus), bignum_1.integer(2));
    }
    return eval_1.Eval(list_1.makeList(defs_1.car(p), ...args));
}
function forTerm(P, r, term, x) {
    let p = defs_1.Constants.one;
    let [a, b] = [defs_1.Constants.zero, defs_1.Constants.zero];
    let angle = defs_1.Constants.zero;
    let isSine = false;
    for (const f of integral_heuristic_1.factorsOf(term)) {
        if (!find_1.Find(f, x) || is_1.ispolyexpandedform(f, x)) {
            p = multiply_1.multiply(p, f);
            continue;
        }
        const isExp = defs_1.ispower(f) && defs_1.cadr(f) === symbol_1.symbol(defs_1.E);
        const u = isExp ? defs_1.caddr(f) : integral_heuristic_1.isFn(f, defs_1.SIN) || integral_heuristic_1.isFn(f, defs_1.COS) ? defs_1.cadr(f) : null;
        const lin = u && laplace_1.linear(u, x);
        if (!lin || (!isExp && find_1.Find(angle, x))) {
            return null;
        }
        if (isExp) {
            a = add_1.add(a, lin[0]);
            p = multiply_1.multiply(p, misc_1.exponential(lin[1]));
        }
        else {
            [b, angle, isSine] = [lin[0], u, integral_heuristic_1.isFn(f, defs_1.SIN)];
        }
    }
    const ps = coeff_1.coeff(defs_1.doexpand(eval_1.Eval, p), x);
    const lambda = add_1.add(a, multiply_1.multiply(defs_1.Constants.imaginaryunit, b));
    const R = []; // P(lambda+D) = D^k*(R[0]+R[1]*D+...)
    let k = 0;
    let factorial = defs_1.Constants.one;
    for (let d = P, j = 0; !is_1.isZeroAtomOrTensor(d); d = derivative_1.derivative(d, r), j++) {
        factorial = multiply_1.multiply(factorial, bignum_1.integer(Math.max(j, 1)));
        const c = simplify_1.simplify(multiply_1.divide(eval_1.Eval(subst_1.subst(d, r, lambda)), factorial));
        if (R.length === 0 && is_1.isZeroAtomOrTensor(c)) {
            k++;
        }
        else {
            R.push(c);
        }
    }
    // R(D)q = p from the highest coefficient down: D^j x^i = i!/(i-j)!*x^(i-j)
    const q = [];
    for (let i = ps.length - 1; i >= 0; i--) {
        let c = ps[i];
        for (let j = 1, falling = 1; j < R.length && i + j < ps.length; j++) {
            falling *= i + j;
            c = add_1.subtract(c, multiply_1.multiply(bignum_1.integer(falling), multiply_1.multiply(R[j], q[i + j])));
        }
        q[i] = multiply_1.divide(c, R[0]);
    }
    // k integrations: x^i becomes i!/(i+k)!*x^(i+k)
    const poly = (part) => q.reduce((sum, c, i) => {
        let falling = 1;
        for (let j = 1; j <= k; j++) {
            falling *= i + j;
        }
        return add_1.add(sum, multiply_1.multiply(multiply_1.multiply(bignum_1.rational(1, falling), part(c)), power_1.power(x, bignum_1.integer(i + k))));
    }, defs_1.Constants.zero);
    const e = misc_1.exponential(multiply_1.multiply(a, x));
    if (!find_1.Find(angle, x)) {
        return multiply_1.multiply(e, poly((c) => simplify_1.simplify(c)));
    }
    // the real or imaginary part of (Re+i*Im)*(cos+i*sin)
    const [Re, Im] = [poly((c) => simplify_1.simplify(real_1.real(c))), poly((c) => simplify_1.simplify(imag_1.imag(c)))];
    const [cosine, sine] = [defs_1.COS, defs_1.SIN].map((fn) => eval_1.Eval(list_1.makeList(symbol_1.symbol(fn), angle)));
    return multiply_1.multiply(e, isSine
        ? add_1.add(multiply_1.multiply(Re, sine), multiply_1.multiply(Im, cosine))
        : add_1.subtract(multiply_1.multiply(Re, cosine), multiply_1.multiply(Im, sine)));
}
// P = rest(r)*m(r) with one irreducible cubic m over the rationals
function irreducibleCubic(P, r) {
    P = defs_1.doexpand(eval_1.Eval, P);
    const p = coeff_1.coeff(P, r);
    if (p.length < 4 || !p.every(defs_1.isrational)) {
        return null;
    }
    const hard = integral_heuristic_1.factorsOf(factor_1.factor(P, r)).filter((f) => find_1.Find(f, r) && coeff_1.coeff(defs_1.ispower(f) ? defs_1.cadr(f) : f, r).length > 3);
    const q = hard.length === 1 && !defs_1.ispower(hard[0]) ? coeff_1.coeff(hard[0], r) : [];
    if (q.length !== 4) {
        return null;
    }
    const m = q.map((c) => multiply_1.divide(c, q[3]));
    const roots = integral_heuristic_1.realCubicRoots(m);
    return roots ? { m, rest: quotient_1.divpoly(P, integral_heuristic_1.evalAt(m, r), r), roots } : null;
}
exports.irreducibleCubic = irreducibleCubic;
// exp(r*x) and the two real solutions of the complex pair, when r is the
// only real zero of m. The radical goes in unexpanded.
function cubicBasis({ m, roots }, x) {
    const r = symbol_1.usr_symbol('cubic_root');
    const [decay, frequency] = complexPair(m, r);
    const e = misc_1.exponential(multiply_1.multiply(decay, x));
    const wx = multiply_1.multiply(frequency, x);
    return [
        misc_1.exponential(multiply_1.multiply(r, x)),
        multiply_1.multiply(e, list_1.makeList(symbol_1.symbol(defs_1.COS), wx)),
        multiply_1.multiply(e, list_1.makeList(symbol_1.symbol(defs_1.SIN), wx))
    ].map((f) => defs_1.noexpand(eval_1.Eval, subst_1.subst(f, r, roots[0])));
}
exports.cubicBasis = cubicBasis;
// the other zeros a+-i*b of m beside r
function complexPair(m, r) {
    const { s1, disc4 } = integral_heuristic_1.overCubic([defs_1.Constants.zero, defs_1.Constants.zero, defs_1.Constants.one], m);
    return [
        multiply_1.divide(integral_heuristic_1.evalAt(s1, r), bignum_1.integer(-2)),
        multiply_1.divide(power_1.power(integral_heuristic_1.evalAt(disc4, r), bignum_1.rational(1, 2)), bignum_1.integer(2))
    ];
}
// The solution of P(d/dx) y = 0 with y^(j)(x0) = w[j], j < deg P. Its laplace
// transform is N/P with N = sum a_k*(r^(k-1)*w_0+...+w_(k-1)), so partial
// fractions give the constants; linear equations for them need minutes with
// the radicals, and give numbers with 28 digits for two square roots.
function initialValueSolution(P, r, w, x0, x) {
    const a = coeff_1.coeff(defs_1.doexpand(eval_1.Eval, P), r);
    const N = w.map((_, i) => w.slice(0, w.length - i).reduce((sum, wj, j) => add_1.add(sum, multiply_1.multiply(a[i + j + 1], wj)), defs_1.Constants.zero));
    return inverseOverCubic(N, P, r, x0, x);
}
exports.initialValueSolution = initialValueSolution;
// the inverse laplace transform of N/P at x - x0, N as coefficients
function inverseOverCubic(N, P, r, x0, x) {
    const cubic = irreducibleCubic(P, r);
    const X = add_1.subtract(x, x0);
    const inverse = (Q, D) => {
        const y = is_1.isZeroAtomOrTensor(Q) ? Q : laplace_1.invlaplace(multiply_1.divide(Q, D), r, x);
        return find_1.Find(y, symbol_1.symbol(defs_1.INVLAPLACE)) ? null : eval_1.Eval(subst_1.subst(y, x, X));
    };
    if (!cubic) {
        return inverse(integral_heuristic_1.evalAt(N, r), P);
    }
    const { m, rest, roots } = cubic;
    // N/P = p/m + Q/rest
    const p = integral_heuristic_1.mulMod(integral_heuristic_1.reduceMod(N, m), integral_heuristic_1.invMod(integral_heuristic_1.reduceMod(coeff_1.coeff(rest, r), m), m), m);
    const Q = quotient_1.divpoly(defs_1.doexpand(eval_1.Eval, add_1.subtract(integral_heuristic_1.evalAt(N, r), multiply_1.multiply(integral_heuristic_1.evalAt(p, r), rest))), integral_heuristic_1.evalAt(m, r), r);
    const easy = inverse(Q, rest);
    if (easy === null) {
        return null;
    }
    const { A, B, h } = integral_heuristic_1.overCubic(p, m);
    const s = symbol_1.usr_symbol('cubic_root');
    const real = multiply_1.multiply(integral_heuristic_1.evalAt(A, s), misc_1.exponential(multiply_1.multiply(s, X)));
    if (roots.length === 3) {
        return roots.reduce((sum, root) => add_1.add(sum, defs_1.noexpand(eval_1.Eval, subst_1.subst(real, s, root))), easy);
    }
    const [decay, frequency] = complexPair(m, s);
    const wx = multiply_1.multiply(frequency, X);
    const pair = multiply_1.multiply(misc_1.exponential(multiply_1.multiply(decay, X)), add_1.add(multiply_1.multiply(integral_heuristic_1.evalAt(B, s), list_1.makeList(symbol_1.symbol(defs_1.COS), wx)), multiply_1.multiply(multiply_1.divide(integral_heuristic_1.evalAt(h, s), frequency), list_1.makeList(symbol_1.symbol(defs_1.SIN), wx))));
    return add_1.add(easy, defs_1.noexpand(eval_1.Eval, subst_1.subst(add_1.add(real, pair), s, roots[0])));
}
exports.inverseOverCubic = inverseOverCubic;
