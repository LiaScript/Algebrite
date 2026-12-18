"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.numericSeries = exports.numericDefint = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const float_1 = require("./float");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const subst_1 = require("./subst");
const TOLERANCE = 1e-11;
const MAX_CALLS = 300000;
const MAX_DEPTH = 45;
function numericDefint(p1) {
    if (!defs_1.iscons(p1) || p1.tail().length !== 4) {
        return undefined;
    }
    const [f, x, a, b] = p1.tail();
    const [lo, hi] = [bound(a), bound(b)];
    if (isNaN(lo) || isNaN(hi)) {
        return undefined;
    }
    if (lo === hi) {
        return 0;
    }
    if (lo > hi) {
        const r = integrate(f, x, b, a, hi, lo);
        return r === undefined ? undefined : -r;
    }
    return integrate(f, x, a, b, lo, hi);
}
exports.numericDefint = numericDefint;
// Value of sum(f,x,a,inf) and product(f,x,a,inf) for float(), through the
// partial sums S(N) for N = 2^m. A tail of powers of 1/N is a sum of
// geometric sequences in m, which Wynn's epsilon algorithm removes. It would
// also give a divergent series its formal value (zeta(1/2) for 1/sqrt(k)):
// the steps S(2N)-S(N) and the terms have to become smaller first.
// shortcut: no value for slow oscillation, sin(k^2)/k, and 1/(k*log(k)^2)
function numericSeries(p1, isProduct) {
    if (!defs_1.iscons(p1) || p1.tail().length !== 4) {
        return undefined;
    }
    const [f, x, a, b] = p1.tail();
    const from = bound(a);
    if (b !== symbol_1.symbol(defs_1.INF) || !Number.isInteger(from)) {
        return undefined;
    }
    const body = compile(f, x);
    let sign = 1;
    const term = (k) => {
        const v = body(k);
        if (!isProduct) {
            return v;
        }
        sign *= Math.sign(v);
        return Math.log(Math.abs(v));
    };
    const result = (s) => (isProduct ? sign * Math.exp(s) : s);
    let [sum, size, peak, quiet] = [0, 0, 0, 0];
    const sums = [];
    const peaks = []; // the largest term of each step
    const started = Date.now();
    let k = from;
    for (let m = 3; m <= MAX_DOUBLINGS; m++) {
        peak = 0;
        for (const end = from + Math.pow(2, m); k < end; k++) {
            const v = term(k);
            if (v === -Infinity && isProduct) {
                return 0;
            }
            if (!isFinite(v)) {
                return undefined;
            }
            sum += v;
            size += Math.abs(v);
            peak = Math.max(peak, Math.abs(v));
            // x^k/k!: gone before the factorial overflows
            quiet = Math.abs(v) <= 1e-18 * size ? quiet + 1 : 0;
            if (quiet === 20) {
                return result(sum);
            }
        }
        run_1.check_esc_flag();
        sums.push(sum);
        peaks.push(peak);
        // a term that only Eval can compute takes long
        if (Date.now() - started > 1000) {
            break;
        }
    }
    const n = sums.length;
    const steps = sums.slice(1).map((s, i) => Math.abs(s - sums[i]));
    const scale = Math.max(Math.abs(sum), isProduct ? 1 : 0);
    const shrinks = (v) => {
        const [first, middle, last] = [v[v.length - 5], v[v.length - 3], v[v.length - 1]];
        return middle < 0.9 * first && last < 0.9 * middle;
    };
    if (n < 9 || !shrinks(peaks)) {
        return undefined;
    }
    // the differences have died off: rounding errors only
    if (Math.max(...steps.slice(-3)) <= 1e-14 * size) {
        return result(sum);
    }
    if (shrinks(steps)) {
        const [v, w] = [epsilon(sums), epsilon(sums.slice(0, -1))];
        if (Math.abs(v - w) <= 1e-10 * scale) {
            return result(v);
        }
    }
    // erratic terms, 1/(k^3+sin(k)): the sum as it stands
    const rest = steps[steps.length - 1];
    return steps.slice(-5).every((d, i, s) => i === 0 || d < 0.6 * s[i - 1]) && rest <= 1e-9 * scale
        ? result(sum)
        : undefined;
}
exports.numericSeries = numericSeries;
const MAX_DOUBLINGS = 18;
// Wynn's epsilon algorithm: the limit of a sequence c + sum c_i*q_i^m. Of the
// columns of the table the one counts whose last two entries agree best.
function epsilon(s) {
    let [before, column] = [s.map(() => 0), s];
    let best = s[s.length - 1];
    let error = Infinity;
    for (let c = 1; column.length > 2; c++) {
        const next = column
            .slice(1)
            .map((v, i) => before[i + 1] + 1 / (v - column[i]));
        [before, column] = [column, next];
        if (!column.every(isFinite)) {
            break;
        }
        if (c % 2 === 0) {
            const d = Math.abs(column[column.length - 1] - column[column.length - 2]);
            if (d < error) {
                [best, error] = [column[column.length - 1], d];
            }
        }
    }
    return best;
}
function bound(p) {
    if (p === symbol_1.symbol(defs_1.INF)) {
        return Infinity;
    }
    if (misc_1.equal(p, multiply_1.negate(symbol_1.symbol(defs_1.INF)))) {
        return -Infinity;
    }
    const d = float_1.zzfloat(p);
    return defs_1.isdouble(d) ? d.d : NaN;
}
function integrate(f, x, a, b, lo, hi) {
    const u = symbol_1.usr_symbol('$u'); // the parser can't produce it
    const from = (p) => compile(defs_1.noFloats(() => eval_1.Eval(subst_1.subst(f, x, p))), u);
    const halves = lo === -Infinity && hi === Infinity
        ? [[from(u), Infinity], [from(multiply_1.negate(u)), Infinity]]
        : hi === Infinity
            ? [[from(add_1.add(a, u)), Infinity]]
            : lo === -Infinity
                ? [[from(add_1.subtract(b, u)), Infinity]]
                : [[from(add_1.add(a, u)), (hi - lo) / 2], [from(add_1.subtract(b, u)), (hi - lo) / 2]];
    const budget = { calls: 0 };
    let [value, size] = [0, 0];
    for (const [g, L] of halves) {
        const cuts = L === Infinity ? [0, 1, 10, 100, Infinity] : [0, L / 4, L / 2, L];
        for (let i = 1; i < cuts.length; i++) {
            const part = onPiece(g, cuts[i - 1], cuts[i], size, budget, 0);
            if (part === undefined) {
                return undefined;
            }
            value += part[0];
            size += part[1];
        }
    }
    // an odd integrand: rounding errors only
    return Math.abs(value) < 1e-14 * size ? 0 : value;
}
// [integral, integral of the absolute value] from p to q
function onPiece(g, p, q, size, // of the integral as known so far
budget, depth) {
    run_1.check_esc_flag();
    // the term of the trapezoidal sum at t
    const term = (t) => {
        budget.calls++;
        if (q === Infinity) {
            const e = Math.exp((Math.PI / 2) * Math.sinh(t));
            return g(p + e) * e * (Math.PI / 2) * Math.cosh(t);
        }
        const e = Math.exp(-Math.PI * Math.sinh(t));
        const s = 1 / (1 + e);
        return g(p + (q - p) * s) * (q - p) * s * (e / (1 + e)) * Math.PI * Math.cosh(t);
    };
    let [sum, abs] = [0, 0];
    let dead = true;
    // from t outwards in steps h until the terms have died off
    const run = (t, h) => {
        let [v, before] = [0, 0];
        for (let quiet = 0; Math.abs(t) < 6.5 && quiet < 4; t += h) {
            const next = term(t);
            if (!isFinite(next)) {
                // 0*inf or 0/0 is harmless far out, or when nothing is left there
                dead = dead && (Math.abs(t) > 3 || (abs > 0 && Math.max(v, before) <= 1e-12 * abs));
                break;
            }
            [v, before] = [Math.abs(next), v];
            sum += next;
            abs += v;
            quiet = v <= 1e-18 * abs && abs > 0 ? quiet + 1 : 0;
        }
        dead = dead && Math.max(v, before) <= 1e-9 * abs;
    };
    let h = 1 / 4;
    run(0, h);
    run(-h, -h);
    let previous = sum * h;
    for (let level = 0; level < 5; level++) {
        dead = true;
        run(h / 2, h);
        run(-h / 2, -h);
        h /= 2;
        const value = sum * h;
        const scale = Math.max(abs * h, size);
        if (dead && level > 0 && Math.abs(value - previous) <= TOLERANCE * scale) {
            return [value, abs * h];
        }
        previous = value;
    }
    // a kink or a jump, or too much oscillation
    if (q === Infinity || depth >= MAX_DEPTH || budget.calls > MAX_CALLS) {
        return undefined;
    }
    // the accuracy counts for the whole, not for a tiny piece around a jump
    const m = (p + q) / 2;
    const whole = Math.max(size, abs * h);
    const left = onPiece(g, p, m, whole, budget, depth + 1);
    const right = left && onPiece(g, m, q, whole, budget, depth + 1);
    return right && [left[0] + right[0], left[1] + right[1]];
}
// f as a function of the number x, without Eval where the operators are known:
// Eval at every point is slow, and looks for an antiderivative of an inner
// defint every time
function compile(f, x) {
    const fast = compileNode(f, x);
    // complex in between, real in the end: abs(log(-x))
    return (v) => {
        const r = fast(v);
        return isNaN(r) ? slow(f, x)(v) : r;
    };
}
const slow = (f, x) => (v) => {
    try {
        const r = float_1.zzfloat(subst_1.subst(f, x, bignum_1.double(v)));
        return defs_1.isdouble(r) ? r.d : NaN;
    }
    catch (e) {
        run_1.check_esc_flag();
        return NaN;
    }
};
// not a constant: the names are not there yet while the modules load
const oneArgument = () => [
    [defs_1.ABS, Math.abs],
    [defs_1.ARCCOS, Math.acos],
    [defs_1.ARCSIN, Math.asin],
    [defs_1.ARCTAN, Math.atan],
    [defs_1.ARCTANH, Math.atanh],
    [defs_1.COS, Math.cos],
    [defs_1.COSH, Math.cosh],
    [defs_1.LOG, Math.log],
    [defs_1.SGN, Math.sign],
    [defs_1.SIN, Math.sin],
    [defs_1.SINH, Math.sinh],
    [defs_1.TAN, Math.tan],
    [defs_1.TANH, Math.tanh]
];
function compileNode(p, x) {
    if (p === x) {
        return (v) => v;
    }
    if (!find_1.Find(p, x)) {
        const c = slow(p, x)(0);
        return () => c;
    }
    if (!defs_1.iscons(p)) {
        return () => NaN;
    }
    if (defs_1.car(p) === symbol_1.symbol(defs_1.DEFINT)) {
        return (v) => { var _a; return (_a = numericDefint(subst_1.subst(p, x, bignum_1.double(v)))) !== null && _a !== void 0 ? _a : NaN; };
    }
    const args = p.tail().map((q) => compileNode(q, x));
    if (defs_1.car(p) === symbol_1.symbol(defs_1.ADD)) {
        return (v) => args.reduce((s, g) => s + g(v), 0);
    }
    if (defs_1.car(p) === symbol_1.symbol(defs_1.MULTIPLY)) {
        return (v) => args.reduce((s, g) => s * g(v), 1);
    }
    if (defs_1.car(p) === symbol_1.symbol(defs_1.POWER)) {
        const [base, exponent] = args;
        return defs_1.cadr(p) === symbol_1.symbol(defs_1.E)
            ? (v) => Math.exp(exponent(v))
            : (v) => Math.pow(base(v), exponent(v));
    }
    const fn = args.length === 1 && oneArgument().find(([name]) => defs_1.car(p) === symbol_1.symbol(name));
    return fn ? (v) => fn[1](args[0](v)) : slow(p, x);
}
