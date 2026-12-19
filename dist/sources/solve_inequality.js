"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.domainArgs = exports.solveStep = exports.solveIntervals = exports.joinPieces = exports.zerosBetween = exports.commonMultiple = exports.solveStepIntervals = exports.solveInequalities = exports.solveInequality = void 0;
const big_integer_1 = __importDefault(require("big-integer"));
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const abs_1 = require("./abs");
const add_1 = require("./add");
const assume_1 = require("./assume");
const coeff_1 = require("./coeff");
const derivative_1 = require("./derivative");
const floor_1 = require("./floor");
const fourier_1 = require("./fourier");
const mod_1 = require("./mod");
const multiply_1 = require("./multiply");
const piecewise_1 = require("./piecewise");
const power_1 = require("./power");
const simplify_1 = require("./simplify");
const bignum_1 = require("./bignum");
const cos_1 = require("./cos");
const denominator_1 = require("./denominator");
const eval_1 = require("./eval");
const misc_1 = require("./misc");
const float_1 = require("./float");
const is_1 = require("./is");
const list_1 = require("./list");
const numerator_1 = require("./numerator");
const rationalize_1 = require("./rationalize");
const solve_steps_1 = require("./solve_steps");
const solve_transcendental_1 = require("./solve_transcendental");
const subst_1 = require("./subst");
// solve(lhs < rhs, x) for a real x: the line is cut at the real roots of
// numerator and denominator of lhs-rhs, at the roots of every log or even
// radical argument (where the expression stops being real) and at 0, the
// inequality is tested on each open piece and at each cut, and the true
// pieces are joined. The answer is a comparison, and(...) of two, or(...)
// of several pieces, 1 when it always holds and 0 when it never does.
//
// With sin, cos or tan of x the line becomes a circle, see periodicPieces;
// n names the integer of solve(lhs < rhs, x, n).
function solveInequality(rel, x, n) {
    return solveInequalities([rel], x, n);
}
exports.solveInequality = solveInequality;
// Several relations: the pieces of the line where all of them hold.
function solveInequalities(rels, x, n) {
    const sides = rels.map((rel) => {
        const E = mod_1.modAsFloor(add_1.subtract(eval_1.Eval(defs_1.cadr(rel)), eval_1.Eval(defs_1.caddr(rel))), x);
        // sin(x)^2+cos(x)^2 is a constant
        return { op: defs_1.car(rel), E: hasTrig(E, x) ? simplify_1.simplify(E) : E };
    });
    if (sides.length === 1) {
        const { op, E } = sides[0];
        const direct = linearWithParameters(op, E, x) || quadraticWithParameters(op, E, x);
        if (direct !== undefined) {
            return direct;
        }
    }
    const constant = sides.filter(({ E }) => !find_1.Find(E, x));
    for (const { op, E } of constant) {
        const t = truth(op, E);
        if (t === undefined) {
            run_1.stop('solve: inequalities with parameters are not supported');
        }
        if (!t) {
            return defs_1.Constants.zero;
        }
    }
    const active = sides.filter(({ E }) => find_1.Find(E, x));
    if (active.length === 0) {
        return defs_1.Constants.one;
    }
    if (active.some(({ E }) => repeats(E, x))) {
        return solvePeriodic(active, x, n);
    }
    const cutSets = active.map(({ E }) => cutsOnLine(E, x));
    const pts = sortedCuts(cutSets);
    return joinPieces(x, pts, segmentsOfLine(pts, holdsFor(active, cutSets, x)));
}
exports.solveInequalities = solveInequalities;
// the zeros of the numerator of E, and every other cut (poles and the ends
// of the real domain)
function cutsOnLine(E, x) {
    const own = cutsOfSteps(E, x, (p) => cutsOnLine(p, x));
    if (own) {
        if (solve_steps_1.stepPeriod(E, x) && !hasConstantSign(E, x)) {
            run_1.stop('solve: infinitely many intervals, bound x on both sides');
        }
        return solve_steps_1.stepPeriod(E, x) ? { zeros: [], others: [] } : own;
    }
    const line = piecewise_1.piecesOfLine(E, x);
    if (line) {
        return cutsOfCases(line, x, (p) => cutsOnLine(p, x));
    }
    if (piecewise_1.hasExtremum(E, x)) {
        return cutsOfExtrema(E, x, (p) => cutsOnLine(p, x));
    }
    noSteps(E, x);
    const R = rationalize_1.rationalize(E);
    return {
        zeros: realRoots(numerator_1.numerator(R), x),
        others: [denominator_1.denominator(R), ...domainArgs(E, x)].reduce((acc, p) => acc.concat(realRoots(p, x)), [])
    };
}
function sortedCuts(cutSets) {
    const cuts = cutSets
        .reduce((acc, c) => acc.concat(c.zeros, c.others), [])
        .concat([defs_1.Constants.zero]);
    return cuts
        .filter((p, i) => cuts.findIndex((q) => toNumber(q) === toNumber(p)) === i)
        .sort((a, b) => toNumber(a) - toNumber(b));
}
function isAmong(v, list) {
    return list.some((q) => Math.abs(toNumber(q) - toNumber(v)) <= 1e-12 * Math.max(1, Math.abs(toNumber(v))));
}
// do all relations, and the assumptions about x, hold at v?
function holdsFor(active, cutSets, x, assumed = true) {
    return (v) => {
        let parametric = false;
        let result;
        try {
            result =
                !(assumed && assume_1.violatesAssumptions(v, x)) &&
                    active.every(({ op, E }, i) => {
                        // at a zero of E the value is exactly 0, whatever rounding says
                        // about 3^x - 7^15 there: only <= and >= hold
                        if (isAmong(v, cutSets[i].zeros) && !isAmong(v, cutSets[i].others)) {
                            return op === symbol_1.symbol(defs_1.TESTLE) || op === symbol_1.symbol(defs_1.TESTGE);
                        }
                        const value = eval_1.Eval(subst_1.subst(E, x, v));
                        const f = float_1.zzfloat(value);
                        if (defs_1.isdouble(f) && !Number.isFinite(f.d)) {
                            return false; // log(0) and the like
                        }
                        // symbols left over: the sign depends on a parameter
                        if (!isNumberLike(f)) {
                            parametric = true;
                        }
                        return truth(op, value) === true;
                    });
        }
        catch (e) {
            result = false; // a pole
        }
        if (parametric) {
            run_1.stop('solve: inequalities with parameters are not supported');
        }
        return result;
    };
}
// segments alternate: interval before pts[0], pts[0], interval, ..., after
function segmentsOfLine(pts, holdsAt) {
    const n = pts.length;
    const segments = [];
    for (let i = 0; i <= n; i++) {
        const lo = i === 0 ? toNumber(pts[0]) - 1 : toNumber(pts[i - 1]);
        const hi = i === n ? toNumber(pts[n - 1]) + 1 : toNumber(pts[i]);
        segments.push(holdsAt(bignum_1.double((lo + hi) / 2)));
        if (i < n) {
            segments.push(holdsAt(pts[i]));
        }
    }
    return segments;
}
// ---------------------------------------------------- floor, ceiling, round
// The cuts of E with steps of x: floor(g) alone, also inside of other
// functions and for any g, or what stepCuts knows. With a period they are
// families. undefined for any other shape.
function cutsOfSteps(E, x, cuts) {
    const [k] = fourier_1.steps(E, x);
    if (!k) {
        return undefined;
    }
    const u = symbol_1.usr_symbol('solve_u');
    const Eu = eval_1.Eval(subst_1.subst(E, k, u));
    if (!find_1.Find(Eu, x) && !hasTrig(Eu, u)) {
        // the sign changes beside a cut r of E as a function of the step
        const { zeros, others } = cutsOnLine(Eu, u);
        const half = defs_1.car(k) === symbol_1.symbol(defs_1.ROUND) ? bignum_1.rational(1, 2) : defs_1.Constants.zero;
        const all = [...zeros, ...others].reduce((acc, r) => {
            if (!(Math.abs(toNumber(r)) < 1e12)) {
                run_1.stop('solve: cannot solve the inequality for ' + x);
            }
            const at = [-1, 0, 1].map((i) => add_1.add(floor_1.yfloor(r), add_1.add(bignum_1.integer(i), half)));
            return acc.concat(at.filter((v) => !acc.some((w) => misc_1.equal(v, w))));
        }, []);
        const result = all.map((c) => cuts(add_1.subtract(defs_1.cadr(k), c)));
        return { zeros: [], others: [].concat(...result.map((c) => [...c.zeros, ...c.others])) };
    }
    const found = solve_steps_1.stepCuts(E, x);
    const { period } = found || {};
    const family = (p) => (period ? add_1.add(p, multiply_1.multiply(period, copies())) : p);
    return found && { zeros: found.zeros.map(family), others: found.jumps.map(family) };
}
// Steps that cutsOfSteps does not know: realRoots would miss the jumps.
function noSteps(E, x) {
    if (fourier_1.steps(E, x).length) {
        run_1.stop('solve: cannot solve the inequality for ' + x);
    }
}
function hasConstantSign(E, x) {
    return [defs_1.TESTLT, defs_1.TESTGT].every((op) => defs_1.isNumericAtom(periodicPieces([{ op: symbol_1.symbol(op), E }], x, undefined)));
}
// E = 0 where E has steps and vanishes on whole intervals, as a condition:
// floor(x) = floor(2*x) for 0 <= x < 1/2. undefined when there is none and when E is 0
// everywhere.
function solveStepIntervals(equation, x, n) {
    const E = mod_1.modAsFloor(equation, x);
    const [k] = fourier_1.steps(E, x);
    if (!k || solve_transcendental_1.isResidueEquation(equation, x)) {
        return undefined;
    }
    if (find_1.Find(subst_1.subst(E, k, symbol_1.usr_symbol('solve_u')), x) && !(solve_steps_1.stepCuts(E, x) || { isFlat: false }).isFlat) {
        return undefined;
    }
    const result = solveInequalities([defs_1.TESTGE, defs_1.TESTLE].map((op) => list_1.makeList(symbol_1.symbol(op), E, defs_1.Constants.zero)), x, n);
    if (result === defs_1.Constants.zero) {
        run_1.stop('solve: no solution');
    }
    return result === defs_1.Constants.one ? undefined : result;
}
exports.solveStepIntervals = solveStepIntervals;
// ------------------------------------------------------------- sin, cos, tan
// sin, cos, tan of x, or steps that repeat such as x-floor(x)
function repeats(E, x) {
    return hasTrig(E, x) || solve_steps_1.stepPeriod(E, x) !== undefined;
}
// Relations with sin, cos or tan of x, or with mod(x,m). Alone they repeat with a period and
// the answer is that of one period, or with n all of them. Together with
// relations that bound x, or with a known sign of x, every piece in the
// bounded range is listed.
function solvePeriodic(active, x, n) {
    let trig = active.filter(({ E }) => repeats(E, x));
    const rest = active.filter((s) => !trig.includes(s));
    const restCuts = rest.map(({ E }) => cutsOnLine(E, x));
    // always or never true: sin(x) < 2
    // x*sin(x) does not repeat
    const mixed = (s) => !solve_steps_1.stepPeriod(s.E, x) && find_1.Find(withoutTrig(s.E), x);
    const alone = trig.map((s) => (mixed(s) ? undefined : periodicPieces([s], x, n)));
    if (alone.some((p) => p === defs_1.Constants.zero)) {
        return defs_1.Constants.zero;
    }
    trig = trig.filter((_, i) => alone[i] !== defs_1.Constants.one);
    if (trig.length === 0) {
        return rest.length === 0
            ? defs_1.Constants.one
            : joinPieces(x, sortedCuts(restCuts), segmentsOfLine(sortedCuts(restCuts), holdsFor(rest, restCuts, x)));
    }
    let pts;
    if (rest.length > 0) {
        pts = sortedCuts(restCuts);
        const segments = segmentsOfLine(pts, holdsFor(rest, restCuts, x));
        if (!segments.some((s) => s)) {
            return defs_1.Constants.zero;
        }
        if (segments[0] || segments[segments.length - 1]) {
            run_1.stop('solve: infinitely many intervals, bound x on both sides');
        }
    }
    else {
        if (trig.some(mixed)) {
            run_1.stop('solve: infinitely many intervals, bound x on both sides');
        }
        const sign = [1, -1].filter((v) => !assume_1.violatesAssumptions(bignum_1.double(v), x));
        if (n !== undefined || sign.length !== 1) {
            return trig.length === 1 ? alone.find((p) => p !== defs_1.Constants.one) : periodicPieces(trig, x, n);
        }
        const P = commonPeriod(trig, x);
        pts = sign[0] > 0 ? [defs_1.Constants.zero, P] : [multiply_1.negate(P), defs_1.Constants.zero];
    }
    const [lo, hi] = [toNumber(pts[0]), toNumber(pts[pts.length - 1])];
    const trigCuts = trig.map(({ E }) => {
        const c = cutFamilies(E, x);
        return { zeros: inRange(c.zeros, lo, hi), others: inRange(c.others, lo, hi) };
    });
    const bounds = { zeros: [], others: pts };
    const all = distinctCuts([bounds, ...trigCuts]);
    const holds = holdsFor([...rest, ...trig], [...restCuts, ...trigCuts], x);
    const inside = (v) => toNumber(v) >= lo && toNumber(v) <= hi && holds(v);
    return joinPieces(x, all, segmentsOfLine(all, inside));
}
// The answer on the circle of one common period P: the true pieces, joined
// across the end of the period, each moved to the copy whose middle is
// closest to 0, or that starts in [0,P) when there are only steps. With n the period is the smallest one of the answer and
// n*P is added to every bound.
function periodicPieces(active, x, n) {
    let P = commonPeriod(active, x);
    let period = toNumber(P);
    // one copy more on each side, for isAmong at the ends of the period
    const cutSets = active.map(({ E }) => {
        const c = cutFamilies(E, x);
        return { zeros: inRange(c.zeros, -period, period), others: inRange(c.others, -period, period) };
    });
    // a family in n has both signs: assumptions about x are left to the caller
    const holds = holdsFor(active, cutSets, x, false);
    let pts = distinctCuts(cutSets).filter((p) => toNumber(p) >= -period / 2 - 1e-9 && toNumber(p) < period / 2 - 1e-9);
    if (pts.length === 0) {
        return holdsBetween(holds, 0, period, x) ? defs_1.Constants.one : defs_1.Constants.zero;
    }
    // segments: pts[0], the interval after it, pts[1], ..., the last one
    // reaches pts[0]+P
    let segments = [];
    pts.forEach((p, i) => {
        const next = i + 1 < pts.length ? toNumber(pts[i + 1]) : toNumber(pts[0]) + period;
        segments.push(holds(p), holdsBetween(holds, toNumber(p), next, x));
    });
    if (segments.every((s) => s)) {
        return defs_1.Constants.one;
    }
    if (!segments.some((s) => s)) {
        return defs_1.Constants.zero;
    }
    // cuts at which nothing changes
    const idle = (i) => segments[2 * i] === segments[2 * i + 1] &&
        segments[2 * i] === segments[(2 * i + segments.length - 1) % segments.length];
    const keep = pts.map((_, i) => !idle(i));
    segments = segments.filter((_, i) => keep[i >> 1]);
    pts = pts.filter((_, i) => keep[i]);
    if (n !== undefined) {
        for (let k = pts.length; k > 1; k--) {
            const step = pts.length / k;
            const num = (i) => toNumber(pts[i % pts.length]) + (i >= pts.length ? period : 0);
            if (Number.isInteger(step) &&
                pts.every((_, i) => Math.abs(num(i + step) - num(i) - period / k) < 1e-9) &&
                segments.every((s, i) => s === segments[(i + 2 * step) % segments.length])) {
                pts = pts.slice(0, step);
                segments = segments.slice(0, 2 * step);
                P = multiply_1.divide(P, bignum_1.integer(k));
                period /= k;
                break;
            }
        }
    }
    // segment j on the line through two periods: piece() counts the interval
    // below pts[0] as 0
    const m = segments.length;
    const twice = [...pts, ...pts.map((p) => add_1.add(p, P))];
    const pieces = [];
    for (let start = 0; start < m; start++) {
        if (!segments[start] || segments[(start + m - 1) % m]) {
            continue;
        }
        let end = start;
        while (segments[(end + 1) % m]) {
            end++;
        }
        const lo = toNumber(twice[start >> 1]);
        const hi = toNumber(twice[(end + 1) >> 1]);
        // mod(x,3) > 1 from 1 to 3, as the solutions of mod(x,3) = 1
        const shift = active.some(({ E }) => hasTrig(E, x))
            ? -Math.ceil((lo + hi) / 2 / period - 0.5 - 1e-9)
            : -Math.floor(lo / period + 1e-9);
        const offset = multiply_1.multiply(P, n === undefined ? bignum_1.integer(shift) : add_1.add(bignum_1.integer(shift), n));
        const moved = twice.map((p) => add_1.add(p, offset));
        pieces.push({ at: lo + shift * period, condition: piece(x, moved, start + 1, end + 1) });
    }
    const sorted = pieces.sort((a, b) => a.at - b.at).map((p) => p.condition);
    return sorted.length === 1 ? sorted[0] : list_1.makeList(symbol_1.symbol(defs_1.OR), ...sorted);
}
// The truth on an open interval between two cuts. It must be the same at
// three points: a cut that solve did not find would give a wrong answer.
function holdsBetween(holds, lo, hi, x) {
    const [first, ...others] = [0.5, 0.137, 0.811].map((t) => holds(bignum_1.double(lo + t * (hi - lo))));
    if (others.some((s) => s !== first)) {
        run_1.stop('solve: cannot solve the inequality for ' + x);
    }
    return first;
}
// sorted, without the copies that differ by rounding only
function distinctCuts(cutSets) {
    return cutSets
        .reduce((acc, c) => acc.concat(c.zeros, c.others), [])
        .reduce((acc, p) => (isAmong(p, acc) ? acc : [...acc, p]), [])
        .sort((a, b) => toNumber(a) - toNumber(b));
}
// The smallest common period of sin, cos (2*pi/c) and tan (pi/c) of c*x+d and
// of the steps.
function commonPeriod(active, x) {
    const periods = [];
    const collect = (p) => {
        if (!defs_1.iscons(p) || !find_1.Find(p, x)) {
            return;
        }
        if (!isTrig(p)) {
            p.tail().forEach(collect);
            return;
        }
        const c = derivative_1.derivative(defs_1.cadr(p), x);
        const size = toNumber(c);
        if (find_1.Find(c, x) || Number.isNaN(size)) {
            run_1.stop(find_1.Find(c, x)
                ? 'solve: periodic inequalities need sin, cos, tan of a linear argument'
                : 'solve: inequalities with parameters are not supported');
        }
        const full = defs_1.car(p) === symbol_1.symbol(defs_1.TAN) ? symbol_1.symbol(defs_1.PI) : multiply_1.multiply(bignum_1.integer(2), symbol_1.symbol(defs_1.PI));
        periods.push(multiply_1.divide(full, size < 0 ? multiply_1.negate(c) : c));
    };
    active.forEach(({ E }) => {
        const own = solve_steps_1.stepPeriod(E, x);
        own ? periods.push(own) : collect(E);
    });
    return commonMultiple(periods) || run_1.stop('solve: the inequality has no period');
}
// The smallest common multiple of positive ps, undefined when a ratio is
// irrational. Of rationals a/b in lowest terms it is lcm(a)/gcd(b).
function commonMultiple(ps) {
    const ratios = ps.map((p) => simplify_1.simplify(multiply_1.divide(p, ps[0])));
    let [a, b] = [big_integer_1.default(1), big_integer_1.default(0)];
    for (const q of ratios) {
        if (!defs_1.isrational(q)) {
            return undefined;
        }
        [a, b] = [big_integer_1.default.lcm(a, q.a), big_integer_1.default.gcd(b, q.b)];
    }
    return multiply_1.multiply(ps[0], bignum_1.rational(a, b));
}
exports.commonMultiple = commonMultiple;
// The cuts of E as families in an integer, every copy of them.
function cutFamilies(E, x) {
    const own = cutsOfSteps(E, x, (p) => cutFamilies(p, x));
    if (own) {
        return own;
    }
    const line = piecewise_1.piecesOfLine(E, x);
    if (line) {
        return cutsOfCases(line, x, (p) => cutFamilies(p, x));
    }
    if (piecewise_1.hasExtremum(E, x)) {
        return cutsOfExtrema(E, x, (p) => cutFamilies(p, x));
    }
    noSteps(E, x);
    const R = rationalize_1.rationalize(E);
    const solved = (p) => periodicRoots(p, x);
    const tans = [];
    const collect = (p) => {
        if (defs_1.iscons(p)) {
            if (defs_1.car(p) === symbol_1.symbol(defs_1.TAN) && find_1.Find(p, x)) {
                tans.push(cos_1.cosine(defs_1.cadr(p)));
            }
            p.tail().forEach(collect);
        }
    };
    collect(E);
    return {
        zeros: solved(numerator_1.numerator(R)),
        others: [denominator_1.denominator(R), ...tans, ...domainArgs(E, x)].reduce((acc, p) => acc.concat(solved(p)), [])
    };
}
// a name nobody can type: the integer of the families inside this file
const copies = () => symbol_1.usr_symbol('n of the period');
function periodicRoots(p, x) {
    return realRoots(p, x, (E) => solve_transcendental_1.solveWithFamily(E, x, copies()));
}
// the members of the families between lo and hi
function inRange(families, lo, hi) {
    const out = [];
    for (const s of families) {
        const n = copies();
        const [start, step] = [eval_1.Eval(subst_1.subst(s, n, defs_1.Constants.zero)), derivative_1.derivative(s, n)];
        const [a, d] = [toNumber(start), Math.abs(toNumber(step))];
        if (d === 0) {
            out.push(...(a >= lo && a <= hi ? [start] : []));
            continue;
        }
        const [from, to] = [Math.ceil((lo - a) / d - 1e-9), Math.floor((hi - a) / d + 1e-9)];
        if (!(to - from <= MAX_COPIES)) {
            run_1.stop('solve: too many intervals');
        }
        const sign = toNumber(step) < 0 ? -1 : 1;
        for (let k = from; k <= to; k++) {
            out.push(add_1.add(start, multiply_1.multiply(bignum_1.integer(sign * k), step)));
        }
    }
    return out;
}
const MAX_COPIES = 200;
// the zeros of p, with sin, cos or tan of x, between two numbers; null when
// solve fails
function zerosBetween(p, x, a, b) {
    const [lo, hi] = [toNumber(a), toNumber(b)].sort((u, v) => u - v);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
        return null;
    }
    try {
        return inRange(periodicRoots(p, x), lo, hi);
    }
    catch (e) {
        run_1.check_esc_flag();
        return null;
    }
}
exports.zerosBetween = zerosBetween;
// min and max of x: the cuts of every argument put in their place and the
// points where two of them are equal. All are tested, so none is a zero.
function cutsOfExtrema(E, x, cuts) {
    const b = piecewise_1.extremaBranches(E, x);
    if (!b) {
        return run_1.stop('solve: cannot solve the inequality for ' + x);
    }
    const all = [...b.forms, ...b.differences].filter((p) => find_1.Find(p, x)).map(cuts);
    return { zeros: [], others: [].concat(...all.map((c) => [...c.zeros, ...c.others])) };
}
// piecewise, abs, sgn, min and max: the break points and the cuts of every
// form on its own piece; the copy 0 of a family has no place there
function cutsOfCases(line, x, cuts) {
    const result = { zeros: [], others: [...line.cuts] };
    for (const { lo, hi, forms } of line.pieces) {
        const isFamily = (u) => find_1.Find(u, copies());
        const isInside = (u) => !isFamily(u) && toNumber(u) > lo && toNumber(u) < hi;
        for (const f of forms.filter((f) => find_1.Find(f, x))) {
            const { zeros, others } = cuts(f);
            result.zeros.push(...zeros.filter(isInside));
            result.others.push(...others.filter(isInside), ...[...zeros, ...others].filter(isFamily));
        }
    }
    return result;
}
// The runs of true segments as conditions on x: even indices are the open
// intervals (2*j is the one below pts[j]), odd indices 2*j+1 are pts[j].
// One piece, or(...) of several, 1 for the whole line, 0 for nothing.
function joinPieces(x, pts, segments) {
    const pieces = [];
    let start = -1;
    for (let i = 0; i <= segments.length; i++) {
        if (i < segments.length && segments[i]) {
            if (start < 0) {
                start = i;
            }
            continue;
        }
        if (start >= 0) {
            pieces.push(piece(x, pts, start, i - 1));
            start = -1;
        }
    }
    if (pieces.length === 0) {
        return defs_1.Constants.zero;
    }
    return pieces.length === 1 ? pieces[0] : list_1.makeList(symbol_1.symbol(defs_1.OR), ...pieces);
}
exports.joinPieces = joinPieces;
// s*x + c op 0 with s free of x and symbols in the root: the sign of s
// decides the direction, x op -c/s or the flipped relation. undefined when
// E is not of that shape or has no parameters; stops when the sign of s is
// not known.
function linearWithParameters(op, E, x) {
    if (piecewise_1.hasPiecewise(E)) {
        return undefined; // x and x+1 have the same slope
    }
    const slope = derivative_1.derivative(E, x);
    if (!find_1.Find(E, x) || find_1.Find(slope, x)) {
        return undefined;
    }
    const root = simplify_1.simplify(multiply_1.negate(multiply_1.divide(eval_1.Eval(subst_1.subst(E, x, defs_1.Constants.zero)), slope)));
    if (defs_1.isdouble(float_1.zzfloat(root)) && isNumberLike(float_1.zzfloat(slope))) {
        return undefined; // all numbers: the general method handles it
    }
    const sign = assume_1.facts(slope);
    if (!sign.positive && !sign.negative) {
        signNeeded(slope);
    }
    return list_1.makeList(sign.positive ? op : flipped(op), x, root);
}
function signNeeded(p) {
    // 4*a and a have one sign
    const factors = defs_1.ismultiply(p) ? p.tail().filter((f) => !defs_1.isNumericAtom(f)) : [p];
    return run_1.stop(`solve: the solution depends on the sign of ${multiply_1.multiply_all(factors)}, see assume`);
}
function flipped(op) {
    const pairs = [[defs_1.TESTLT, defs_1.TESTGT], [defs_1.TESTGT, defs_1.TESTLT], [defs_1.TESTLE, defs_1.TESTGE], [defs_1.TESTGE, defs_1.TESTLE]];
    return symbol_1.symbol(pairs.find(([from]) => op === symbol_1.symbol(from))[1]);
}
// A*x^2 + B*x + C op 0 with symbols in the coefficients: the signs of A and of
// the discriminant D decide. D >= 0 is enough, the pieces between or outside
// of two equal roots are right as well. undefined for any other shape.
function quadraticWithParameters(op, E, x) {
    if (!is_1.ispolyexpandedform(E, x) || coeff_1.coeff(E, x).length !== 3) {
        return undefined;
    }
    let [C, B, A] = coeff_1.coeff(E, x);
    if (![A, B, C].some(assume_1.hasSymbol)) {
        return undefined;
    }
    const lead = assume_1.facts(A);
    if (!lead.positive && !lead.negative) {
        signNeeded(A);
    }
    if (lead.negative) {
        op = flipped(op);
        [A, B, C] = [A, B, C].map(multiply_1.negate);
    }
    const outside = op === symbol_1.symbol(defs_1.TESTGT) || op === symbol_1.symbol(defs_1.TESTGE);
    const strict = op === symbol_1.symbol(defs_1.TESTGT) || op === symbol_1.symbol(defs_1.TESTLT);
    const D = simplify_1.simplify(add_1.subtract(multiply_1.multiply(B, B), multiply_1.multiply(bignum_1.integer(4), multiply_1.multiply(A, C))));
    const sign = is_1.isZeroAtomOrTensor(D) ? { zero: true } : assume_1.facts(D);
    if (sign.negative) {
        return outside ? defs_1.Constants.one : defs_1.Constants.zero;
    }
    if (sign.negative === undefined && !sign.zero) {
        signNeeded(D);
    }
    // (4*p)^(1/2) = 2*p^(1/2)
    const content = defs_1.ismultiply(D) && defs_1.isNumericAtom(defs_1.cadr(D)) ? abs_1.absval(defs_1.cadr(D)) : defs_1.Constants.one;
    const root = multiply_1.multiply(power_1.power(content, bignum_1.rational(1, 2)), power_1.power(multiply_1.divide(D, content), bignum_1.rational(1, 2)));
    const [r1, r2] = [multiply_1.negate(root), root].map((r) => simplify_1.simplify(multiply_1.divide(add_1.subtract(r, B), multiply_1.multiply(bignum_1.integer(2), A))));
    if (sign.zero && !(outside && strict)) {
        return outside ? defs_1.Constants.one : strict ? defs_1.Constants.zero : list_1.makeList(symbol_1.symbol(defs_1.TESTEQ), x, r1);
    }
    const [less, greater] = strict ? [defs_1.TESTLT, defs_1.TESTGT] : [defs_1.TESTLE, defs_1.TESTGE];
    return outside
        ? list_1.makeList(symbol_1.symbol(defs_1.OR), list_1.makeList(symbol_1.symbol(less), x, r1), list_1.makeList(symbol_1.symbol(greater), x, r2))
        : list_1.makeList(symbol_1.symbol(defs_1.AND), list_1.makeList(symbol_1.symbol(greater), x, r1), list_1.makeList(symbol_1.symbol(less), x, r2));
}
// E = 0 where abs, max or piecewise make E vanish on whole intervals, as a
// condition: max(x,1) = 1 for x <= 1. undefined when there is none, when E is
// 0 everywhere and when a single solution has no place on the line.
function solveIntervals(E, x) {
    const line = piecewise_1.piecesOfLine(E, x);
    const flat = (line ? line.pieces : []).filter(({ forms }) => forms.length === 1 && is_1.isZeroAtomOrTensor(simplify_1.simplify(forms[0])));
    const points = flat.length ? solve_transcendental_1.solveCases(E, x, 0, true) : undefined;
    if (!points || points.some((p) => Number.isNaN(toNumber(p)))) {
        return undefined;
    }
    const pts = sortedCuts([{ zeros: points, others: line.cuts }]);
    const holdsAt = (v) => !assume_1.violatesAssumptions(v, x) &&
        (isAmong(v, points) || flat.some(({ lo, hi }) => toNumber(v) > lo && toNumber(v) < hi));
    const result = joinPieces(x, pts, segmentsOfLine(pts, holdsAt));
    if (result === defs_1.Constants.zero) {
        run_1.stop(`solve: no solution satisfies the assumptions about ${x}`);
    }
    return result === defs_1.Constants.one ? undefined : result;
}
exports.solveIntervals = solveIntervals;
// E = 0 for a polynomial E in one floor(g), ceiling(g), round(g) or sgn(g):
// the x where g lies in the interval of each root. undefined: other shape.
function solveStep(E, x) {
    const ks = solve_transcendental_1.kernels(E, x);
    const k = ks[0];
    const u = symbol_1.usr_symbol('solve_u');
    const half = bignum_1.rational(1, 2);
    // c -> [lower bound, its relation, upper bound, its relation]
    const bounds = {
        [defs_1.FLOOR]: (c) => [c, defs_1.TESTGE, add_1.add(c, defs_1.Constants.one), defs_1.TESTLT],
        [defs_1.CEILING]: (c) => [add_1.subtract(c, defs_1.Constants.one), defs_1.TESTGT, c, defs_1.TESTLE],
        // round(5/2) = 3, round(-5/2) = -2
        [defs_1.ROUND]: (c) => [add_1.subtract(c, half), defs_1.TESTGE, add_1.add(c, half), defs_1.TESTLT]
    };
    const isSgn = ks.length === 1 && defs_1.car(k) === symbol_1.symbol(defs_1.SGN);
    const name = Object.keys(bounds).find((f) => ks.length === 1 && defs_1.car(k) === symbol_1.symbol(f));
    if (!isSgn && name === undefined) {
        return undefined;
    }
    const Eu = subst_1.subst(E, k, u);
    if (find_1.Find(Eu, x) || !is_1.ispolyexpandedform(Eu, u) || assume_1.hasSymbol(eval_1.Eval(subst_1.subst(Eu, u, half)))) {
        return undefined;
    }
    const g = defs_1.cadr(k);
    const pieces = solve_transcendental_1.exactRoots(Eu, u)
        .filter(is_1.isinteger)
        .map((c) => {
        if (isSgn) {
            const op = is_1.isZeroAtomOrTensor(c) ? defs_1.TESTEQ : toNumber(c) > 0 ? defs_1.TESTGT : defs_1.TESTLT;
            return Math.abs(toNumber(c)) > 1
                ? defs_1.Constants.zero
                : op === defs_1.TESTEQ
                    ? solveInequalities([list_1.makeList(symbol_1.symbol(defs_1.TESTLE), g, c), list_1.makeList(symbol_1.symbol(defs_1.TESTGE), g, c)], x)
                    : solveInequality(list_1.makeList(symbol_1.symbol(op), g, defs_1.Constants.zero), x);
        }
        const [lo, above, hi, below] = bounds[name](c);
        return solveInequalities([list_1.makeList(symbol_1.symbol(above), g, lo), list_1.makeList(symbol_1.symbol(below), g, hi)], x);
    })
        .filter((p) => p !== defs_1.Constants.zero);
    if (pieces.length === 0) {
        run_1.stop('solve: no solution');
    }
    return pieces.length === 1 ? pieces[0] : eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.OR), ...pieces));
}
exports.solveStep = solveStep;
// The condition for the run of segments a..b: even indices are open
// intervals (2*j is the one below pts[j]), odd indices 2*j+1 are pts[j].
function piece(x, pts, a, b) {
    const conds = [];
    if (a % 2 === 1) {
        conds.push(list_1.makeList(symbol_1.symbol(defs_1.TESTGE), x, pts[(a - 1) / 2]));
    }
    else if (a > 0) {
        conds.push(list_1.makeList(symbol_1.symbol(defs_1.TESTGT), x, pts[a / 2 - 1]));
    }
    if (b % 2 === 1) {
        if (a === b) {
            return list_1.makeList(symbol_1.symbol(defs_1.TESTEQ), x, pts[(b - 1) / 2]);
        }
        conds.push(list_1.makeList(symbol_1.symbol(defs_1.TESTLE), x, pts[(b - 1) / 2]));
    }
    else if (b / 2 < pts.length) {
        conds.push(list_1.makeList(symbol_1.symbol(defs_1.TESTLT), x, pts[b / 2]));
    }
    if (conds.length === 0) {
        return defs_1.Constants.one;
    }
    return conds.length === 1 ? conds[0] : list_1.makeList(symbol_1.symbol(defs_1.AND), ...conds);
}
// true/false when v op 0 evaluates to 1/0, undefined when it cannot be
// decided (symbols), false when evaluating it fails (a pole)
function truth(op, v) {
    try {
        const r = eval_1.Eval(list_1.makeList(op, v, defs_1.Constants.zero));
        if (is_1.isone(r)) {
            return true;
        }
        return defs_1.isrational(r) || defs_1.isdouble(r) ? false : undefined;
    }
    catch (e) {
        return false;
    }
}
function toNumber(p) {
    const f = float_1.zzfloat(p);
    return defs_1.isdouble(f) ? f.d : NaN;
}
// The real roots of p in x as exact values; a root with other symbols in it
// has no place on the line and stops.
function realRoots(p, x, solver = (E) => solve_transcendental_1.solveEquation(E, x)) {
    if (!find_1.Find(p, x)) {
        return [];
    }
    let sols;
    try {
        sols = solver(p);
    }
    catch (e) {
        run_1.stop('solve: cannot solve the inequality for ' + x);
    }
    return sols.filter((s) => {
        // the copy 0 stands for a family
        const f = float_1.zzfloat(subst_1.subst(s, copies(), defs_1.Constants.zero));
        if (defs_1.isdouble(f)) {
            return true;
        }
        if (!find_1.Find(f, x) && isNumberLike(f)) {
            return false; // complex
        }
        return run_1.stop('solve: inequalities with parameters are not supported');
    });
}
// a number after zzfloat: doubles combined by operators (complex values
// keep the (-1)^(1/2) of i), nothing symbolic
function isNumberLike(p) {
    return defs_1.isNumericAtom(p) || (defs_1.iscons(p) && p.tail().every(isNumberLike));
}
function isTrig(p) {
    return [defs_1.SIN, defs_1.COS, defs_1.TAN].some((f) => defs_1.car(p) === symbol_1.symbol(f));
}
function withoutTrig(p) {
    return isTrig(p) ? defs_1.Constants.one : defs_1.iscons(p) ? list_1.makeList(...[...p].map(withoutTrig)) : p;
}
function hasTrig(p, x) {
    return (defs_1.iscons(p) && ((isTrig(p) && find_1.Find(defs_1.cadr(p), x)) || p.tail().some((el) => hasTrig(el, x))));
}
// what vanishes at the ends of the real domain: arguments of log and of even
// radicals that contain x, u-1 and u+1 for arcsin(u)
function domainArgs(p, x, acc = []) {
    if (!defs_1.iscons(p)) {
        return acc;
    }
    if (defs_1.car(p) === symbol_1.symbol(defs_1.LOG) && find_1.Find(defs_1.cadr(p), x)) {
        acc.push(defs_1.cadr(p));
    }
    const [arg, one] = [defs_1.cadr(p), defs_1.Constants.one];
    if (find_1.Find(arg, x) && [defs_1.ARCSIN, defs_1.ARCCOS, defs_1.ARCTANH].some((f) => defs_1.car(p) === symbol_1.symbol(f))) {
        acc.push(add_1.subtract(arg, one), add_1.add(arg, one));
    }
    if (find_1.Find(arg, x) && defs_1.car(p) === symbol_1.symbol(defs_1.ARCCOSH)) {
        acc.push(add_1.subtract(arg, one));
    }
    const e = defs_1.caddr(p);
    if (defs_1.ispower(p) &&
        find_1.Find(defs_1.cadr(p), x) &&
        defs_1.isrational(e) &&
        !is_1.isinteger(e) &&
        e.b.isEven()) {
        acc.push(defs_1.cadr(p));
    }
    p.tail().forEach((el) => domainArgs(el, x, acc));
    return acc;
}
exports.domainArgs = domainArgs;
