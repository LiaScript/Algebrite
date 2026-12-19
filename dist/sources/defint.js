"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isRemovable = exports.definite = exports.Eval_defint = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const abs_1 = require("./abs");
const add_1 = require("./add");
const assume_1 = require("./assume");
const at_1 = require("./at");
const derivative_1 = require("./derivative");
const decimals_1 = require("./decimals");
const eval_1 = require("./eval");
const float_1 = require("./float");
const imag_1 = require("./imag");
const integral_1 = require("./integral");
const is_1 = require("./is");
const limit_1 = require("./limit");
const bignum_1 = require("./bignum");
const list_1 = require("./list");
const log_1 = require("./log");
const defint_infinite_1 = require("./defint_infinite");
const integral_algebraic_1 = require("./integral_algebraic");
const integral_heuristic_1 = require("./integral_heuristic");
const fourier_1 = require("./fourier");
const piecewise_1 = require("./piecewise");
const misc_1 = require("./misc");
const mod_1 = require("./mod");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const real_1 = require("./real");
const sgn_1 = require("./sgn");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
/* defint =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
f,x,a,b[,y,c,d...]

General description
-------------------
Returns the definite integral of f with respect to x evaluated from "a" to b.
The argument list can be extended for multiple integrals (or "iterated
integrals"), for example a double integral (which can represent for
example a volume under a surface), or a triple integral, etc. For
example, defint(f,x,a,b,y,c,d).

*/
function Eval_defint(p1) {
    return float_1.evalExactly(evalDefint, p1);
}
exports.Eval_defint = Eval_defint;
function evalDefint(p1) {
    const n = misc_1.length(p1) - 1;
    if (n < 4 || (n - 1) % 3 !== 0) {
        run_1.stop(`defint: expected f,x,a,b[,y,c,d...], got ${n} arguments`);
    }
    const ranges = [];
    for (let p = defs_1.cddr(p1); defs_1.iscons(p); p = defs_1.cdr(defs_1.cddr(p))) {
        ranges.push([defs_1.car(p), defs_1.cadr(p), defs_1.caddr(p)]);
    }
    // A variable is free in the integrand and in the bounds of the integrals
    // inside its own, also after x=2; defint(x^2,x,0,x) is 8/3 then.
    const free = (rs) => at_1.boundToValue(rs.map((r) => r[0]));
    const bounds = ranges.map(([, a, b], i) => symbol_1.withFreeVariables(free(ranges.slice(i + 1)), () => [eval_1.Eval(a), eval_1.Eval(b)]));
    return symbol_1.withFreeVariables(free(ranges), () => decimals_1.withFractions((G) => ranges.reduce((F, [x], i) => definite(F, eval_1.Eval(x), bounds[i][0], bounds[i][1]), G), eval_1.Eval(defs_1.cadr(p1))));
}
// the integral of F from A to B with respect to X
function definite(F, X, A, B) {
    const G = mod_1.modAsFloor(F, X);
    if (G !== F) {
        const I = definite(G, X, A, B);
        return find_1.Find(I, symbol_1.symbol(defs_1.DEFINT)) ? list_1.makeList(symbol_1.symbol(defs_1.DEFINT), F, X, A, B) : I;
    }
    // constant factors stay outside: integral() gives a/(2+cos(x)) as a
    // complex log, whose branch cut neither limit() nor the jumps below see
    const factors = defs_1.ismultiply(F) ? F.tail() : [];
    const constants = factors.filter((q) => !find_1.Find(q, X));
    if (constants.length > 0) {
        const rest = multiply_1.multiply_all(factors.filter((q) => find_1.Find(q, X)));
        // in float mode the rest has its factor 1.0 back: no progress
        if (!defs_1.ismultiply(rest) || rest.tail().every((q) => find_1.Find(q, X))) {
            const c = multiply_1.multiply_all(constants);
            const inner = definite(rest, X, A, B);
            return is_1.isplusone(c) && defs_1.car(inner) === symbol_1.symbol(defs_1.DEFINT)
                ? list_1.makeList(symbol_1.symbol(defs_1.DEFINT), F, X, A, B)
                : multiply_1.multiply(c, inner);
        }
    }
    // piecewise: split at the break points when the bounds are numbers,
    // otherwise through the continuous antiderivative; unevaluated when
    // neither is possible
    const unevaluated = list_1.makeList(symbol_1.symbol(defs_1.DEFINT), F, X, A, B);
    let antiderivative;
    if (piecewise_1.hasExtremum(F, X) && !piecewise_1.hasPiecewise(F)) {
        for (const form of [piecewise_1.extremaAsCases, piecewise_1.extremaAsAbs]) {
            const value = definite(form(F, X), X, A, B);
            if (![defs_1.DEFINT, defs_1.INTEGRAL].some((f) => find_1.Find(value, symbol_1.symbol(f)))) {
                return value;
            }
        }
        return unevaluated;
    }
    if (piecewise_1.hasPiecewise(F)) {
        const [a, b] = [toNumber(A), toNumber(B)];
        if (!isNaN(a) && !isNaN(b)) {
            const pieces = (G, from, to) => definite(G, X, from, to);
            return piecewise_1.piecewiseDefint(F, X, [A, a], [B, b], pieces) || unevaluated;
        }
        antiderivative = integral_1.integral(F, X);
        if (find_1.Find(antiderivative, symbol_1.symbol(defs_1.INTEGRAL))) {
            return unevaluated;
        }
    }
    const impulses = impulsesInside(F, X, A, B);
    if (impulses !== undefined) {
        return impulses || unevaluated;
    }
    // abs(u) and sgn(u) with numeric bounds: split at the zeros of u, every
    // piece is integrated with the sign of u put in (abs(x^2-1), abs(sin(x)))
    const split = splitAtKinks(F, X, A, B);
    if (split) {
        return split.some((q) => find_1.Find(q, symbol_1.symbol(defs_1.DEFINT))) ? unevaluated : split.reduce((s, q) => add_1.add(s, q));
    }
    const gamma = gammaIntegral(F, X, A, B);
    if (gamma) {
        return gamma;
    }
    // an integrand with a pole inside the interval is an improper
    // integral; the antiderivative evaluated at the bounds would be wrong
    // (-2 for 1/x^2 from -1 to 1, which diverges)
    checkNoInteriorPole(F, X, A, B);
    const closed = defint_infinite_1.powerOverBinomial(F, X, A, B) || defint_infinite_1.defintAtInfinity(F, X, A, B);
    if (closed) {
        return closed;
    }
    // obtain the primitive of F against the
    // specified variable X
    // note that the primitive changes over
    // the calculation of the multiple
    // integrals.
    const integrand = F;
    try {
        F = antiderivative || integral_1.integral(F, X); // contains the antiderivative of F
    }
    catch (e) {
        run_1.check_esc_flag();
        return unevaluated; // float() finds its value, see quadrature.ts
    }
    if (find_1.Find(F, symbol_1.symbol(defs_1.INTEGRAL))) {
        return defintOfUnknown(integrand, X, A, B) || unevaluated;
    }
    // the primitive at the bounds, approached from inside the interval:
    // limit() substitutes where it can, and resolves +-inf and endpoint
    // singularities (log(0), 1/0) with a one-sided limit
    // x^(n+1)/(n+1) at 0: converges only for n > -1, which is not known
    if ([A, B].some((P) => zeroPowerAt(F, X, P))) {
        return unevaluated;
    }
    F = realExponentialIntegrals(F, X);
    const dir = Math.sign(toNumber(B) - toNumber(A)) || 0;
    const sides = (side) => (dir ? [side * dir] : [-1, 1]);
    // with floor(x) in it the antiderivative is continuous, its terms are not
    const atBound = (G, P, side) => {
        if (fourier_1.steps(G, X).length && !find_1.Find(P, symbol_1.symbol(defs_1.INF))) {
            try {
                const value = eval_1.Eval(subst_1.subst(G, X, P));
                if (!find_1.Find(value, list_1.makeList(symbol_1.symbol(defs_1.LOG), defs_1.Constants.zero))) {
                    return value;
                }
            }
            catch (e) {
                run_1.check_esc_flag(); // 1/0
            }
        }
        return limit_1.limit(G, X, P, sides(side));
    };
    const atBounds = (G) => [atBound(G, B, -1), atBound(G, A, 1)];
    let arg1, arg2;
    try {
        [arg1, arg2] = atBounds(F);
    }
    catch (e) {
        // log(tan(x/2)) where tan is negative: the real antiderivative
        run_1.check_esc_flag();
        F = integral_1.realLogs(F, X);
        try {
            [arg1, arg2] = atBounds(F);
        }
        catch (e2) {
            run_1.check_esc_flag();
            if (/could not resolve|depends on the sign/.test(`${e2}`)) {
                return unevaluated; // float() may still find the value
            }
            throw e2;
        }
    }
    // integral between B and A is the
    // subtraction. Note that this could
    // be a number but also a function.
    // and we might have to integrate this
    // number/function again doing the while
    // loop again if this is a multiple
    // integral.
    // F(B)-F(A) needs a continuous F: the jumps of F inside are added
    const jumps = crossesBranchCut(F, X, A, B) ? undefined : interiorJumps(integrand, F, X, A, B);
    if (jumps === undefined) {
        return unevaluated;
    }
    return add_1.add(add_1.subtract(arg1, arg2), dir < 0 ? multiply_1.negate(jumps) : jumps);
}
exports.definite = definite;
// The terms g(x)*dirac(a*(x-x0)) of F as g(x0)/abs(a) for x0 between the
// bounds, plus the integral of the others. null: an impulse on a bound, which
// counts in full, by half or not at all, or at a pole of g. undefined: no impulse.
function impulsesInside(F, X, A, B) {
    const isImpulse = (p) => defs_1.car(p) === symbol_1.symbol(defs_1.DIRAC) && !!integral_heuristic_1.slope(defs_1.cadr(p), X);
    let total = defs_1.Constants.zero;
    let others = defs_1.Constants.zero;
    for (const term of defs_1.isadd(F) ? F.tail() : [F]) {
        const impulse = (defs_1.ismultiply(term) ? term.tail() : [term]).find(isImpulse);
        if (!impulse) {
            others = add_1.add(others, term);
            continue;
        }
        const a = integral_heuristic_1.slope(defs_1.cadr(impulse), X);
        const x0 = add_1.subtract(X, multiply_1.divide(defs_1.cadr(impulse), a));
        const [toB, toA] = [add_1.subtract(B, x0), add_1.subtract(A, x0)];
        if (is_1.isZeroAtomOrTensor(toA) || is_1.isZeroAtomOrTensor(toB)) {
            return null;
        }
        try {
            const weight = multiply_1.divide(eval_1.Eval(subst_1.subst(multiply_1.divide(term, impulse), X, x0)), abs_1.absval(multiply_1.multiply(bignum_1.integer(2), a)));
            total = add_1.add(total, multiply_1.multiply(weight, add_1.subtract(sgn_1.sgn(toB), sgn_1.sgn(toA))));
        }
        catch (e) {
            return null;
        }
    }
    if (misc_1.equal(others, F)) {
        return undefined;
    }
    return is_1.isZeroAtomOrTensor(others) ? total : add_1.add(total, definite(others, X, A, B));
}
// Ei(x)-log(x) and Ci(x)-log(x) for the bounds below 0: Ci(abs(x)) has the
// derivative cos(x)/x, too, and is real there
function realExponentialIntegrals(F, X) {
    const Ci = symbol_1.usr_symbol('Ci');
    if (!find_1.Find(F, Ci) && !find_1.Find(F, symbol_1.usr_symbol('Ei'))) {
        return F;
    }
    const walk = (p) => !defs_1.iscons(p) || !find_1.Find(p, X)
        ? p
        : defs_1.car(p) === Ci
            ? list_1.makeList(Ci, list_1.makeList(symbol_1.symbol(defs_1.ABS), defs_1.cadr(p)))
            : list_1.makeList(defs_1.car(p), ...p.tail().map(walk));
    return integral_1.realLogs(eval_1.Eval(walk(F)), X);
}
// int_0^inf X^p*exp(c-a*X^k) dX = exp(c)*Gamma(s)/(k*a^s), s = (p+1)/k, for
// k, a, s > 0, term by term in a sum. A single term with a < 0 or s <= 0
// diverges. undefined: other shape, or a sign that is not known.
function gammaIntegral(F, X, A, B) {
    if (A === symbol_1.symbol(defs_1.INF) && is_1.isZeroAtomOrTensor(B)) {
        const reversed = gammaIntegral(F, X, B, A);
        return reversed && multiply_1.negate(reversed);
    }
    if (!is_1.isZeroAtomOrTensor(A) || B !== symbol_1.symbol(defs_1.INF)) {
        return undefined;
    }
    const termsOf = (p) => (defs_1.isadd(p) ? p.tail() : [p]);
    const terms = termsOf(F);
    const isPowerOfX = (f) => f === X || (defs_1.ispower(f) && defs_1.cadr(f) === X && !find_1.Find(defs_1.caddr(f), X));
    // [constant, exponent] of a term constant*X^exponent
    const monomial = (t) => {
        const fs = defs_1.ismultiply(t) ? t.tail() : [t];
        const dependent = fs.filter((f) => find_1.Find(f, X));
        if (dependent.length > 1 || !dependent.every(isPowerOfX)) {
            return undefined;
        }
        const [x] = dependent;
        const exponent = !x ? defs_1.Constants.zero : x === X ? defs_1.Constants.one : defs_1.caddr(x);
        return [multiply_1.multiply_all(fs.filter((f) => f !== x)), exponent];
    };
    let sum = defs_1.Constants.zero;
    for (const term of terms) {
        const fs = defs_1.ismultiply(term) ? term.tail() : [term];
        const exps = fs.filter((f) => defs_1.ispower(f) && !find_1.Find(defs_1.cadr(f), X) && find_1.Find(defs_1.caddr(f), X));
        const front = monomial(multiply_1.multiply_all(fs.filter((f) => f !== exps[0])));
        if (exps.length !== 1 || !front) {
            return undefined;
        }
        const [base, g] = [defs_1.cadr(exps[0]), defs_1.caddr(exps[0])];
        const c = add_1.add_all(termsOf(g).filter((t) => !find_1.Find(t, X)));
        const inner = monomial(add_1.subtract(g, c));
        if (!inner || assume_1.isPositive(inner[1]) !== true) {
            return undefined;
        }
        const k = inner[1];
        const a = multiply_1.negate(multiply_1.multiply(inner[0], log_1.logarithm(base)));
        const s = multiply_1.divide(add_1.add(front[1], defs_1.Constants.one), k);
        const diverges = assume_1.isNegative(a) === true || assume_1.isPositive(s) === false;
        if (diverges && terms.length === 1 && assume_1.isPositive(front[0]) === true) {
            return symbol_1.symbol(defs_1.INF);
        }
        if (diverges || assume_1.isPositive(a) !== true || assume_1.isPositive(s) !== true) {
            return undefined;
        }
        const value = multiply_1.divide(eval_1.Eval(list_1.makeList(symbol_1.usr_symbol('gamma'), s)), multiply_1.multiply(k, power_1.power(a, s)));
        sum = add_1.add(sum, multiply_1.multiply(multiply_1.multiply(front[0], power_1.power(base, c)), value));
    }
    return sum;
}
// an integrand with an unknown function f(x) stays as it is, only the terms
// of a sum without one are integrated
function defintOfUnknown(F, X, A, B) {
    if (misc_1.equal(A, B)) {
        return defs_1.Constants.zero;
    }
    const terms = defs_1.isadd(F) ? F.tail() : [];
    const known = terms.filter((t) => !integral_1.hasUnknownFunction(t, X));
    if (known.length === 0) {
        return undefined;
    }
    const value = definite(add_1.add_all(known), X, A, B);
    const unknown = terms.filter((t) => integral_1.hasUnknownFunction(t, X));
    return find_1.Find(value, symbol_1.symbol(defs_1.INF)) ? undefined : add_1.add(value, definite(add_1.add_all(unknown), X, A, B));
}
function zeroPowerAt(F, X, P) {
    try {
        return limit_1.zeroPowerExponent(eval_1.Eval(subst_1.subst(F, X, P))) !== undefined;
    }
    catch (e) {
        return false;
    }
}
// The integrals over the pieces between the zeros of the abs/sgn arguments,
// or undefined when there are none or they cannot be found.
function splitAtKinks(F, X, A, B) {
    const [a, b] = [toNumber(A), toNumber(B)];
    if (isNaN(a) || isNaN(b) || a === b) {
        return undefined;
    }
    F = integral_algebraic_1.rootsAsAbs(F, X); // sqrt(1+cos(x)) = sqrt(2)*abs(cos(x/2))
    if (fourier_1.kinks(F, X).length + fourier_1.steps(F, X).length === 0) {
        return undefined;
    }
    const ps = a < b ? fourier_1.pieces(F, X, A, B) : fourier_1.pieces(F, X, B, A);
    // an abs left after the substitution (one Eval brought back) would recurse
    if (ps === null || ps.some((p) => fourier_1.kinks(p.f, X).length > 0)) {
        return undefined;
    }
    return ps.map((p) => {
        const part = definite(p.f, X, p.lo, p.hi);
        return a < b || defs_1.car(part) === symbol_1.symbol(defs_1.DEFINT) ? part : multiply_1.negate(part);
    });
}
// The antiderivatives of rational functions of sin, cos and tan are written
// with tan(x/2) or tan(x) and jump where that tan is singular, although the
// integrand is finite there: arctan(tan(x/2)/sqrt(3)) for 1/(2+cos(x)) at
// pi. Returns the sum of F(r-)-F(r+) over the singular points r of F
// strictly between the numeric bounds, as one-sided limits; stops when the
// integrand has a pole at r (F = tan(x/2) for 1/(1+cos(x))), and returns
// undefined when a jump cannot be given exactly.
function interiorJumps(f, F, X, a, b) {
    const [lo, hi] = [toNumber(a), toNumber(b)].sort((u, v) => u - v);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
        return defs_1.Constants.zero; // also NaN: symbolic bounds stay as they were
    }
    const { inside, points } = collector(lo, hi);
    poleIn(F, X, inside);
    points.sort((u, v) => u.r - v.r);
    // every jump costs two limits, unless they are all the same one; beyond
    // the cap unevaluated
    const same = equalJumps(F, X, points);
    if (inside.tooMany || (!same && points.length > MAX_JUMPS)) {
        return undefined;
    }
    let first;
    let total = defs_1.Constants.zero;
    for (const { r, exact } of points) {
        // with other symbols in f there are no numbers to look at; the limits
        // of an F without logs below still see a pole
        const removable = isRemovable(f, X, r);
        if (removable === false) {
            run_1.stop(poleMessage(X, r));
        }
        // 1/(b+cos(x)): the logs of F stand for an arctan with a jump when
        // abs(b) > 1 and have poles otherwise, the limits cannot know
        if (removable === undefined && hasLogOf(F, X)) {
            return undefined;
        }
        if (exact === undefined) {
            // ponytail: a singular point known only as a float (a root from
            // nroots): ignored when F is continuous there, else no result
            if (jumpsAt(F, X, r)) {
                return undefined;
            }
            continue;
        }
        let jump = same ? first : undefined;
        if (jump === undefined) {
            try {
                const at = exact();
                jump = add_1.subtract(limit_1.limit(F, X, at, [-1]), limit_1.limit(F, X, at, [1]));
            }
            catch (e) {
                return undefined;
            }
            if (find_1.Find(jump, symbol_1.symbol(defs_1.INF))) {
                run_1.stop(poleMessage(X, r)); // F is infinite there, so is its derivative
            }
            first = jump;
        }
        total = add_1.add(total, jump);
    }
    return total;
}
const MAX_JUMPS = 100; // limits taken one by one
const MAX_POINTS = 2000; // singular points of one sin, cos or tan looked at
// True when F(r-)-F(r+) is provably the same at all points: they are P
// apart, and F is c*x plus a function of tan(u) alone, each u linear in x
// with the period P or a fraction of it. Then F(x+P) = F(x)+c*P beside
// every point. (tan(u) becomes a symbol; what is left must have a constant
// derivative.)
function equalJumps(F, X, points) {
    if (points.length < 3 || points.some((q) => q.exact === undefined)) {
        return false;
    }
    const P = points[1].r - points[0].r;
    if (points.some((q, i) => i > 0 && Math.abs(q.r - points[i - 1].r - P) > 1e-9 * Math.abs(P))) {
        return false;
    }
    let periodic = true;
    let count = 0;
    const tans = [];
    const withoutTan = (p) => {
        if (!defs_1.iscons(p)) {
            return p;
        }
        if (defs_1.car(p) === symbol_1.symbol(defs_1.TAN)) {
            const periods = numericAt(derivative_1.derivative(defs_1.cadr(p), X), X, 0) * P / Math.PI;
            periodic = periodic && Math.abs(periods - Math.round(periods)) < 1e-9 && Math.round(periods) !== 0;
            tans.push(symbol_1.usr_symbol(`defint_tan${count++}`));
            return tans[tans.length - 1];
        }
        return list_1.makeList(...[...p].map(withoutTan));
    };
    const slope = derivative_1.derivative(eval_1.Eval(withoutTan(F)), X);
    return periodic && !find_1.Find(slope, X) && !tans.some((t) => find_1.Find(slope, t));
}
function hasLogOf(p, X) {
    return defs_1.iscons(p) && ((defs_1.car(p) === symbol_1.symbol(defs_1.LOG) && find_1.Find(p, X)) || p.tail().some((q) => hasLogOf(q, X)));
}
// A log of a complex argument in F jumps by 2*pi*i where the argument
// crosses the negative real axis; integral() writes such logs when a
// symbolic term keeps it from the real arctan form. True when that happens
// between the numeric bounds or at one of them (samples).
function crossesBranchCut(F, X, a, b) {
    const [lo, hi] = [toNumber(a), toNumber(b)];
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || !defs_1.iscons(F)) {
        return false;
    }
    if (defs_1.car(F) !== symbol_1.symbol(defs_1.LOG) || !find_1.Find(F, X) || !find_1.Find(F, defs_1.Constants.imaginaryunit)) {
        return F.tail().some((q) => crossesBranchCut(q, X, a, b));
    }
    const SAMPLES = 100;
    let [prevRe, prevIm] = [NaN, NaN];
    for (let i = 0; i <= SAMPLES; i++) {
        let re = NaN;
        let im = NaN;
        try {
            const v = float_1.zzfloat(eval_1.Eval(subst_1.subst(defs_1.cadr(F), X, bignum_1.double(lo + ((hi - lo) * i) / SAMPLES))));
            const [x, y] = [float_1.zzfloat(real_1.real(v)), float_1.zzfloat(imag_1.imag(v))];
            [re, im] = [defs_1.isdouble(x) ? x.d : NaN, defs_1.isdouble(y) ? y.d : NaN];
        }
        catch (e) {
            // no value here
        }
        const onCut = re < 0 && Math.abs(im) < 1e-9 * Math.abs(re);
        if (onCut || (prevIm * im < 0 && (re < 0 || prevRe < 0))) {
            return true;
        }
        [prevRe, prevIm] = [re, im];
    }
    return false;
}
function poleMessage(X, r) {
    return `defint: the integrand has a pole at ${X} = ${Number(r.toPrecision(6))} inside the interval`;
}
// the value of p at X = x as a JS number, NaN when it has none
function numericAt(p, X, x) {
    try {
        const v = float_1.zzfloat(eval_1.Eval(subst_1.subst(p, X, bignum_1.double(x))));
        return defs_1.isdouble(v) ? v.d : NaN;
    }
    catch (e) {
        return NaN;
    }
}
function jumpsAt(F, X, r) {
    const eps = 1e-7 * Math.max(1, Math.abs(r));
    const gap = numericAt(F, X, r + eps) - numericAt(F, X, r - eps);
    return !(Math.abs(gap) < 1e-4);
}
// An Inside that takes every zero strictly inside (lo,hi) down in points
// (in no order) and lets poleIn search on.
function collector(lo, hi) {
    const points = [];
    const inside = (r, exact) => {
        // a zero known exactly is inside unless it is the bound itself (a jump
        // 10^(-5) inside counts); a numeric root may be the bound with an error
        const tol = (exact ? 1e-9 : 1e-4) * Math.max(1, Math.abs(r));
        if (r > lo + tol && r < hi - tol && !points.some((q) => Math.abs(q.r - r) < tol)) {
            points.push({ r, exact });
        }
    };
    if (Number.isFinite(lo) && Number.isFinite(hi)) {
        inside.range = [lo, hi];
    }
    inside.scan = [lo, hi];
    return { inside, points };
}
// a bound as a JS number: +-Infinity for +-inf, NaN when not numeric
function toNumber(p) {
    if (p === symbol_1.symbol(defs_1.INF)) {
        return Infinity;
    }
    if (misc_1.equal(p, multiply_1.negate(symbol_1.symbol(defs_1.INF)))) {
        return -Infinity;
    }
    const d = float_1.zzfloat(p);
    return defs_1.isdouble(d) ? d.d : NaN;
}
// Stops if f has a pole strictly between the numeric bounds a and b: a
// negative power (<= -1) of something with a real zero there (see zerosIn),
// or tan of a linear argument. A candidate is confirmed on the simplified
// integrand, (x^2-1)/(x-1) has no pole, and by the growth of f beside it.
// ponytail: numeric roots closer than ~1e-4 to a bound are taken as endpoint poles
function checkNoInteriorPole(f, X, a, b) {
    const [[lo, loU], [hi, hiU]] = [[toNumber(a), a], [toNumber(b), b]].sort((u, v) => u[0] - v[0]);
    if (isNaN(lo) || isNaN(hi)) {
        return;
    }
    // a symbolic pole, e.g. x = a with a > 0 in (0,inf): only when the
    // assumptions say it is strictly inside
    const symbolic = (r) => (lo === -Infinity || assume_1.isPositive(add_1.subtract(r, loU)) === true) &&
        (hi === Infinity || assume_1.isPositive(add_1.subtract(hiU, r)) === true);
    // numeric candidates: all of them, the first one may be removable while
    // a later one is a pole (1/(1+tan(x)): pi/2 is harmless, 3*pi/4 is not)
    const found = collector(lo, hi);
    found.inside.symbolic = symbolic;
    const symbolicPole = poleIn(f, X, found.inside);
    if (symbolicPole === undefined && found.points.length === 0) {
        return;
    }
    const confirmed = collector(lo, hi);
    confirmed.inside.symbolic = symbolic;
    if (poleIn(simplify_1.simplify(f), X, confirmed.inside) !== undefined && symbolicPole !== undefined) {
        run_1.stop(`defint: the integrand has a pole at ${X} = ${symbolicPole} inside the interval`);
    }
    found.points.sort((u, v) => u.r - v.r);
    const pole = found.points.find((c) => confirmed.points.some((q) => Math.abs(q.r - c.r) < 1e-6 * Math.max(1, Math.abs(c.r))) &&
        !isRemovable(f, X, c.r) // undefined: a/(x-1), a pole unless a = 0
    );
    if (pole !== undefined) {
        run_1.stop(poleMessage(X, pole.r));
    }
}
// sin(x)/x at 0: the denominator vanishes but f stays bounded. Near a pole
// abs(f) grows about tenfold when the distance shrinks tenfold, at a
// removable singularity it does not.
// undefined when f has no numeric values there (other symbols).
function isRemovable(f, X, r) {
    const absf = list_1.makeList(symbol_1.symbol(defs_1.ABS), f); // f may be complex beside r
    const eps = 1e-4 * Math.max(1, Math.abs(r));
    const values = [-1, 1].map((side) => [eps, eps / 100].map((d) => numericAt(absf, X, r + side * d)));
    if (values.every((v) => v.every(Number.isNaN))) {
        return undefined;
    }
    // relative only: beside the pole of exp(x)/((exp(x)-exp(60))*...) f is
    // about 1e-24
    return values.every(([far, near]) => Number.isFinite(far) && Number.isFinite(near) && near <= 2 * far);
}
exports.isRemovable = isRemovable;
function poleIn(p, X, inside) {
    if (!defs_1.iscons(p) || !find_1.Find(p, X)) {
        return undefined;
    }
    const head = defs_1.car(p);
    if (head === symbol_1.symbol(defs_1.POWER)) {
        const k = float_1.zzfloat(defs_1.caddr(p));
        if (defs_1.isdouble(k) && k.d <= -1) {
            const r = zerosIn(defs_1.cadr(p), X, inside);
            if (r !== undefined) {
                return r;
            }
        }
    }
    if (head === symbol_1.symbol(defs_1.TAN)) {
        const r = zerosIn(list_1.makeList(symbol_1.symbol(defs_1.COS), defs_1.cadr(p)), X, inside);
        if (r !== undefined) {
            return r;
        }
    }
    for (const q of p.tail()) {
        const r = poleIn(q, X, inside);
        if (r !== undefined) {
            return r;
        }
    }
    return undefined;
}
// Reports the real zeros of g to inside: of sin(linear) or cos(linear)
// exactly, of a polynomial through nroots, of anything else (1+2*cos(x),
// exp(x)-2) by a scan of the finite interval. Returns a symbolic zero
// inside as text.
function zerosIn(g, X, inside) {
    const head = defs_1.car(g);
    if (head === symbol_1.symbol(defs_1.SIN) || head === symbol_1.symbol(defs_1.COS)) {
        // u = alpha*x + beta = k*pi (sin) or pi/2 + k*pi (cos)
        const u = defs_1.cadr(g);
        const alphaU = derivative_1.derivative(u, X);
        const betaU = subst_1.subst(u, X, defs_1.Constants.zero);
        const alpha = float_1.zzfloat(alphaU);
        const beta = float_1.zzfloat(betaU);
        if (defs_1.isdouble(alpha) && defs_1.isdouble(beta) && alpha.d !== 0) {
            const isCos = head === symbol_1.symbol(defs_1.COS);
            const offset = isCos ? Math.PI / 2 : 0;
            // ponytail: without a finite interval the zeros for |k| <= 1000
            const ends = (inside.range || []).map((x) => (alpha.d * x + beta.d - offset) / Math.PI);
            const from = ends.length ? Math.floor(Math.min(...ends)) : -1000;
            let to = ends.length ? Math.ceil(Math.max(...ends)) : 1000;
            if (to - from > MAX_POINTS) {
                // poles are still found among the first ones; jumps are not added up
                inside.tooMany = true;
                to = from + MAX_POINTS;
            }
            for (let k = from; k <= to; k++) {
                const kPi = multiply_1.multiply(bignum_1.rational(isCos ? 2 * k + 1 : k, isCos ? 2 : 1), symbol_1.symbol(defs_1.PI));
                inside((offset + k * Math.PI - beta.d) / alpha.d, () => multiply_1.divide(add_1.subtract(kPi, betaU), alphaU));
            }
            return undefined;
        }
    }
    if (!is_1.ispolyfactoredorexpandedform(g, X)) {
        scanZeros(g, X, inside);
        return undefined;
    }
    let roots;
    try {
        roots = eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.NROOTS), g, X));
    }
    catch (e) {
        return symbolicLinearZeroIn(g, X, inside); // symbolic coefficients
    }
    for (const z of defs_1.istensor(roots) ? roots.elem : [roots]) {
        const re = float_1.zzfloat(real_1.real(z));
        const im = float_1.zzfloat(imag_1.imag(z));
        if (defs_1.isdouble(re) && defs_1.isdouble(im) && Math.abs(im.d) < 1e-4 * Math.max(1, Math.abs(re.d))) {
            inside(re.d);
        }
    }
    return undefined;
}
// The zeros of g in the interval of inside, numerically: a change of sign
// between two samples is bisected, a local minimum of abs(g) without one
// (1-sin(x) at pi/2) is narrowed down; both count when g vanishes there, a
// change of sign through a pole of g does not. An infinite interval is
// sampled in s from 0 to 1 through x = lo+u^2, hi-u^2 with u = s/(1-s), or
// v*abs(v) with v = tan(pi*(s-1/2)): dense near the finite end (exp(x)-2 on
// (0,inf)), samples up to about 1.6e5 (exp(x/100)-exp(9) at 900).
// ponytail: fixed number of samples, two zeros between neighbouring samples
// are missed when abs(g) has no local minimum among the samples there;
// sample adaptively if that ever matters
function scanZeros(g, X, inside) {
    if (!inside.scan) {
        return;
    }
    const [lo, hi] = inside.scan;
    const sq = (u) => u * Math.abs(u);
    const x = lo === -Infinity && hi === Infinity
        ? (s) => sq(Math.tan(Math.PI * (s - 0.5)))
        : hi === Infinity
            ? (s) => lo + sq(s / (1 - s))
            : lo === -Infinity
                ? (s) => hi - sq((1 - s) / s)
                : (s) => lo + (hi - lo) * s;
    const at = (s) => numericAt(g, X, x(s));
    if (Number.isNaN(at(0.5)) && Number.isNaN(at(1 / Math.E))) {
        return; // symbolic coefficients
    }
    const SAMPLES = 400;
    const xs = [];
    const ys = [];
    // the infinite ends themselves are left out
    const first = lo === -Infinity ? 1 : 0;
    const last = hi === Infinity ? SAMPLES - 1 : SAMPLES;
    for (let i = first; i <= last; i++) {
        xs[i] = i / SAMPLES;
        ys[i] = at(xs[i]);
    }
    const narrow = (a, b, leftIsNext) => {
        for (let i = 0; i < 60; i++) {
            const [p, q] = [a + (b - a) / 3, b - (b - a) / 3];
            if (leftIsNext(p, q)) {
                b = q;
            }
            else {
                a = p;
            }
        }
        return (a + b) / 2;
    };
    for (let i = first + 1; i <= last; i++) {
        let r;
        // the size of g around the candidate: a zero is small against it,
        // relative because exp(x)-exp(60) is 1e13 at its rounded zero
        let scale = Math.max(Math.abs(ys[i - 1]), Math.abs(ys[i]));
        if (ys[i] === 0) {
            r = xs[i];
        }
        else if (ys[i - 1] * ys[i] < 0) {
            const sign = Math.sign(ys[i - 1]);
            r = narrow(xs[i - 1], xs[i], (p) => Math.sign(at(p)) !== sign);
        }
        else if (i < last &&
            Math.abs(ys[i]) < Math.abs(ys[i - 1]) &&
            Math.abs(ys[i]) <= Math.abs(ys[i + 1]) &&
            ys[i - 1] * ys[i + 1] > 0) {
            r = narrow(xs[i - 1], xs[i + 1], (p, q) => Math.abs(at(p)) < Math.abs(at(q)));
            scale = Math.max(scale, Math.abs(ys[i + 1]));
        }
        // 1e-9 absolute as before, or 1e-9 of the neighbouring samples; a
        // change of sign through a pole of g is large there
        if (r !== undefined && Math.abs(at(r)) < 1e-9 * Math.max(1, scale)) {
            inside(x(r));
        }
    }
}
// the zero of alpha*x + beta with symbolic alpha != 0 and beta, as text
function symbolicLinearZeroIn(g, X, inside) {
    var _a;
    const alpha = derivative_1.derivative(g, X);
    if (find_1.Find(alpha, X) || assume_1.isNonzero(alpha) !== true) {
        return undefined;
    }
    const r = multiply_1.negate(multiply_1.divide(subst_1.subst(g, X, defs_1.Constants.zero), alpha));
    return ((_a = inside.symbolic) === null || _a === void 0 ? void 0 : _a.call(inside, r)) ? `${r}` : undefined;
}
