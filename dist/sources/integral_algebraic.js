"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.binomialParts = exports.binomialDenominator = exports.hasEasyFactors = exports.quadraticPower = exports.hyperbolicPower = exports.eulerSubstitution = exports.overRootOfQuadratic = exports.twoLinearRoots = exports.rationalizedRoots = exports.rootOfQuotient = exports.rootsAsAbs = exports.rootOfOnePlusCos = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const abs_1 = require("./abs");
const add_1 = require("./add");
const expand_1 = require("./expand");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const cos_1 = require("./cos");
const denominator_1 = require("./denominator");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const factor_1 = require("./factor");
const float_1 = require("./float");
const integral_heuristic_1 = require("./integral_heuristic");
const is_1 = require("./is");
const lcm_1 = require("./lcm");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const power_1 = require("./power");
const quotient_1 = require("./quotient");
const simplify_1 = require("./simplify");
const sin_1 = require("./sin");
const subst_1 = require("./subst");
// Integrals with roots of other things than one linear term, powers of
// 1/cosh and 1/sinh, and the denominators a*X^n+b. Called by
// heuristicIntegral, undefined when a method does not apply.
// p/q in lowest terms
const fraction = (p, q) => multiply_1.divide(bignum_1.integer(p), bignum_1.integer(q));
const half = () => fraction(1, 2);
const isRoot = (p, X) => defs_1.ispower(p) && defs_1.isrational(defs_1.caddr(p)) && !is_1.isinteger(defs_1.caddr(p)) && find_1.Find(defs_1.cadr(p), X);
const isSquareRoot = (p, X) => isRoot(p, X) && is_1.equalq(denominator_1.denominator(defs_1.caddr(p)), 2, 1);
// the different bases of the roots with X in p
function rootBases(p, X, found = []) {
    if (defs_1.iscons(p)) {
        if (isRoot(p, X) && !found.some((g) => misc_1.equal(g, defs_1.cadr(p)))) {
            found.push(defs_1.cadr(p));
        }
        p.tail().forEach((q) => rootBases(q, X, found));
    }
    return found;
}
// every power g^r in p becomes f(r)
function replacePowers(p, g, f) {
    return defs_1.ispower(p) && misc_1.equal(defs_1.cadr(p), g)
        ? f(defs_1.caddr(p))
        : defs_1.iscons(p)
            ? list_1.makeList(defs_1.car(p), ...p.tail().map((q) => replacePowers(q, g, f)))
            : p;
}
// w = c+d*cos(q) or c+d*sin(q) with d = c or d = -c, q linear in X
function squareOfHalfAngle(w, X) {
    const t = integral_heuristic_1.findWhere(w, (p) => (integral_heuristic_1.isFn(p, defs_1.SIN) || integral_heuristic_1.isFn(p, defs_1.COS)) && find_1.Find(defs_1.cadr(p), X));
    const a = t && integral_heuristic_1.slope(defs_1.cadr(t), X);
    if (!a) {
        return undefined;
    }
    const u = symbol_1.usr_symbol('integral_u');
    const W = subst_1.subst(w, t, u);
    const d = derivative_1.derivative(W, u);
    const c = eval_1.Eval(add_1.subtract(W, multiply_1.multiply(d, u)));
    const same = misc_1.equal(c, d);
    if ([c, d].some((p) => find_1.Find(p, X) || find_1.Find(p, u)) || !(same || misc_1.equal(c, multiply_1.negate(d)))) {
        return undefined;
    }
    // sin(q) = cos(q-pi/2)
    const isCos = integral_heuristic_1.isFn(t, defs_1.COS);
    const h = multiply_1.divide(isCos ? defs_1.cadr(t) : add_1.subtract(defs_1.cadr(t), multiply_1.divide(symbol_1.symbol(defs_1.PI), bignum_1.integer(2))), bignum_1.integer(2));
    return { t, a, c, d, same, isCos, h };
}
const MAX_HALVES = 20;
// P(cos(q))*w^r with w = c+-c*cos(q), r half an odd number, P a polynomial,
// or the same with sin(q). With S = sin(q) (-cos(q) for sin), d = +-c,
//   r*I(r) = d*S*w^(r-1) + c*(2r-1)*I(r-1)
// and I(-1/2) = 2*cos(q/2)*arctanh(sin(q/2))/w^(1/2) from w = 2c*cos(q/2)^2.
function rootOfOnePlusCos(F, X) {
    const fs = integral_heuristic_1.factorsOf(F);
    const root = fs.find((f) => isSquareRoot(f, X));
    const s = root && squareOfHalfAngle(defs_1.cadr(root), X);
    if (!s) {
        return undefined;
    }
    const { t, a, c, d, same, isCos, h } = s;
    const w = defs_1.cadr(root);
    const v = symbol_1.usr_symbol('integral_w');
    // cos(q) = (w-c)/d
    const P = defs_1.doexpand(eval_1.Eval, subst_1.subst(integral_heuristic_1.product(fs.filter((f) => f !== root)), t, multiply_1.divide(add_1.subtract(v, c), d)));
    if (find_1.Find(P, X) || (find_1.Find(P, v) && !is_1.ispolyexpandedform(P, v))) {
        return undefined;
    }
    const S = isCos ? sin_1.sine(defs_1.cadr(t)) : multiply_1.negate(cos_1.cosine(defs_1.cadr(t)));
    const I = (k) => {
        // k = 2r
        const r = fraction(k, 2);
        if (k === -1) {
            const [x, y] = same ? [cos_1.cosine(h), sin_1.sine(h)] : [multiply_1.negate(sin_1.sine(h)), cos_1.cosine(h)];
            return multiply_1.divide(multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), x), list_1.makeList(symbol_1.symbol(defs_1.ARCTANH), y)), power_1.power(w, half()));
        }
        const term = (e) => multiply_1.multiply(multiply_1.multiply(d, S), power_1.power(w, e));
        if (k > 0) {
            const front = term(add_1.subtract(r, defs_1.Constants.one));
            return multiply_1.divide(k === 1 ? front : add_1.add(front, multiply_1.multiply(multiply_1.multiply(c, bignum_1.integer(k - 1)), I(k - 2))), r);
        }
        return multiply_1.divide(add_1.subtract(multiply_1.multiply(fraction(k + 2, 2), I(k + 2)), term(r)), multiply_1.multiply(c, bignum_1.integer(k + 1)));
    };
    const k0 = bignum_1.nativeInt(multiply_1.multiply(bignum_1.integer(2), defs_1.caddr(root)));
    const ps = find_1.Find(P, v) ? coeff_1.coeff(P, v) : [P];
    if (Math.abs(k0) + 2 * ps.length > MAX_HALVES) {
        return undefined;
    }
    const sum = ps.reduce((acc, p, i) => add_1.add(acc, multiply_1.multiply(p, I(k0 + 2 * i))), defs_1.Constants.zero);
    return multiply_1.divide(sum, a);
}
exports.rootOfOnePlusCos = rootOfOnePlusCos;
// (c+-c*cos(q))^r with c > 0 and r half an odd number as
// (2c)^r*abs(cos(q/2))^(2r), for defint, which splits at the zeros
function rootsAsAbs(p, X) {
    if (!defs_1.iscons(p) || !find_1.Find(p, X)) {
        return p;
    }
    const s = isSquareRoot(p, X) ? squareOfHalfAngle(defs_1.cadr(p), X) : undefined;
    if (s && assume_1.isPositive(s.c) === true) {
        const f = list_1.makeList(symbol_1.symbol(defs_1.ABS), list_1.makeList(symbol_1.symbol(s.same ? defs_1.COS : defs_1.SIN), s.h));
        return multiply_1.multiply(power_1.power(multiply_1.multiply(bignum_1.integer(2), s.c), defs_1.caddr(p)), power_1.power(f, multiply_1.multiply(bignum_1.integer(2), defs_1.caddr(p))));
    }
    const args = p.tail().map((q) => rootsAsAbs(q, X));
    return args.every((q, i) => q === p.tail()[i]) ? p : eval_1.Eval(list_1.makeList(defs_1.car(p), ...args));
}
exports.rootsAsAbs = rootsAsAbs;
// Rational in X and roots of one g = (a*X+b)/(c*X+d): u = g^(1/n),
// X = (b-d*u^n)/(c*u^n-a)
function rootOfQuotient(F, X, depth) {
    const bases = rootBases(F, X);
    if (bases.length !== 1) {
        return undefined;
    }
    const g = bases[0];
    const G = integral_heuristic_1.together(g);
    const [N, D] = [numerator_1.numerator(G), denominator_1.denominator(G)];
    const isLinear = (p) => !find_1.Find(p, X) || (is_1.ispolyexpandedform(p, X) && coeff_1.coeff(p, X).length === 2);
    if (!find_1.Find(D, X) || !isLinear(N) || !isLinear(D)) {
        return undefined;
    }
    let n = defs_1.Constants.one;
    replacePowers(F, g, (r) => ((n = lcm_1.lcm(n, denominator_1.denominator(r))), r));
    const at0 = (p) => eval_1.Eval(subst_1.subst(p, X, defs_1.Constants.zero));
    const [a, b, c, d] = [derivative_1.derivative(N, X), at0(N), derivative_1.derivative(D, X), at0(D)];
    const u = symbol_1.usr_symbol('integral_u' + depth);
    const un = power_1.power(u, n);
    const x = multiply_1.divide(add_1.subtract(b, multiply_1.multiply(d, un)), add_1.subtract(multiply_1.multiply(c, un), a));
    const inU = eval_1.Eval(subst_1.subst(replacePowers(F, g, (r) => power_1.power(u, multiply_1.multiply(n, r))), X, x));
    const H = simplify_1.simplify(integral_heuristic_1.together(multiply_1.multiply(inU, simplify_1.simplify(derivative_1.derivative(x, u)))));
    if (find_1.Find(H, X) || !integral_heuristic_1.isRationalIn(H, u)) {
        return undefined;
    }
    const I = integral_heuristic_1.tryIntegral(H, u, depth);
    if (!I) {
        return undefined;
    }
    // u^(k*n+m) is g^k*u^m: the rational parts cancel
    const back = power_1.power(g, multiply_1.divide(defs_1.Constants.one, n));
    return integral_heuristic_1.finished(replaceIn(integral_heuristic_1.realTerms(I, u), u, back, N, D, bignum_1.nativeInt(n)));
}
exports.rootOfQuotient = rootOfQuotient;
// I at u = back with back^n = N/D. The rational factors of a term go over one
// denominator, where u^n is replaced by N/D: 1/(1+u^2) is (1+x)/2 for
// u^2 = (1-x)/(1+x)
function replaceIn(I, u, back, N, D, n) {
    // p as D^q*p and q
    const reduced = (p) => {
        const k = find_1.Find(p, u) && is_1.ispolyexpandedform(p, u) ? coeff_1.coeff(p, u) : [p];
        const q = Math.floor((k.length - 1) / n);
        const terms = k.map((c, i) => {
            const j = Math.floor(i / n);
            const g = multiply_1.multiply(power_1.power(N, bignum_1.integer(j)), power_1.power(D, bignum_1.integer(q - j)));
            return multiply_1.multiply(c, multiply_1.multiply(g, power_1.power(u, bignum_1.integer(i % n))));
        });
        return [defs_1.doexpand(eval_1.Eval, terms.reduce(add_1.add, defs_1.Constants.zero)), q];
    };
    // the rational terms together, u stays in no denominator then
    const isFunction = (f) => find_1.Find(f, u) && defs_1.iscons(f) && !defs_1.ispower(f) && !defs_1.isadd(f);
    const groups = new Map();
    for (const t of defs_1.isadd(I) ? I.tail() : [I]) {
        const fs = integral_heuristic_1.factorsOf(t);
        const functions = integral_heuristic_1.product(fs.filter(isFunction));
        const R = integral_heuristic_1.product(fs.filter((f) => !isFunction(f)));
        const known = groups.get(`${functions}`);
        groups.set(`${functions}`, [functions, known ? add_1.add(known[1], R) : R]);
    }
    return [...groups.values()].reduce((acc, [functions, sum]) => {
        const R = integral_heuristic_1.together(sum);
        const [p, q] = [numerator_1.numerator(R), denominator_1.denominator(R)].map((r) => reduced(defs_1.doexpand(eval_1.Eval, r)));
        const ratio = simplify_1.simplify(multiply_1.divide(multiply_1.multiply(p[0], power_1.power(D, bignum_1.integer(q[1] - p[1]))), q[0]));
        return add_1.add(acc, eval_1.Eval(subst_1.subst(multiply_1.multiply(ratio, functions), u, back)));
    }, defs_1.Constants.zero);
}
// A sum with square roots in the denominator times its conjugate:
// 1/(sqrt(X+1)+sqrt(X)) = sqrt(X+1)-sqrt(X)
function rationalizedRoots(F, X, depth) {
    let [N, D] = [numerator_1.numerator(F), denominator_1.denominator(F)];
    const v = symbol_1.usr_symbol('integral_w');
    let changed = false;
    for (let i = 0; i < 3; i++) {
        const root = integral_heuristic_1.findWhere(D, (p) => isSquareRoot(p, X));
        if (!root) {
            break;
        }
        const g = defs_1.cadr(root);
        // D = P+Q*v, v = g^(1/2)
        const inV = defs_1.doexpand(eval_1.Eval, replacePowers(D, g, (r) => {
            const k = add_1.subtract(r, half());
            return is_1.isinteger(k) ? multiply_1.multiply(power_1.power(g, k), v) : power_1.power(g, r);
        }));
        if (!is_1.ispolyexpandedform(inV, v)) {
            return undefined;
        }
        const k = coeff_1.coeff(inV, v);
        const even = k.reduce((acc, c, j) => (j % 2 ? acc : add_1.add(acc, multiply_1.multiply(c, power_1.power(g, bignum_1.integer(j / 2))))), defs_1.Constants.zero);
        const odd = k.reduce((acc, c, j) => (j % 2 ? add_1.add(acc, multiply_1.multiply(c, power_1.power(g, bignum_1.integer((j - 1) / 2)))) : acc), defs_1.Constants.zero);
        if (is_1.isZeroAtomOrTensor(eval_1.Eval(even))) {
            return undefined;
        }
        N = multiply_1.multiply(N, add_1.subtract(even, multiply_1.multiply(odd, power_1.power(g, half()))));
        D = defs_1.doexpand(eval_1.Eval, add_1.subtract(power_1.power(even, bignum_1.integer(2)), multiply_1.multiply(power_1.power(odd, bignum_1.integer(2)), g)));
        if (is_1.isZeroAtomOrTensor(D)) {
            return undefined;
        }
        changed = true;
    }
    if (!changed || integral_heuristic_1.findWhere(D, (p) => isRoot(p, X))) {
        return undefined;
    }
    const I = integral_heuristic_1.tryIntegral(defs_1.doexpand(eval_1.Eval, multiply_1.divide(N, D)), X, depth);
    return I && integral_heuristic_1.realTerms(I, X);
}
exports.rationalizedRoots = rationalizedRoots;
// Square roots of two linear terms: u is one of them, the other one becomes
// the root of a quadratic in u
function twoLinearRoots(F, X, depth) {
    const bases = rootBases(F, X);
    if (bases.length !== 2 ||
        !bases.every((g) => integral_heuristic_1.slope(g, X)) ||
        integral_heuristic_1.findWhere(F, (p) => isRoot(p, X) && !isSquareRoot(p, X))) {
        return undefined;
    }
    const u = symbol_1.usr_symbol('integral_u' + depth);
    for (const g of bases) {
        const a = integral_heuristic_1.slope(g, X);
        const x = multiply_1.divide(add_1.subtract(power_1.power(u, bignum_1.integer(2)), eval_1.Eval(subst_1.subst(g, X, defs_1.Constants.zero))), a);
        const inU = eval_1.Eval(subst_1.subst(replacePowers(F, g, (r) => power_1.power(u, multiply_1.multiply(bignum_1.integer(2), r))), X, x));
        const I = integral_heuristic_1.tryIntegral(eval_1.Eval(multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), multiply_1.multiply(inU, u)), a)), u, depth);
        if (I) {
            return eval_1.Eval(subst_1.subst(integral_heuristic_1.realTerms(I, u), u, power_1.power(g, half())));
        }
    }
    return undefined;
}
exports.twoLinearRoots = twoLinearRoots;
// S(X)/sqrt(Q), S rational, Q = a*X^2+b*X+c, through the partial fractions of
// S. With q = Q(p), q' = Q'(p), v = X-p the integral of 1/(v*sqrt(Q)) is
//   q > 0: -log(abs((2*q+q'*v+2*sqrt(q)*sqrt(Q))/v))/sqrt(q)
//   q < 0: arctan((2*q+q'*v)/(2*sqrt(-q)*sqrt(Q)))/sqrt(-q)
//   q = 0: -2*sqrt(Q)/(q'*v)
// and 1/(v^k*sqrt(Q)) its derivative of order k-1 with respect to p over
// (k-1)!, for q != 0.
function overRootOfQuadratic(F, X, depth) {
    const fs = integral_heuristic_1.factorsOf(F);
    const roots = fs.filter((f) => isSquareRoot(f, X));
    if (roots.length !== 1 || rootBases(F, X).length !== 1) {
        return undefined;
    }
    const Q = defs_1.cadr(roots[0]);
    if (!is_1.ispolyexpandedform(Q, X) || coeff_1.coeff(Q, X).length !== 3) {
        return undefined;
    }
    const root = power_1.power(Q, half());
    const simplePole = (p, k) => {
        const at = (g, x) => eval_1.Eval(subst_1.subst(g, X, x));
        const q = simplify_1.simplify(at(Q, p));
        const dQ = derivative_1.derivative(Q, X);
        if (is_1.isZeroAtomOrTensor(q)) {
            return k === 1
                ? multiply_1.divide(multiply_1.multiply(bignum_1.integer(-2), root), multiply_1.multiply(at(dQ, p), add_1.subtract(X, p)))
                : undefined;
        }
        const sign = assume_1.isPositive(q) === true ? 1 : assume_1.isNegative(q) === true ? -1 : 0;
        if (!sign) {
            return undefined;
        }
        const P = k === 1 ? p : symbol_1.usr_symbol('integral_p');
        const qP = at(Q, P);
        const v = add_1.subtract(X, P);
        const s = power_1.power(multiply_1.multiply(bignum_1.integer(sign), k === 1 ? q : qP), half());
        const top = add_1.add(multiply_1.multiply(bignum_1.integer(2), qP), multiply_1.multiply(at(dQ, P), v));
        const two = multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), s), root);
        let I = sign > 0
            ? multiply_1.divide(add_1.subtract(list_1.makeList(symbol_1.symbol(defs_1.LOG), abs_1.abs(v)), list_1.makeList(symbol_1.symbol(defs_1.LOG), list_1.makeList(symbol_1.symbol(defs_1.ABS), add_1.add(top, two)))), s)
            : multiply_1.divide(list_1.makeList(symbol_1.symbol(defs_1.ARCTAN), multiply_1.divide(top, two)), s);
        if (k === 1) {
            return eval_1.Eval(I);
        }
        // log(abs(w)) and log(w) have the same derivatives
        I = I && sign > 0 ? multiply_1.divide(add_1.subtract(list_1.makeList(symbol_1.symbol(defs_1.LOG), v), list_1.makeList(symbol_1.symbol(defs_1.LOG), add_1.add(top, two))), s) : I;
        for (let i = 1; i < k; i++) {
            I = multiply_1.divide(derivative_1.derivative(I, P), bignum_1.integer(i));
        }
        return integral_heuristic_1.realTerms(eval_1.Eval(subst_1.subst(I, P, p)), X);
    };
    const r = add_1.add(defs_1.caddr(roots[0]), half()); // F = S/sqrt(Q), S = R*Q^r
    const S = simplify_1.simplify(multiply_1.multiply(integral_heuristic_1.product(fs.filter((f) => f !== roots[0])), power_1.power(Q, r)));
    const isPoly = (p) => !find_1.Find(p, X) || is_1.ispolyfactoredorexpandedform(p, X);
    if (!isPoly(numerator_1.numerator(S)) || !isPoly(denominator_1.denominator(S))) {
        return undefined;
    }
    const parts = expand_1.apart(S, X);
    let sum = defs_1.Constants.zero;
    let simple = defs_1.Constants.zero; // polynomials and P/Q^j
    for (const t of defs_1.isadd(parts) ? parts.tail() : [parts]) {
        const poles = integral_heuristic_1.factorsOf(t).filter((f) => defs_1.ispower(f) && is_1.isinteger(defs_1.caddr(f)) && is_1.isnegativenumber(defs_1.caddr(f)) && find_1.Find(defs_1.cadr(f), X));
        const g = poles[0] && defs_1.cadr(poles[0]);
        if (!g || !find_1.Find(multiply_1.divide(Q, g), X)) {
            simple = add_1.add(simple, t);
            continue;
        }
        const k = -bignum_1.nativeInt(defs_1.caddr(poles[0]));
        const N = integral_heuristic_1.product(integral_heuristic_1.factorsOf(t).filter((f) => f !== poles[0]));
        const c = poles.length === 1 && is_1.ispolyexpandedform(g, X) ? coeff_1.coeff(g, X) : [];
        let I;
        if (c.length === 2 && !find_1.Find(N, X)) {
            const J = simplePole(multiply_1.negate(multiply_1.divide(c[0], c[1])), k);
            I = J && multiply_1.multiply(multiply_1.divide(N, power_1.power(c[1], bignum_1.integer(k))), J);
        }
        else if (c.length === 3 && k === 1 && assume_1.isPositive(discriminant(c)) === true) {
            // N/(l*(X-r1)*(X-r2))
            const s = power_1.power(discriminant(c), half());
            const r12 = [s, multiply_1.negate(s)].map((w) => multiply_1.divide(add_1.subtract(w, c[1]), multiply_1.multiply(bignum_1.integer(2), c[2])));
            const Js = r12.map((p) => simplePole(p, 1));
            I =
                Js[0] &&
                    Js[1] &&
                    multiply_1.divide(add_1.subtract(multiply_1.multiply(eval_1.Eval(subst_1.subst(N, X, r12[0])), Js[0]), multiply_1.multiply(eval_1.Eval(subst_1.subst(N, X, r12[1])), Js[1])), s);
        }
        I = I || eulerSubstitution(multiply_1.divide(t, root), X, depth);
        if (!I) {
            return undefined;
        }
        sum = add_1.add(sum, I);
    }
    if (!is_1.isZeroAtomOrTensor(simple)) {
        const G = multiply_1.divide(simple, root);
        const I = misc_1.equal(G, F) ? undefined : integral_heuristic_1.tryIntegral(G, X, depth);
        if (!I) {
            return undefined;
        }
        sum = add_1.add(sum, I);
    }
    return integral_heuristic_1.finished(eval_1.Eval(sum));
}
exports.overRootOfQuadratic = overRootOfQuadratic;
// b^2-4*a*c of the coefficients [c, b, a]
function discriminant([c, b, a]) {
    return add_1.subtract(power_1.power(b, bignum_1.integer(2)), multiply_1.multiply(bignum_1.integer(4), multiply_1.multiply(a, c)));
}
// Rational in X and R = sqrt(a*X^2+b*X+c), Euler's substitutions:
//   a > 0: t = R+sqrt(a)*X, X = (t^2-c)/(2*sqrt(a)*t+b), R = t-sqrt(a)*X
//   c > 0: t = (R-sqrt(c))/X, X = (b-2*sqrt(c)*t)/(t^2-a), R = X*t+sqrt(c)
function eulerSubstitution(F, X, depth) {
    const bases = rootBases(F, X);
    const Q = bases[0];
    if (bases.length !== 1 ||
        !is_1.ispolyexpandedform(Q, X) ||
        integral_heuristic_1.findWhere(F, (p) => isRoot(p, X) && !isSquareRoot(p, X))) {
        return undefined;
    }
    const k = coeff_1.coeff(Q, X);
    if (k.length !== 3 || !k.every(defs_1.isrational)) {
        return undefined;
    }
    const [c, b, a] = k;
    const t = symbol_1.usr_symbol('integral_t' + depth);
    const two = bignum_1.integer(2);
    if (misc_1.equal(power_1.power(b, two), multiply_1.multiply(bignum_1.integer(4), multiply_1.multiply(a, c)))) {
        return undefined; // the root is an absolute value
    }
    const R0 = power_1.power(Q, half());
    let x, R, back;
    if (assume_1.isPositive(a)) {
        const s = power_1.power(a, half());
        x = multiply_1.divide(add_1.subtract(power_1.power(t, two), c), add_1.add(multiply_1.multiply(two, multiply_1.multiply(s, t)), b));
        R = add_1.subtract(t, multiply_1.multiply(s, x));
        back = add_1.add(R0, multiply_1.multiply(s, X));
    }
    else if (assume_1.isPositive(c)) {
        const s = power_1.power(c, half());
        x = multiply_1.divide(add_1.subtract(b, multiply_1.multiply(two, multiply_1.multiply(s, t))), add_1.subtract(power_1.power(t, two), a));
        R = add_1.add(multiply_1.multiply(x, t), s);
        back = multiply_1.divide(add_1.subtract(R0, s), X);
    }
    else {
        return undefined;
    }
    R = simplify_1.simplify(R);
    const inT = eval_1.Eval(subst_1.subst(replacePowers(F, Q, (r) => power_1.power(R, multiply_1.multiply(two, r))), X, x));
    const H = simplify_1.simplify(integral_heuristic_1.together(multiply_1.multiply(inT, simplify_1.simplify(derivative_1.derivative(x, t)))));
    if (find_1.Find(H, X) || !integral_heuristic_1.isRationalIn(H, t)) {
        return undefined;
    }
    const I = integral_heuristic_1.tryIntegral(H, t, depth);
    return I && eval_1.Eval(subst_1.subst(integral_heuristic_1.realTerms(I, t), t, back));
}
exports.eulerSubstitution = eulerSubstitution;
const MAX_POWER = 40;
// 1/cosh(q)^n, 1/sinh(q)^n and tanh(q)^n, n > 2, q linear in X:
//   (n-1)*I(n) = sinh/cosh^(n-1) + (n-2)*I(n-2)
//   (n-1)*I(n) = -cosh/sinh^(n-1) - (n-2)*I(n-2)
//   tanh: I(n) = I(n-2) - tanh^(n-1)/(n-1)
function hyperbolicPower(F, X, depth) {
    if (!defs_1.ispower(F) || !is_1.isinteger(defs_1.caddr(F))) {
        return undefined;
    }
    const f = defs_1.cadr(F);
    const e = bignum_1.nativeInt(defs_1.caddr(F));
    const n = Math.abs(e);
    const isTanh = integral_heuristic_1.isFn(f, defs_1.TANH);
    const isCosh = integral_heuristic_1.isFn(f, defs_1.COSH);
    const a = (isTanh || isCosh || integral_heuristic_1.isFn(f, defs_1.SINH)) && integral_heuristic_1.slope(defs_1.cadr(f), X);
    if (!a || n < 3 || n > MAX_POWER || (isTanh ? e < 0 : e > 0)) {
        return undefined;
    }
    const rest = integral_heuristic_1.tryIntegral(power_1.power(f, bignum_1.integer(e < 0 ? e + 2 : e - 2)), X, depth);
    if (!rest) {
        return undefined;
    }
    const [n1, sign] = [bignum_1.integer(n - 1), bignum_1.integer(isCosh ? 1 : -1)];
    if (isTanh) {
        return add_1.subtract(rest, multiply_1.divide(power_1.power(f, n1), multiply_1.multiply(n1, a)));
    }
    const other = list_1.makeList(symbol_1.symbol(isCosh ? defs_1.SINH : defs_1.COSH), defs_1.cadr(f));
    const front = multiply_1.divide(multiply_1.multiply(other, power_1.power(f, bignum_1.integer(1 - n))), a);
    return multiply_1.divide(multiply_1.multiply(sign, add_1.add(front, multiply_1.multiply(bignum_1.integer(n - 2), rest))), n1);
}
exports.hyperbolicPower = hyperbolicPower;
// P/Q^n, n = 2, 3, ... or half an odd number, also negative, for
// Q = a*X^2+b*X+c. The digits B*X+C of P in base Q give (B*X+C)/Q^m with
//   integral of Q'/Q^m = -1/((m-1)*Q^(m-1)), and with D = 4*a*c-b^2
//   (m-1)*D*I(m) = Q'/Q^(m-1) + 2*a*(2m-3)*I(m-1)
// upwards to I(1) or I(1/2), or downwards to it for m < 0
function quadraticPower(F, X, depth) {
    // denominator() would expand the power
    const fs = integral_heuristic_1.factorsOf(F);
    const Dx = fs.find((f) => defs_1.ispower(f) &&
        defs_1.isrational(defs_1.caddr(f)) &&
        is_1.isinteger(multiply_1.multiply(defs_1.caddr(f), bignum_1.integer(2))) &&
        is_1.ispolyexpandedform(defs_1.cadr(f), X) &&
        coeff_1.coeff(defs_1.cadr(f), X).length === 3);
    const N = defs_1.doexpand(eval_1.Eval, integral_heuristic_1.product(fs.filter((f) => f !== Dx)));
    if (!Dx || (find_1.Find(N, X) && !is_1.ispolyexpandedform(N, X))) {
        return undefined;
    }
    const Q = defs_1.cadr(Dx);
    const n2 = -bignum_1.nativeInt(multiply_1.multiply(defs_1.caddr(Dx), bignum_1.integer(2))); // 2n
    const isOdd = n2 % 2 !== 0;
    if ((n2 < 3 && !isOdd) || Math.abs(n2) > 2 * MAX_POWER || (n2 === 1 && !find_1.Find(N, X))) {
        return undefined;
    }
    const [c, b, a] = coeff_1.coeff(Q, X);
    const disc = add_1.subtract(multiply_1.multiply(bignum_1.integer(4), multiply_1.multiply(a, c)), power_1.power(b, bignum_1.integer(2)));
    if (assume_1.isPositive(disc) !== true && assume_1.isNegative(disc) !== true) {
        return undefined;
    }
    const dQ = derivative_1.derivative(Q, X);
    const lower = (m2) => power_1.power(Q, fraction(2 - m2, 2)); // 1/Q^(m-1)
    const I = (m2) => {
        if (m2 === 1 || m2 === 2) {
            const I0 = integral_heuristic_1.tryIntegral(lower(m2 + 2), X, depth);
            return I0 && integral_heuristic_1.realTerms(I0, X);
        }
        if (m2 < 0) {
            const next = I(m2 + 2);
            return (next &&
                multiply_1.divide(add_1.subtract(multiply_1.multiply(multiply_1.multiply(disc, fraction(m2, 2)), next), multiply_1.multiply(dQ, lower(m2 + 2))), multiply_1.multiply(a, bignum_1.integer(2 * (m2 - 1)))));
        }
        const rest = m2 === 3 ? defs_1.Constants.zero : I(m2 - 2);
        return (rest &&
            multiply_1.divide(add_1.add(multiply_1.multiply(dQ, lower(m2)), multiply_1.multiply(multiply_1.multiply(a, bignum_1.integer(2 * (m2 - 3))), rest)), multiply_1.multiply(disc, fraction(m2 - 2, 2))));
    };
    let rest = N;
    let sum = defs_1.Constants.zero;
    for (let m2 = n2; !is_1.isZeroAtomOrTensor(rest); m2 -= 2) {
        if (m2 <= 0 && !isOdd) {
            return undefined; // partial fractions come first
        }
        const quotient = quotient_1.divpoly(rest, Q, X);
        const digit = defs_1.doexpand(eval_1.Eval, add_1.subtract(rest, multiply_1.multiply(quotient, Q)));
        rest = quotient;
        // B*X+C = B/(2*a)*Q' + C-B*b/(2*a)
        const B = multiply_1.divide(derivative_1.derivative(digit, X), multiply_1.multiply(bignum_1.integer(2), a));
        const C = add_1.subtract(eval_1.Eval(subst_1.subst(digit, X, defs_1.Constants.zero)), multiply_1.multiply(B, b));
        const first = m2 === 2
            ? list_1.makeList(symbol_1.symbol(defs_1.LOG), assume_1.isPositive(Q) === true ? Q : abs_1.abs(Q))
            : multiply_1.divide(lower(m2), fraction(2 - m2, 2));
        const second = is_1.isZeroAtomOrTensor(C) ? C : I(m2);
        if (second === undefined) {
            return undefined;
        }
        sum = add_1.add(sum, add_1.add(multiply_1.multiply(B, first), multiply_1.multiply(C, second)));
    }
    return integral_heuristic_1.finished(eval_1.Eval(sum));
}
exports.quadraticPower = quadraticPower;
const MAX_DEGREE = 30;
// the smallest n <= MAX_DEGREE with X^n = q modulo the polynomial D, q a
// constant: [n, q], or undefined
function binomialMultiple(d) {
    const deg = d.length - 1;
    if (d.slice(1, -1).every(is_1.isZeroAtomOrTensor)) {
        return [deg, multiply_1.negate(multiply_1.divide(d[0], d[deg]))];
    }
    if (!d.every(defs_1.isrational)) {
        return undefined;
    }
    const m = d.map((c) => multiply_1.divide(c, d[deg]));
    // X^n mod D, coefficients from the lowest
    let r = m.slice(0, -1).map(multiply_1.negate);
    for (let n = deg; n <= MAX_DEGREE; n++) {
        if (r.slice(1).every(is_1.isZeroAtomOrTensor)) {
            return [n, r[0]];
        }
        const top = r[deg - 1];
        r = r.map((_, i) => add_1.subtract(i ? r[i - 1] : defs_1.Constants.zero, multiply_1.multiply(top, m[i])));
    }
    return undefined;
}
// partial fractions are nicer when every factor of D is of degree 3 or less or
// a polynomial in X^2 of degree 4
function hasEasyFactors(D, X) {
    const isEasy = (g) => {
        const c = find_1.Find(g, X) && is_1.ispolyexpandedform(g, X) ? coeff_1.coeff(g, X) : [];
        return c.length < 5 || (c.length === 5 && [c[1], c[3]].every(is_1.isZeroAtomOrTensor));
    };
    return coeff_1.coeff(D, X).every(defs_1.isrational) && integral_heuristic_1.factorsOf(factor_1.factor(D, X)).every(isEasy);
}
exports.hasEasyFactors = hasEasyFactors;
// P/D with deg P < deg D > 3 and D a divisor of X^n-q, n <= MAX_DEGREE: X^8+1,
// x^4+x^3+x^2+x+1. With rho = abs(q)^(1/n) the roots of X^n-q are
// rho*exp(i*w), w = 2j*pi/n for q > 0 and (2j+1)*pi/n for q < 0. With
// s = +-rho^(m+1-n)/n a pair of them contributes to the integral of X^m/(X^n-q)
//   s*cos((m+1)*w)*log(X^2-2*rho*cos(w)*X+rho^2)
//   - 2*s*sin((m+1)*w)*arctan((X-rho*cos(w))/(rho*sin(w)))
// and a real root r = +-rho the term s*(r/rho)^(m+1)*log(abs(X-r)). P is
// multiplied by (X^n-q)/D; the roots of this factor are left out.
function binomialDenominator(F, X) {
    const D = denominator_1.denominator(F);
    if (!find_1.Find(D, X) || !is_1.ispolyexpandedform(D, X)) {
        return undefined;
    }
    const d = coeff_1.coeff(D, X);
    if (d.length < 5) {
        return undefined;
    }
    if (hasEasyFactors(D, X)) {
        return undefined;
    }
    const log = (p) => list_1.makeList(symbol_1.symbol(defs_1.LOG), p);
    const parts = binomialParts(F, X);
    return (parts &&
        integral_heuristic_1.finished(eval_1.Eval(parts.reduce((sum, { C, S, c, e, rho2 }) => {
            if (!e) {
                return add_1.add(sum, multiply_1.multiply(C, log(abs_1.abs(add_1.subtract(X, c)))));
            }
            const quadratic = add_1.add(add_1.subtract(power_1.power(X, bignum_1.integer(2)), multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), c), X)), rho2);
            const atan = list_1.makeList(symbol_1.symbol(defs_1.ARCTAN), multiply_1.divide(add_1.subtract(X, c), e));
            return add_1.add(sum, add_1.subtract(multiply_1.multiply(C, log(quadratic)), multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), S), atan)));
        }, defs_1.Constants.zero))));
}
exports.binomialDenominator = binomialDenominator;
// P/D as the sum of C/(X-c) for the real roots c of D and of
// 2*(C*(X-c)-S*e)/((X-c)^2+e^2) for the pairs c+-i*e, see above
function binomialParts(F, X) {
    const [N, D] = [numerator_1.numerator(F), denominator_1.denominator(F)];
    if (!find_1.Find(D, X) || !is_1.ispolyexpandedform(D, X) || (find_1.Find(N, X) && !is_1.ispolyexpandedform(N, X))) {
        return undefined;
    }
    const d = coeff_1.coeff(D, X);
    if (d.length < 4 || is_1.isZeroAtomOrTensor(d[0])) {
        return undefined;
    }
    const [n, q] = binomialMultiple(d) || [0, defs_1.Constants.zero];
    const sign = assume_1.isPositive(q) ? 1 : assume_1.isPositive(multiply_1.negate(q)) ? -1 : 0;
    if (!n || n > MAX_DEGREE || !sign) {
        return undefined;
    }
    const cofactor = n === d.length - 1
        ? multiply_1.divide(defs_1.Constants.one, d[n])
        : quotient_1.divpoly(add_1.subtract(power_1.power(X, bignum_1.integer(n)), q), D, X);
    // only the values of P at the roots of D count: the shorter one of P and
    // P modulo D
    const coefficients = (p) => (find_1.Find(p, X) ? coeff_1.coeff(p, X) : [p]);
    const size = (p) => p.filter((c) => !is_1.isZeroAtomOrTensor(c)).length;
    let ps = coefficients(defs_1.doexpand(eval_1.Eval, multiply_1.multiply(N, cofactor)));
    if (ps.length >= d.length) {
        const P = defs_1.doexpand(eval_1.Eval, multiply_1.multiply(N, cofactor));
        const r = coefficients(defs_1.doexpand(eval_1.Eval, add_1.subtract(P, multiply_1.multiply(quotient_1.divpoly(P, D, X), D))));
        ps = size(r) < size(ps) ? r : ps;
    }
    if (ps.length > n) {
        return undefined;
    }
    const rho = power_1.power(abs_1.abs(q), fraction(1, n));
    // cos(k*pi/n) and sin(k*pi/n) through an angle up to pi/2
    const cos = (k) => {
        k = k % (2 * n);
        k = k > n ? 2 * n - k : k;
        return 2 * k > n ? multiply_1.negate(cos(n - k)) : cos_1.cosine(multiply_1.multiply(fraction(k, n), symbol_1.symbol(defs_1.PI)));
    };
    const sin = (k) => {
        k = k % (2 * n);
        return k > n
            ? multiply_1.negate(sin(k - n))
            : 2 * k > n
                ? sin(n - k)
                : sin_1.sine(multiply_1.multiply(fraction(k, n), symbol_1.symbol(defs_1.PI)));
    };
    // is rho*exp(i*k*pi/n) a root of the cofactor?
    const isExtra = (k) => {
        if (n === d.length - 1) {
            return false;
        }
        const radius = toNumber(rho);
        let [re, im, scale] = [0, 0, 0];
        d.forEach((c, i) => {
            const v = toNumber(c) * Math.pow(radius, i);
            re += v * Math.cos((i * k * Math.PI) / n);
            im += v * Math.sin((i * k * Math.PI) / n);
            scale += Math.abs(v);
        });
        return Math.hypot(re, im) > 1e-9 * scale;
    };
    const parts = [];
    for (let k = sign > 0 ? 0 : 1; k <= n; k += 2) {
        if (isExtra(k)) {
            continue;
        }
        const [C, S] = [cos, sin].map((f) => ps.reduce((acc, p, m) => is_1.isZeroAtomOrTensor(p)
            ? acc
            : add_1.add(acc, multiply_1.multiply(multiply_1.multiply(p, power_1.power(rho, bignum_1.integer(m + 1 - n))), f(k * (m + 1)))), defs_1.Constants.zero));
        parts.push({
            C: multiply_1.divide(C, bignum_1.integer(sign * n)),
            S: multiply_1.divide(S, bignum_1.integer(sign * n)),
            c: multiply_1.multiply(rho, cos(k)),
            rho2: power_1.power(rho, bignum_1.integer(2)),
            e: k === 0 || k === n ? undefined : multiply_1.multiply(rho, sin(k))
        });
    }
    return parts;
}
exports.binomialParts = binomialParts;
function toNumber(p) {
    const v = float_1.zzfloat(p);
    return defs_1.isdouble(v) ? v.d : NaN;
}
