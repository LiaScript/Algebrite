"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stepPeriod = exports.stepCuts = void 0;
const add_1 = require("./add");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const eval_1 = require("./eval");
const float_1 = require("./float");
const fourier_1 = require("./fourier");
const is_1 = require("./is");
const multiply_1 = require("./multiply");
const simplify_1 = require("./simplify");
const solve_inequality_1 = require("./solve_inequality");
const solve_transcendental_1 = require("./solve_transcendental");
const subst_1 = require("./subst");
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const MAX_JUMPS = 200;
// undefined: no steps, a parameter, or a shape that is none of the two
function stepCuts(E, x) {
    const spread = withoutSteps(E, x);
    if (!spread) {
        return undefined;
    }
    const period = periodOf(spread, x);
    const regions = period ? [[0, toNumber(period)]] : regionsOfZeros(spread.M, x);
    if (!regions) {
        return undefined;
    }
    const out = { zeros: [], jumps: [], isFlat: false, period };
    return regions.every(([lo, hi]) => collect(E, x, lo, hi, out)) ? out : undefined;
}
exports.stepCuts = stepCuts;
// the period of an expression such as mod(x,3)+mod(x,2), undefined for others
function stepPeriod(E, x) {
    const spread = withoutSteps(E, x);
    return spread && periodOf(spread, x);
}
exports.stepPeriod = stepPeriod;
// a step of x without another one inside
function innermost(E, x) {
    return fourier_1.steps(E, x).find((k) => fourier_1.steps(defs_1.cadr(k), x).length === 0);
}
// M as above, and the arguments of the steps written in the same way
function withoutSteps(E, x) {
    let M = E;
    const args = [];
    for (let k = innermost(M, x); k; k = innermost(M, x)) {
        const g = defs_1.cadr(k);
        const t = symbol_1.usr_symbol(REST + args.length);
        args.push(g);
        const value = defs_1.car(k) === symbol_1.symbol(defs_1.CEILING)
            ? add_1.add(g, t)
            : add_1.subtract(defs_1.car(k) === symbol_1.symbol(defs_1.ROUND) ? add_1.add(g, bignum_1.rational(1, 2)) : g, t);
        M = eval_1.Eval(subst_1.subst(M, k, value));
    }
    return args.length ? { M, args } : undefined;
}
const REST = 'solve_t';
function periodOf({ M, args }, x) {
    if (find_1.Find(M, x)) {
        return undefined;
    }
    const periods = [];
    for (const g of args) {
        const cs = is_1.ispolyexpandedform(g, x) ? coeff_1.coeff(g, x) : [];
        const size = cs.length === 2 ? toNumber(cs[1]) : NaN;
        if (Number.isNaN(size)) {
            return undefined;
        }
        periods.push(multiply_1.divide(defs_1.Constants.one, size < 0 ? multiply_1.negate(cs[1]) : cs[1]));
    }
    return solve_inequality_1.commonMultiple(periods);
}
// The parts of the line outside of which M is not 0. They are slightly larger
// than needed.
function regionsOfZeros(M, x) {
    const cs = is_1.ispolyexpandedform(M, x) ? rangesOfCoefficients(M, x) : undefined;
    if (!cs || cs.length < 2) {
        return undefined;
    }
    const [a, b] = cs[cs.length - 1];
    if (a <= 0 && b >= 0) {
        return undefined;
    }
    // Cauchy's bound of the roots
    const largest = Math.max(...cs.slice(0, -1).map(([p, q]) => Math.max(-p, q)));
    const bound = 1 + largest / Math.min(Math.abs(a), Math.abs(b));
    if (!(bound < 1e12)) {
        return undefined;
    }
    const out = [];
    const walk = (lo, hi) => {
        run_1.check_esc_flag();
        const [p, q] = rangeOfPolynomial(cs, [lo, hi]);
        if (p > 0 || q < 0) {
            return;
        }
        const last = out[out.length - 1];
        if (hi - lo > 0.25) {
            walk(lo, (lo + hi) / 2);
            walk((lo + hi) / 2, hi);
        }
        else if (last && last[1] === lo) {
            last[1] = hi;
        }
        else if (out.push([lo, hi]) > MAX_JUMPS) {
            run_1.stop('solve: too many intervals');
        }
    };
    walk(-bound, bound);
    return out;
}
// The zeros and jumps of E between lo and hi. false when they are not found.
function collect(E, x, lo, hi, out) {
    run_1.check_esc_flag();
    const k = innermost(E, x);
    if (!k) {
        if (is_1.isZeroAtomOrTensor(simplify_1.simplify(E))) {
            out.isFlat = true;
            return true;
        }
        const zeros = find_1.Find(E, x) ? solve_inequality_1.zerosBetween(E, x, bignum_1.double(lo), bignum_1.double(hi)) : [];
        return zeros !== null && out.zeros.push(...zeros) >= 0;
    }
    const jumps = jumpsBetween(k, x, lo, hi);
    if (!jumps) {
        return false;
    }
    out.jumps.push(...jumps);
    if (out.jumps.length > 4 * MAX_JUMPS) {
        run_1.stop('solve: too many intervals');
    }
    const bounds = [lo, ...jumps.map(toNumber).sort((a, b) => a - b), hi];
    return bounds.slice(1).every((b, i) => {
        const a = bounds[i];
        if (b - a < 1e-9) {
            return true;
        }
        const value = toNumber(subst_1.subst(k, x, bignum_1.double((a + b) / 2)));
        return !Number.isNaN(value) && collect(eval_1.Eval(subst_1.subst(E, k, bignum_1.integer(value))), x, a, b, out);
    });
}
// where g in floor(g), ceiling(g) or round(g) is an integer (plus 1/2)
function jumpsBetween(k, x, lo, hi) {
    const g = defs_1.cadr(k);
    const cs = is_1.ispolyexpandedform(g, x) ? rangesOfCoefficients(g, x) : undefined;
    if (!cs) {
        return undefined;
    }
    const shift = defs_1.car(k) === symbol_1.symbol(defs_1.ROUND) ? bignum_1.rational(1, 2) : defs_1.Constants.zero;
    const [p, q] = rangeOfPolynomial(cs, [lo, hi]).map((v) => v - toNumber(shift));
    const [from, to] = [Math.ceil(p), Math.floor(q)];
    if (to - from > MAX_JUMPS) {
        run_1.stop('solve: too many intervals');
    }
    const out = [];
    for (let n = from; n <= to; n++) {
        const at = solve_transcendental_1.exactRoots(add_1.subtract(g, add_1.add(bignum_1.integer(n), shift)), x);
        out.push(...at.filter((u) => toNumber(u) >= lo - 1e-9 && toNumber(u) <= hi + 1e-9));
    }
    return out;
}
// ------------------------------------------------------- interval arithmetic
function rangesOfCoefficients(p, x) {
    const cs = coeff_1.coeff(p, x).map(rangeOf);
    return cs.every((c) => !Number.isNaN(c[0] + c[1])) ? cs : undefined;
}
// the values of p for all t's between 0 and 1, [NaN, NaN] when not known
function rangeOf(p) {
    if (isRest(p)) {
        return [0, 1];
    }
    if (defs_1.iscons(p) && hasRest(p)) {
        if (defs_1.isadd(p)) {
            return p.tail().map(rangeOf).reduce(plus);
        }
        if (defs_1.ismultiply(p)) {
            return p.tail().map(rangeOf).reduce(times);
        }
        if (defs_1.car(p) === symbol_1.symbol(defs_1.ABS)) {
            const [a, b] = rangeOf(defs_1.cadr(p));
            return [Math.max(a, -b, 0), Math.max(-a, b)];
        }
        const n = toNumber(defs_1.caddr(p));
        if (defs_1.ispower(p) && is_1.isinteger(defs_1.caddr(p)) && n > 0 && n < 100) {
            const base = rangeOf(defs_1.cadr(p));
            return Array.from({ length: n }, () => base).reduce(times);
        }
        return [NaN, NaN];
    }
    const v = toNumber(p);
    return [v, v];
}
const isRest = (p) => !defs_1.iscons(p) && `${p}`.startsWith(REST);
function hasRest(p) {
    return isRest(p) || (defs_1.iscons(p) && p.tail().some(hasRest));
}
const plus = ([a, b], [c, d]) => [a + c, b + d];
function times([a, b], [c, d]) {
    const all = [a * c, a * d, b * c, b * d];
    return [Math.min(...all), Math.max(...all)];
}
// Horner's scheme, widened by more than its rounding errors
function rangeOfPolynomial(cs, X) {
    const [a, b] = [...cs].reverse().reduce((acc, c) => plus(times(acc, X), c));
    const size = Math.max(Math.abs(X[0]), Math.abs(X[1]));
    const pad = 1e-13 * cs.reduce((s, [p, q], i) => s + Math.max(-p, q) * Math.pow(size, i), 1);
    return [a - pad, b + pad];
}
function toNumber(p) {
    const f = float_1.zzfloat(p);
    return defs_1.isdouble(f) ? f.d : NaN;
}
