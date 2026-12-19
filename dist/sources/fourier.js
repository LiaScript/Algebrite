"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fourier = exports.Eval_invfourier = exports.Eval_fourier = exports.Eval_fourierseries = exports.Eval_fouriercoeff = exports.integrate = exports.pieces = exports.hasTrig = exports.realZeros = exports.zeros = exports.steps = exports.argumentsOf = exports.kinks = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const at_1 = require("./at");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const denominator_1 = require("./denominator");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const expand_1 = require("./expand");
const factorial_1 = require("./factorial");
const float_1 = require("./float");
const gamma_1 = require("./gamma");
const imag_1 = require("./imag");
const integral_heuristic_1 = require("./integral_heuristic");
const integral_1 = require("./integral");
const is_1 = require("./is");
const laplace_1 = require("./laplace");
const limit_1 = require("./limit");
const list_1 = require("./list");
const misc_1 = require("./misc");
const mod_1 = require("./mod");
const multiply_1 = require("./multiply");
const piecewise_1 = require("./piecewise");
const power_1 = require("./power");
const numerator_1 = require("./numerator");
const quartic_power_1 = require("./quartic_power");
const rationalize_1 = require("./rationalize");
const real_1 = require("./real");
const roots_1 = require("./roots");
const scan_1 = require("./scan");
const simplify_1 = require("./simplify");
const solve_inequality_1 = require("./solve_inequality");
const solve_transcendental_1 = require("./solve_transcendental");
const subst_1 = require("./subst");
const taylor_1 = require("./taylor");
// Fourier series and Fourier transform.
//
//   fouriercoeff(f,x,k[,P])   [a_k, b_k]
//   fourierseries(f,x,n[,P])  a_0/2 + sum_{k=1..n} a_k cos(k pi x/L) + b_k sin(k pi x/L)
// with a_k = 1/L integral_a^b f cos(k pi x/L) dx, b_k the same with sin. The
// period P is [-pi,pi] when left out, a half period L for [-L,L], or an
// interval [a,b] with L = (b-a)/2. With an integer symbol k, k >= 0, an index
// where the general formula fails comes first in a piecewise, but for k = 0
// when the formula has a pole there.
//
//   fourier(f,x,w)    = integral_{-inf}^{inf} f(x) exp(-i w x) dx
//   invfourier(F,w,x) = 1/(2 pi) integral_{-inf}^{inf} F(w) exp(i w x) dw
// (no factor 1/sqrt(2 pi)). Table based like laplace; what no rule covers
// returns the call unevaluated.
const FOURIER = 'fourier';
const INVFOURIER = 'invfourier';
const call = (name, ...xs) => eval_1.Eval(list_1.makeList(symbol_1.symbol(name), ...xs));
const factors = (p) => (defs_1.ismultiply(p) ? p.tail() : [p]);
const terms = (p) => (defs_1.isadd(p) ? p.tail() : [p]);
const product = (ps) => ps.reduce(multiply_1.multiply, defs_1.Constants.one);
const sum = (ps) => ps.reduce(add_1.add, defs_1.Constants.zero);
const isexp = (p) => defs_1.car(p) === symbol_1.symbol(defs_1.POWER) && defs_1.cadr(p) === symbol_1.symbol(defs_1.E);
const isfn = (p, name) => defs_1.iscons(p) && defs_1.car(p) === symbol_1.symbol(name);
const pi = () => symbol_1.symbol(defs_1.PI);
const i = () => defs_1.Constants.imaginaryunit;
const minusInf = () => multiply_1.negate(symbol_1.symbol(defs_1.INF));
const isInf = (p) => p === symbol_1.symbol(defs_1.INF);
const isMinusInf = (p) => misc_1.equal(p, minusInf());
// 1, 0, -1, or undefined when neither the value nor the assumptions tell
function sign3(p) {
    const d = float_1.zzfloat(p);
    if (defs_1.isdouble(d)) {
        return Math.sign(d.d);
    }
    return assume_1.isPositive(p) ? 1 : assume_1.isNegative(p) ? -1 : is_1.isZeroAtomOrTensor(p) ? 0 : undefined;
}
// ------------------------------------------------- pieces between the kinks
// the arguments u of every abs(u) and sgn(u) that depends on x
function kinks(p, x) {
    return argumentsOf([defs_1.ABS, defs_1.SGN], p, x);
}
exports.kinks = kinks;
function argumentsOf(names, p, x, found = []) {
    if (defs_1.iscons(p)) {
        if (names.some((name) => isfn(p, name)) && find_1.Find(defs_1.cadr(p), x) && !found.some((u) => misc_1.equal(u, defs_1.cadr(p)))) {
            found.push(defs_1.cadr(p));
        }
        for (let q = p; defs_1.iscons(q); q = defs_1.cdr(q)) {
            argumentsOf(names, defs_1.car(q), x, found);
        }
    }
    return found;
}
exports.argumentsOf = argumentsOf;
// the calls floor(u), ceiling(u), round(u) that depend on x
function steps(p, x, found = []) {
    if (defs_1.iscons(p)) {
        if ([defs_1.FLOOR, defs_1.CEILING, defs_1.ROUND].some((f) => isfn(p, f)) &&
            find_1.Find(defs_1.cadr(p), x) &&
            !found.some((u) => misc_1.equal(u, p))) {
            found.push(p);
        }
        p.tail().forEach((q) => steps(q, x, found));
    }
    return found;
}
exports.steps = steps;
const MAX_STEPS = 200;
// The points of [a,b] where floor(u), ceiling(u) or round(u) jumps: u is an
// integer, plus 1/2 for round. The range of u comes from samples; valueOnPiece
// notices what they miss.
function jumpPoints(step, x, a, b) {
    const [lo, hi] = [float_1.zzfloat(a), float_1.zzfloat(b)];
    if (!defs_1.isdouble(lo) || !defs_1.isdouble(hi) || !isFinite(hi.d - lo.d)) {
        return null;
    }
    const u = defs_1.cadr(step);
    const us = [];
    for (let k = 0; k <= 64; k++) {
        const v = float_1.zzfloat(subst_1.subst(u, x, bignum_1.double(lo.d + ((hi.d - lo.d) * k) / 64)));
        if (!defs_1.isdouble(v) || !isFinite(v.d)) {
            return null;
        }
        us.push(v.d);
    }
    const shift = isfn(step, defs_1.ROUND) ? 0.5 : 0;
    const [from, to] = [Math.ceil(Math.min(...us) - shift), Math.floor(Math.max(...us) - shift)];
    if (to - from > MAX_STEPS) {
        return null;
    }
    const points = [];
    for (let n = from; n <= to; n++) {
        const zs = zeros(eval_1.Eval(add_1.subtract(u, add_1.add(bignum_1.integer(n), shift ? bignum_1.rational(1, 2) : defs_1.Constants.zero))), x, a, b);
        if (zs === null) {
            return null;
        }
        points.push(...zs);
    }
    return points;
}
// the one value of step at the samples inside a finite piece, or null
function valueOnPiece(step, x, lo, hi) {
    const [l, h] = [float_1.zzfloat(lo), float_1.zzfloat(hi)];
    if (!defs_1.isdouble(l) || !defs_1.isdouble(h)) {
        return null;
    }
    let value = null;
    for (let k = 1; k < 16; k++) {
        const v = float_1.zzfloat(subst_1.subst(step, x, bignum_1.double(l.d + ((h.d - l.d) * k) / 16)));
        if (!defs_1.isdouble(v) || (value && !misc_1.equal(value, bignum_1.integer(v.d)))) {
            return null;
        }
        value = bignum_1.integer(v.d);
    }
    return value;
}
// The zeros of u between a and b: of a linear u, of sin/cos of a linear
// argument when everything is numeric, else the real solutions of u = 0, with
// trig functions only between numeric bounds. null: unknown.
function zeros(u, x, a, b) {
    const lin = laplace_1.linear(u, x);
    if (lin) {
        return [multiply_1.negate(multiply_1.divide(lin[1], lin[0]))];
    }
    // p*abs(v)+q with a linear v: v = q/p and v = -q/p, if -q/p > 0
    const [v] = kinks(u, x);
    const inAbs = v && laplace_1.linear(eval_1.Eval(subst_1.subst(u, list_1.makeList(symbol_1.symbol(defs_1.ABS), v), symbol_1.usr_symbol('$v'))), symbol_1.usr_symbol('$v'));
    const [vlin, r] = inAbs && !inAbs.some((p) => find_1.Find(p, x)) ? [laplace_1.linear(v, x), multiply_1.divide(inAbs[1], inAbs[0])] : [null, null];
    if (vlin && sign3(r)) {
        return sign3(r) === 1 ? [] : [r, multiply_1.negate(r)].map((at) => multiply_1.divide(add_1.subtract(at, vlin[1]), vlin[0]));
    }
    if (!isfn(u, defs_1.SIN) && !isfn(u, defs_1.COS)) {
        return hasTrig(u, x) ? solve_inequality_1.zerosBetween(u, x, a, b) : realZeros(u, x);
    }
    const inner = laplace_1.linear(defs_1.cadr(u), x);
    if (!inner) {
        return null;
    }
    const [p, q] = inner;
    // p x + q = n pi + offset
    const offset = isfn(u, defs_1.SIN) ? defs_1.Constants.zero : multiply_1.divide(pi(), bignum_1.integer(2));
    const n = (at) => {
        const d = float_1.zzfloat(multiply_1.divide(add_1.subtract(add_1.add(multiply_1.multiply(p, at), q), offset), pi()));
        return defs_1.isdouble(d) ? d.d : NaN;
    };
    const [n1, n2] = [n(a), n(b)].sort((u, v) => u - v);
    if (!(n2 - n1 < 200)) {
        return null; // not numeric, or too many pieces
    }
    const result = [];
    for (let k = Math.ceil(n1); k <= Math.floor(n2); k++) {
        result.push(multiply_1.divide(add_1.subtract(add_1.add(multiply_1.multiply(bignum_1.integer(k), pi()), offset), q), p));
    }
    return result;
}
exports.zeros = zeros;
// the real solutions of u = 0 as exact values; null when solve fails or a
// solution is neither a real number nor a complex one (other symbols)
function realZeros(u, x) {
    // floor(x)-1/2 changes its sign without a zero, mod(x,2)-1 has infinitely many
    if (steps(mod_1.modAsFloor(u, x), x).length) {
        return null;
    }
    let sols;
    try {
        sols = solve_transcendental_1.solveEquation(u, x);
    }
    catch (e) {
        return null;
    }
    const result = [];
    for (const s of sols) {
        const v = float_1.zzfloat(s);
        if (defs_1.isdouble(v)) {
            result.push(s);
        }
        else if (find_1.Find(v, x) || !isNumberLike(v)) {
            return null;
        }
    }
    return result;
}
exports.realZeros = realZeros;
function isNumberLike(p) {
    return defs_1.isNumericAtom(p) || (defs_1.iscons(p) && p.tail().every(isNumberLike));
}
function hasTrig(p, x) {
    if (!defs_1.iscons(p)) {
        return false;
    }
    if ([defs_1.SIN, defs_1.COS, defs_1.TAN].some((f) => defs_1.car(p) === symbol_1.symbol(f)) && find_1.Find(defs_1.cadr(p), x)) {
        return true;
    }
    return p.tail().some((q) => hasTrig(q, x));
}
exports.hasTrig = hasTrig;
// f on [a,b] split at the kinks and jumps, with abs(u) and sgn(u) replaced by
// the sign of u and floor(u), ... by their value on each piece. null when a position or a sign is unknown.
function pieces(f, x, a, b) {
    // sgn(1-abs(x)) before abs(x): putting the sign of x in changes it
    const us = kinks(f, x).sort((u, v) => `${v}`.length - `${u}`.length);
    const ss = steps(f, x);
    const less = (p, q) => (isMinusInf(p) || isInf(q) ? 1 : sign3(add_1.subtract(q, p)));
    let points = [];
    for (const u of [...us, ...ss]) {
        const zs = ss.includes(u) ? jumpPoints(u, x, a, b) : zeros(u, x, a, b);
        if (zs === null) {
            return null;
        }
        for (const z of zs) {
            const [above, below] = [less(a, z), less(z, b)];
            if (above === undefined || below === undefined) {
                return null;
            }
            if (above === 1 && below === 1 && !points.some((p) => misc_1.equal(p, z))) {
                points.push(z);
            }
        }
    }
    if (points.length > 1) {
        let ordered = true;
        points.sort((p, q) => {
            const s = sign3(add_1.subtract(p, q));
            ordered = ordered && s !== undefined;
            return s || 0;
        });
        if (!ordered) {
            return null;
        }
    }
    const bounds = [a, ...points, b];
    const result = [];
    for (let k = 0; k + 1 < bounds.length; k++) {
        const [lo, hi] = [bounds[k], bounds[k + 1]];
        const mid = isMinusInf(lo)
            ? isInf(hi)
                ? defs_1.Constants.zero
                : add_1.subtract(hi, defs_1.Constants.one)
            : isInf(hi)
                ? add_1.add(lo, defs_1.Constants.one)
                : multiply_1.divide(add_1.add(lo, hi), bignum_1.integer(2));
        let g = f;
        for (const u of us) {
            const s = sign3(eval_1.Eval(subst_1.subst(u, x, mid)));
            if (!s || !keepsSign(u, x, lo, hi, s)) {
                return null;
            }
            g = subst_1.subst(g, list_1.makeList(symbol_1.symbol(defs_1.ABS), u), multiply_1.multiply(bignum_1.integer(s), u));
            g = subst_1.subst(g, list_1.makeList(symbol_1.symbol(defs_1.SGN), u), bignum_1.integer(s));
        }
        for (const step of ss) {
            const value = valueOnPiece(step, x, lo, hi);
            if (value === null) {
                return null;
            }
            g = subst_1.subst(g, step, value);
        }
        result.push({ lo, hi, f: eval_1.Eval(g) });
    }
    return result;
}
exports.pieces = pieces;
// u has the sign s at samples inside a finite piece: catches a zero that
// solve did not report.
// shortcut: infinite pieces and zeros between the samples are not checked
function keepsSign(u, x, lo, hi, s) {
    const [l, h] = [float_1.zzfloat(lo), float_1.zzfloat(hi)];
    if (!defs_1.isdouble(l) || !defs_1.isdouble(h)) {
        return true;
    }
    for (let k = 1; k < 16; k++) {
        const v = float_1.zzfloat(subst_1.subst(u, x, bignum_1.double(l.d + ((h.d - l.d) * k) / 16)));
        if (defs_1.isdouble(v) && Math.sign(v.d) === -s) {
            return false;
        }
    }
    return true;
}
// defint, or null. integral() has no rule for sin(x)*cos(2*x): those go
// through exponentials; a result that stays complex counts only on request.
function integrate(f, x, a, b, complex = false) {
    const attempt = (g) => {
        try {
            const r = call(defs_1.DEFINT, g, x, a, b);
            return find_1.Find(r, symbol_1.symbol(defs_1.INTEGRAL)) || find_1.Find(r, symbol_1.symbol(defs_1.DEFINT)) ? null : r;
        }
        catch (e) {
            return null;
        }
    };
    const direct = attempt(f);
    if (direct) {
        return direct;
    }
    const viaExp = attempt(call(defs_1.CIRCEXP, f));
    return viaExp && (complex || !find_1.Find(viaExp, i())) ? viaExp : null;
}
exports.integrate = integrate;
// ------------------------------------------------------------------ series
function period(P) {
    const [a, b] = P === symbol_1.symbol(defs_1.NIL)
        ? [multiply_1.negate(pi()), pi()]
        : defs_1.istensor(P) && P.tensor.nelem === 2
            ? [P.tensor.elem[0], P.tensor.elem[1]]
            : [multiply_1.negate(P), P];
    if (is_1.isZeroAtomOrTensor(add_1.subtract(b, a))) {
        run_1.stop('fourierseries: the period must not be zero');
    }
    return [a, b];
}
// [a_k, b_k], or null
function coefficients(f, x, k, a, b) {
    const L = multiply_1.divide(add_1.subtract(b, a), bignum_1.integer(2));
    const ps = pieces(f, x, a, b);
    if (ps === null) {
        return null;
    }
    const arg = multiply_1.divide(multiply_1.multiply(multiply_1.multiply(k, pi()), x), L);
    const coefficient = (name) => {
        let total = defs_1.Constants.zero;
        for (const p of ps) {
            const part = integrate(multiply_1.multiply(p.f, call(name, arg)), x, p.lo, p.hi);
            if (part === null) {
                return null;
            }
            total = add_1.add(total, part);
        }
        return multiply_1.divide(total, L);
    };
    const ak = coefficient(defs_1.COS);
    const bk = ak && coefficient(defs_1.SIN);
    return bk ? [ak, bk] : null;
}
// f and x with x free, also after x=2; the rest sees the value of x
function withSeriesArgs(p1, series) {
    const [k, P] = [eval_1.Eval(defs_1.cadddr(p1)), eval_1.Eval(defs_1.caddddr(p1))];
    return symbol_1.withFreeVariables(at_1.boundToValue([defs_1.caddr(p1)]), () => series(eval_1.Eval(defs_1.cadr(p1)), eval_1.Eval(defs_1.caddr(p1)), k, P));
}
const unevaluated = (name, ...xs) => list_1.makeList(symbol_1.usr_symbol(name), ...xs.filter((p) => p !== symbol_1.symbol(defs_1.NIL)));
function Eval_fouriercoeff(p1) {
    return float_1.evalExactly((p) => withSeriesArgs(p, fouriercoeff), p1);
}
exports.Eval_fouriercoeff = Eval_fouriercoeff;
function fouriercoeff(f, x, k, P) {
    const [a, b] = period(P);
    const c = coefficients(f, x, k, a, b);
    return c
        ? scan_1.build_tensor(assume_1.isInteger(k) === true ? withSpecialIndices(c, f, x, k, a, b) : c)
        : unevaluated('fouriercoeff', f, x, k, P);
}
// cos(3*x) has a_k = 0 for every integer k but 3: sin(k*pi) = 0 also took the
// term sin(k*pi)/(k-3). Such indices are zeros of a denominator of the formula
// for real k. Each one is computed on its own, and comes first in a piecewise
// when the general formula has another value there, or none. Only k >= 0, and
// a pole at k = 0 is left to the reader: a_0 is always a case of its own.
function withSpecialIndices(c, f, x, k, a, b) {
    const n = guessSymbol(k);
    const lin = n && laplace_1.linear(k, n); // k = 2*n-1 is 3 for n = 2
    if (defs_1.isNumericAtom(k) || !lin) {
        return c;
    }
    const q = symbol_1.usr_symbol('$k');
    const real = coefficients(f, x, q, a, b);
    const special = [];
    for (const zero of real ? denominatorZeros(scan_1.build_tensor(real), q) : []) {
        if (assume_1.isInteger(zero) === true &&
            assume_1.isNegative(zero) !== true &&
            assume_1.isInteger(multiply_1.divide(add_1.subtract(zero, lin[1]), lin[0])) === true &&
            !special.some((p) => misc_1.equal(p, zero))) {
            special.push(zero);
        }
    }
    const exact = special.map((k0) => coefficients(f, x, k0, a, b));
    return c.map((general, i) => {
        const cases = [];
        special.forEach((k0, j) => {
            const at = multiply_1.divide(add_1.subtract(k0, lin[1]), lin[0]);
            if (exact[j] && !hasValue(general, n, at, exact[j][i], is_1.isZeroAtomOrTensor(k0))) {
                cases.push(exact[j][i], list_1.makeList(symbol_1.symbol(defs_1.TESTEQ), n, at));
            }
        });
        return cases.length ? eval_1.Eval(list_1.makeList(symbol_1.usr_symbol('piecewise'), ...cases, general)) : general;
    });
}
// p is the value at n = at; a pole there counts as `pole`
function hasValue(p, n, at, value, pole) {
    try {
        return is_1.isZeroAtomOrTensor(simplify_1.simplify(add_1.subtract(eval_1.Eval(subst_1.subst(p, n, at)), value)));
    }
    catch (e) {
        return pole;
    }
}
const guessSymbol = (p) => {
    const found = [];
    symbol_1.collectUserSymbols(p, found);
    return found[0];
};
// where a denominator in p is 0
function denominatorZeros(p, q) {
    if (defs_1.istensor(p)) {
        return p.tensor.elem.reduce((acc, e) => [...acc, ...denominatorZeros(e, q)], []);
    }
    if (!defs_1.iscons(p) || !find_1.Find(p, q)) {
        return [];
    }
    if (defs_1.car(p) === symbol_1.symbol(defs_1.POWER) && bignum_1.nativeInt(defs_1.caddr(p)) < 0) {
        const lin = laplace_1.linear(defs_1.cadr(p), q);
        return lin ? [multiply_1.negate(multiply_1.divide(lin[1], lin[0]))] : realZeros(defs_1.cadr(p), q) || [];
    }
    return p.tail().reduce((acc, e) => [...acc, ...denominatorZeros(e, q)], []);
}
function Eval_fourierseries(p1) {
    return float_1.evalExactly((p) => {
        const series = withSeriesArgs(p, fourierseries);
        // the sum is a function of x: Eval puts the value of x in
        return defs_1.car(series) === defs_1.car(p) ? series : eval_1.Eval(series);
    }, p1);
}
exports.Eval_fourierseries = Eval_fourierseries;
function fourierseries(f, x, N, P) {
    const [a, b] = period(P);
    const n = bignum_1.nativeInt(N);
    if (!defs_1.isNumericAtom(N)) {
        return unevaluated('fourierseries', f, x, N, P);
    }
    if (isNaN(n) || n < 0 || n > 200) {
        run_1.stop('fourierseries: the number of terms must be an integer from 0 to 200');
    }
    const L = multiply_1.divide(add_1.subtract(b, a), bignum_1.integer(2));
    let series = defs_1.Constants.zero;
    for (let k = 0; k <= n; k++) {
        const c = coefficients(f, x, bignum_1.integer(k), a, b);
        if (c === null) {
            return unevaluated('fourierseries', f, x, N, P);
        }
        const arg = multiply_1.divide(multiply_1.multiply(multiply_1.multiply(bignum_1.integer(k), pi()), x), L);
        series = add_1.add(series, k === 0
            ? multiply_1.divide(c[0], bignum_1.integer(2))
            : add_1.add(multiply_1.multiply(c[0], call(defs_1.COS, arg)), multiply_1.multiply(c[1], call(defs_1.SIN, arg))));
    }
    return series;
}
// --------------------------------------------------------------- transform
function Eval_fourier(p1) {
    const transform = (f, x, w) => {
        const F = joinSigns(fourier(f, x, w), w);
        // two shifted poles give exp(i w) - exp(-i w): a sine
        return failed(F) ? F : toTrig(F, w, true);
    };
    return float_1.evalExactly((p) => at_1.evalTransform(p, symbol_1.symbol(defs_1.SYMBOL_X), symbol_1.usr_symbol('w'), transform), p1);
}
exports.Eval_fourier = Eval_fourier;
function Eval_invfourier(p1) {
    return float_1.evalExactly((p) => at_1.evalTransform(p, symbol_1.usr_symbol('w'), symbol_1.symbol(defs_1.SYMBOL_X), invfourier), p1);
}
exports.Eval_invfourier = Eval_invfourier;
function invfourier(F, w, x) {
    // f(x) = 1/(2 pi) * (the transform of F, taken at -x)
    const y = symbol_1.usr_symbol('$y'); // the parser can't produce it
    const G = fourier(F, w, y);
    if (failed(G)) {
        return list_1.makeList(symbol_1.usr_symbol(INVFOURIER), F, w, x);
    }
    let f = eval_1.Eval(subst_1.subst(G, y, multiply_1.negate(x)));
    // sgn(-x-1) = -sgn(x+1), cosh(-x) = cosh(x)
    const odd = [defs_1.SGN, defs_1.SINH, defs_1.TANH];
    for (const u of argumentsOf([...odd, defs_1.COSH], f, x)) {
        const lin = laplace_1.linear(u, x);
        if (lin && sign3(lin[0]) === -1) {
            for (const name of odd) {
                f = subst_1.subst(f, list_1.makeList(symbol_1.symbol(name), u), multiply_1.negate(list_1.makeList(symbol_1.symbol(name), multiply_1.negate(u))));
            }
            f = subst_1.subst(f, list_1.makeList(symbol_1.symbol(defs_1.COSH), u), list_1.makeList(symbol_1.symbol(defs_1.COSH), multiply_1.negate(u)));
        }
    }
    return multiply_1.divide(joinSigns(toTrig(eval_1.Eval(f), x, true), x), multiply_1.multiply(bignum_1.integer(2), pi()));
}
// abs(w)*sgn(w) = w, sgn(w)^2 = 1, and w^n*sgn(w) = w^(n-1)*abs(w) beside
// another term with abs(w)
function joinSigns(F, w) {
    const [s, a] = [list_1.makeList(symbol_1.symbol(defs_1.SGN), w), list_1.makeList(symbol_1.symbol(defs_1.ABS), w)];
    const withAbs = terms(F).some((t) => factors(t).some((g) => misc_1.equal(g, a)));
    return sum(terms(F).map((t) => {
        const n = factors(t).find((g) => defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && misc_1.equal(defs_1.cadr(g), s) && bignum_1.nativeInt(defs_1.caddr(g)) > 1);
        if (n) {
            t = multiply_1.multiply(multiply_1.divide(t, n), bignum_1.nativeInt(defs_1.caddr(n)) % 2 ? s : defs_1.Constants.one);
        }
        const has = (p) => factors(t).some((g) => (p === w ? withAbs && xPower(g, w) > 0 : misc_1.equal(g, p)));
        const other = has(s) ? [a, w].find(has) : undefined;
        return other ? multiply_1.multiply(multiply_1.divide(multiply_1.divide(t, s), other), other === a ? w : a) : t;
    }));
}
// exp(i c x) as cos(c x) + i sin(c x): the pair of impulses of a cosine comes
// back as two exponentials. realOnly: kept only when that makes the whole real.
function toTrig(p, x, realOnly) {
    // exp(i beta x + rest) with beta != 0: [beta, rest]
    const split = (q) => {
        if (!isexp(q)) {
            return null;
        }
        const beta = sum(terms(defs_1.caddr(q)).map((t) => {
            const lin = find_1.Find(t, x) ? laplace_1.linear(t, x) : null;
            return lin ? imag_1.imag(lin[0]) : defs_1.Constants.zero;
        }));
        return is_1.isZeroAtomOrTensor(beta) ? null : [beta, add_1.subtract(defs_1.caddr(q), multiply_1.multiply(multiply_1.multiply(i(), beta), x))];
    };
    const found = [];
    const collect = (q) => {
        if (split(q)) {
            found.push(q);
        }
        else if (defs_1.iscons(q)) {
            collect(defs_1.car(q));
            q.tail().forEach(collect);
        }
    };
    collect(p);
    if (!found.length) {
        return p;
    }
    let r = p;
    for (const g of found) {
        const [beta, rest] = split(g);
        const bx = multiply_1.multiply(beta, x);
        r = subst_1.subst(r, g, multiply_1.multiply(misc_1.exponential(rest), add_1.add(call(defs_1.COS, bx), multiply_1.multiply(i(), call(defs_1.SIN, bx)))));
    }
    r = eval_1.Eval(r);
    return realOnly && find_1.Find(r, i()) ? p : r;
}
const failed = (F) => find_1.Find(F, symbol_1.usr_symbol(FOURIER));
function fourier(f, x, w) {
    if (piecewise_1.hasExtremum(f, x)) {
        const F = fourier(piecewise_1.extremaAsAbs(f, x), x, w);
        return failed(F) ? list_1.makeList(symbol_1.usr_symbol(FOURIER), f, x, w) : F;
    }
    f = sum(terms(f).map((t) => singleTrig(t, x)));
    // heaviside(1-abs(x))/x has no integral at the pole for its pieces
    if (kinks(f, x).length && terms(f).every((t) => factors(t).some((g) => isInverse(g, x)))) {
        const F = overX(multiply_1.multiply(f, x), x, w);
        if (F) {
            return F;
        }
    }
    // abs, sgn and heaviside: piece by piece, the terms of
    // heaviside(x)*exp(-x) = exp(-x)/2 + sgn(x)*exp(-x)/2 have no transform
    // of their own
    const whole = kinks(f, x).length ? termsByKinks(f, x, w) || piecewise(f, x, w) : null;
    if (whole) {
        return whole;
    }
    const results = terms(f).map((t) => term(t, x, w));
    const bad = terms(f).filter((_, k) => failed(results[k]));
    if (bad.length && kinks(sum(bad), x).length) {
        const good = sum(results.filter((r) => !failed(r)));
        const group = (bad.length > 1 && piecewise(sum(bad), x, w)) || bySteps(sum(bad), x, w);
        if (group || bad.length > 1) {
            return add_1.add(good, group || list_1.makeList(symbol_1.usr_symbol(FOURIER), sum(bad), x, w));
        }
    }
    return sum(results);
}
exports.fourier = fourier;
// sin(x)^2 as 1/2-1/2*cos(2*x); sin(x)*cos(x) has the modulation rule
function singleTrig(t, x) {
    const hasPower = factors(t).some((g) => defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && (isfn(defs_1.cadr(g), defs_1.SIN) || isfn(defs_1.cadr(g), defs_1.COS)) && find_1.Find(g, x));
    const s = hasPower ? integral_heuristic_1.trigProductToSum(t, x) : undefined;
    return s ? sum(s.terms.map((p) => multiply_1.multiply(p, product(s.others)))) : t;
}
// f = p_j between the kinks x_j and x_(j+1) is
// (p_0+p_n)/2 + sum (p_j-p_(j-1))/2*sgn(x-x_j): abs(x) = x*sgn(x)
function bySteps(f, x, w) {
    const ps = pieces(f, x, minusInf(), symbol_1.symbol(defs_1.INF));
    if (ps === null) {
        return null;
    }
    let g = add_1.add(ps[0].f, ps[ps.length - 1].f);
    for (let j = 1; j < ps.length; j++) {
        const step = list_1.makeList(symbol_1.symbol(defs_1.SGN), add_1.subtract(x, ps[j].lo));
        g = add_1.add(g, multiply_1.multiply(add_1.subtract(ps[j].f, ps[j - 1].f), step));
    }
    const F = sum(terms(multiply_1.divide(g, bignum_1.integer(2))).map((t) => term(t, x, w)));
    return failed(F) ? null : F;
}
// Terms with different kinks one group at a time, what is left without a
// transform together: exp(-abs(x))*x*cos(a*x)-exp(-abs(x-1)) cut at 0 and at 1 gives
// long integrals over [0,1] and a huge common denominator.
function termsByKinks(f, x, w) {
    const groups = new Map();
    terms(f).forEach((t) => {
        const key = kinks(t, x).map(String).sort().join();
        groups.set(key, [...(groups.get(key) || []), t]);
    });
    const ps = groups.size > 1 ? pieces(f, x, minusInf(), symbol_1.symbol(defs_1.INF)) : null;
    const bounded = ps && [ps[0], ps[ps.length - 1]].every((p) => is_1.isZeroAtomOrTensor(p.f));
    if (groups.size < 2 || bounded) {
        return null;
    }
    const transform = (ts) => kinks(sum(ts), x).length
        ? piecewise(sum(ts), x, w) || bySteps(sum(ts), x, w)
        : sum(ts.map((t) => term(t, x, w)));
    const open = []; // exp(2*x)-exp(2*x)*sgn(x)
    const results = [...groups.values()].map((ts) => {
        const F = transform(ts);
        if (F && !failed(F)) {
            return F;
        }
        const Fs = ts.map((t) => (ts.length > 1 && transform([t])) || null);
        return sum(Fs.map((G, k) => {
            if (G && !failed(G)) {
                return G;
            }
            open.push(ts[k]);
            return defs_1.Constants.zero;
        }));
    });
    if (open.length === 0) {
        return sum(results);
    }
    const rest = open.length < terms(f).length ? piecewise(sum(open), x, w) : null;
    return rest && add_1.add(sum(results), rest);
}
// One term: constants are pulled out. The result of a rule may hold an
// unevaluated fourier(...), as in i*d(fourier(f(x),x,w),w).
function term(t, x, w) {
    if (!find_1.Find(t, x)) {
        return multiply_1.multiply(multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), pi()), t), call(defs_1.DIRAC, w));
    }
    const c = product(factors(t).filter((g) => !find_1.Find(g, x)));
    const dep = factors(t).filter((g) => find_1.Find(g, x));
    const g = product(dep);
    let F = dep.length === 1 ? single(g, x, w) : null;
    if (F === null || failed(F)) {
        // a rational function: term by term over its partial fractions
        const parts = partialFractions(g, x);
        F = (parts && fourier(parts, x, w)) || F;
    }
    if (F === null || failed(F)) {
        F = productRule(dep, x, w) || F;
    }
    if (F === null || failed(F)) {
        F = overLinearFactors(dep, x, w) || F;
    }
    if (F === null || failed(F)) {
        F = gaussStep(dep, x, w) || F;
    }
    if ((F === null || failed(F)) && kinks(g, x).length) {
        F = piecewise(g, x, w) || F;
    }
    return multiply_1.multiply(c, F || list_1.makeList(symbol_1.usr_symbol(FOURIER), g, x, w));
}
// exp(-A x^2 + B x + C) sgn(a x + c): with h = (B - i w)/(2 A) the bell curve is
// sqrt(pi/A) exp(C + A h^2), the step at x0 = -c/a makes it erf(sqrt(A) (h - x0))
// times that
function gaussStep(dep, x, w) {
    const step = dep.find((g) => isfn(g, defs_1.SGN));
    const e = dep.find((g) => isexp(g));
    const lin = step && laplace_1.linear(defs_1.cadr(step), x);
    const bell = dep.length === 2 && lin && e && single(e, x, w);
    const s = bell && sign3(lin[0]);
    if (!s) {
        return null;
    }
    const d1 = derivative_1.derivative(defs_1.caddr(e), x);
    const A = multiply_1.divide(derivative_1.derivative(d1, x), bignum_1.integer(-2));
    const h = multiply_1.divide(add_1.subtract(eval_1.Eval(subst_1.subst(d1, x, defs_1.Constants.zero)), multiply_1.multiply(i(), w)), multiply_1.multiply(bignum_1.integer(2), A));
    const x0 = multiply_1.negate(multiply_1.divide(lin[1], lin[0]));
    return multiply_1.multiply(multiply_1.multiply(bignum_1.integer(s), bell), call(defs_1.ERF, multiply_1.multiply(power_1.power(A, bignum_1.rational(1, 2)), add_1.subtract(h, x0))));
}
// f = g/x as a principal value: F' = -i G, and F has opposite limits at +-inf
function overX(g, x, w) {
    const G = fourier(g, x, w);
    if (failed(G) || find_1.Find(G, symbol_1.symbol(defs_1.DIRAC))) {
        return null;
    }
    try {
        const H = integral_1.integral(G, w);
        const [L1, L2] = [symbol_1.symbol(defs_1.INF), minusInf()].map((at) => limit_1.limit(H, w, at));
        const middle = multiply_1.divide(add_1.add(L1, L2), bignum_1.integer(2));
        return [L1, L2].some((L) => find_1.Find(L, symbol_1.symbol(defs_1.INF)) || find_1.Find(L, symbol_1.symbol(defs_1.LIMIT)))
            ? null
            : multiply_1.multiply(multiply_1.negate(i()), add_1.subtract(H, middle));
    }
    catch (e) {
        run_1.check_esc_flag();
        return null; // no antiderivative, or no limit: exp(-x)*heaviside(x)/x
    }
}
const isInverse = (g, x) => defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && defs_1.cadr(g) === x && bignum_1.nativeInt(defs_1.caddr(g)) === -1;
// c/((x-r1)^m (x-r2)^n ...), the r may be complex
function overLinearFactors(dep, x, w) {
    const poles = [];
    let c = defs_1.Constants.one;
    for (const g of dep) {
        const n = defs_1.car(g) === symbol_1.symbol(defs_1.POWER) ? -bignum_1.nativeInt(defs_1.caddr(g)) : 0;
        const rs = n > 0 ? rootsOfFactor(defs_1.cadr(g), x) : null;
        if (rs === null) {
            return null;
        }
        c = multiply_1.multiply(c, power_1.power(rs[0], bignum_1.integer(n)));
        for (const r of rs.slice(1)) {
            const same = poles.find(([q]) => is_1.isZeroAtomOrTensor(simplify_1.simplify(add_1.subtract(q, r))));
            if (same) {
                same[1] += n;
            }
            else {
                poles.push([r, n]);
            }
        }
    }
    const F = overPoles(poles, x, w);
    return F && multiply_1.divide(F, c);
}
// 1/(P1^m P2^n) = (1/(P1^m P2^(n-1)) - 1/(P1^(m-1) P2^n))/(r1-r2) for P = x-r
function overPoles(poles, x, w) {
    if (poles.length === 1) {
        return reciprocal(add_1.subtract(x, poles[0][0]), poles[0][1], x, w);
    }
    const without = (k) => overPoles(poles.map(([r, n], j) => [r, j === k ? n - 1 : n]).filter(([, n]) => n > 0), x, w);
    const [F1, F2] = [without(1), without(0)];
    if (!F1 || !F2) {
        return null;
    }
    const D = add_1.subtract(poles[0][0], poles[1][0]);
    const overI = multiply_1.divide(D, i()); // i*b-i*a: 1/(b-a) without i
    return find_1.Find(overI, i())
        ? multiply_1.divide(add_1.subtract(F1, F2), D)
        : multiply_1.divide(multiply_1.divide(add_1.subtract(F1, F2), i()), overI);
}
// [c, r] or [c, r1, r2] for c (x-r), c (x-r1) (x-r2)
function rootsOfFactor(base, x) {
    const lin = laplace_1.linear(base, x);
    if (lin) {
        return [lin[0], multiply_1.negate(multiply_1.divide(lin[1], lin[0]))];
    }
    const d2 = derivative_1.derivative(derivative_1.derivative(base, x), x);
    const rs = find_1.Find(d2, x) ? [] : roots_1.rootsList(base, x);
    return rs.length === 2 ? [multiply_1.divide(d2, bignum_1.integer(2)), ...rs] : null;
}
// apart when it splits g, else null
function partialFractions(g, x) {
    try {
        const parts = expand_1.apart(g, x);
        return defs_1.isadd(parts) ? parts : null;
    }
    catch (e) {
        return null;
    }
}
// n for x or x^n (n a positive integer), else 0
function xPower(g, x) {
    if (g === x) {
        return 1;
    }
    if (defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && defs_1.cadr(g) === x) {
        const n = bignum_1.nativeInt(defs_1.caddr(g));
        return n > 0 ? n : 0;
    }
    return 0;
}
// c for exp(i c x + d) with a real c, else null
function frequency(g, x) {
    const lin = isexp(g) ? laplace_1.linear(defs_1.caddr(g), x) : null;
    if (!lin) {
        return null;
    }
    const c = multiply_1.divide(lin[0], i());
    return assume_1.isReal(c) === true ? [c, lin[1]] : null;
}
function productRule(dep, x, w) {
    const others = (k) => product(dep.filter((_, j) => j !== k));
    const shifted = (G, by) => eval_1.Eval(subst_1.subst(G, w, add_1.add(w, by)));
    // exp(i c x + d) g(x) -> exp(d) G(w - c)
    const e = dep.findIndex((g) => frequency(g, x));
    if (e >= 0) {
        const [c, d] = frequency(dep[e], x);
        return multiply_1.multiply(misc_1.exponential(d), shifted(fourier(others(e), x, w), multiply_1.negate(c)));
    }
    // cos(c x + d) g(x) -> (exp(i d) G(w - c) + exp(-i d) G(w + c))/2,
    // sin(c x + d) g(x) -> (exp(i d) G(w - c) - exp(-i d) G(w + c))/(2 i)
    const t = dep.findIndex((g) => (isfn(g, defs_1.SIN) || isfn(g, defs_1.COS)) && laplace_1.linear(defs_1.cadr(g), x) && assume_1.isReal(laplace_1.linear(defs_1.cadr(g), x)[0]) === true);
    if (t >= 0) {
        const [c, d] = laplace_1.linear(defs_1.cadr(dep[t]), x);
        const G = fourier(others(t), x, w);
        const plus = multiply_1.multiply(misc_1.exponential(multiply_1.multiply(i(), d)), shifted(G, multiply_1.negate(c)));
        const minus = multiply_1.multiply(misc_1.exponential(multiply_1.negate(multiply_1.multiply(i(), d))), shifted(G, c));
        return isfn(dep[t], defs_1.COS)
            ? multiply_1.divide(add_1.add(plus, minus), bignum_1.integer(2))
            : multiply_1.divide(add_1.subtract(plus, minus), multiply_1.multiply(bignum_1.integer(2), i()));
    }
    // x^n g(x) -> i^n d^n/dw^n G(w)
    const p = dep.findIndex((g) => xPower(g, x) > 0);
    if (p >= 0) {
        const n = xPower(dep[p], x);
        let G = fourier(others(p), x, w);
        for (let k = 0; k < n; k++) {
            const D = derivativeOfTransform(G, w);
            if (D === null) {
                return null;
            }
            G = multiply_1.multiply(i(), D);
        }
        return G;
    }
    const q = dep.findIndex((g) => isInverse(g, x));
    return q >= 0 && dep.length > 1 ? overX(others(q), x, w) : null;
}
// G' with its impulses. exp(-abs(w))/w = 1/w-sgn(w)+... has a kink at its pole,
// where the rules of derivative see no impulse: it comes from the jump of the
// part without the pole, whose own terms must agree on both sides.
function derivativeOfTransform(G, w) {
    const ats = kinksAtPoles(G, w);
    if (ats.length === 0) {
        return settleImpulses(derivative_1.derivative(G, w), w);
    }
    const [smooth, impulses] = [false, true].map((b) => sum(terms(G).filter((t) => !!find_1.Find(t, symbol_1.symbol(defs_1.DIRAC)) === b)));
    const isAt = (g) => isfn(g, defs_1.DIRAC) && ats.some((at) => is_1.isZeroAtomOrTensor(simplify_1.simplify(eval_1.Eval(subst_1.subst(defs_1.cadr(g), w, at)))));
    let D = settleImpulses(add_1.add(sum(terms(derivative_1.derivative(smooth, w)).filter((t) => !factors(t).some(isAt))), derivative_1.derivative(impulses, w)), w);
    for (const at of ats) {
        const series = [1, -1].map((side) => {
            const us = kinks(smooth, w).filter((u) => is_1.isZeroAtomOrTensor(simplify_1.simplify(eval_1.Eval(subst_1.subst(u, w, at)))));
            const oneSide = us.reduce((F, u) => {
                const lin = laplace_1.linear(u, w);
                const s = bignum_1.integer(side * ((lin && sign3(lin[0])) || NaN));
                return subst_1.subst(subst_1.subst(F, list_1.makeList(symbol_1.symbol(defs_1.ABS), u), multiply_1.multiply(s, u)), list_1.makeList(symbol_1.symbol(defs_1.SGN), u), s);
            }, smooth);
            return taylor_1.taylor(eval_1.Eval(oneSide), w, defs_1.Constants.zero, at);
        });
        const jump = simplify_1.simplify(add_1.subtract(series[0], series[1]));
        if (find_1.Find(jump, w)) {
            return null;
        }
        D = add_1.add(D, multiply_1.multiply(jump, call(defs_1.DIRAC, add_1.subtract(w, at))));
    }
    return D;
}
// where a term has abs(u) or sgn(u), u = 0, beside a factor 1/v^n that is
// infinite there
function kinksAtPoles(G, w) {
    const found = [];
    terms(G).forEach((t) => {
        const poles = factors(t).filter((g) => defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && bignum_1.nativeInt(defs_1.caddr(g)) < 0 && find_1.Find(g, w) && laplace_1.linear(defs_1.cadr(g), w));
        const rest = poles.reduce(multiply_1.divide, t);
        poles.forEach((g) => {
            const [a, b] = laplace_1.linear(defs_1.cadr(g), w);
            const at = multiply_1.negate(multiply_1.divide(b, a));
            if (kinks(rest, w).some((u) => is_1.isZeroAtomOrTensor(simplify_1.simplify(eval_1.Eval(subst_1.subst(u, w, at))))) &&
                !found.some((p) => is_1.isZeroAtomOrTensor(simplify_1.simplify(add_1.subtract(p, at))))) {
                found.push(at);
            }
        });
    });
    return found;
}
// h(w)*dirac(a*w+b) = h(-b/a)*dirac(a*w+b)
function settleImpulses(F, w) {
    return sum(terms(F).map((t) => {
        const impulse = factors(t).find((g) => isfn(g, defs_1.DIRAC) && laplace_1.linear(defs_1.cadr(g), w));
        const h = impulse && multiply_1.divide(t, impulse);
        if (!impulse || !find_1.Find(h, w)) {
            return t;
        }
        const [a, b] = laplace_1.linear(defs_1.cadr(impulse), w);
        return multiply_1.multiply(eval_1.Eval(subst_1.subst(h, w, multiply_1.negate(multiply_1.divide(b, a)))), impulse);
    }));
}
function single(g, x, w) {
    if (xPower(g, x) > 0 || frequency(g, x) || isfn(g, defs_1.SIN) || isfn(g, defs_1.COS)) {
        return productRule([g], x, w);
    }
    if (defs_1.car(g) === symbol_1.symbol(defs_1.DERIVATIVE) && defs_1.caddr(g) === x && defs_1.cadddr(g) === symbol_1.symbol(defs_1.NIL)) {
        // g' -> i w G(w)
        return multiply_1.multiply(multiply_1.multiply(i(), w), fourier(defs_1.cadr(g), x, w));
    }
    if (isexp(g)) {
        // exp(-A x^2 + B x + C), A > 0 -> sqrt(pi/A) exp(C + (B - i w)^2/(4 A)),
        // B may be complex: shift and modulation at once
        const d1 = derivative_1.derivative(defs_1.caddr(g), x);
        const d2 = derivative_1.derivative(d1, x);
        const A = multiply_1.divide(d2, bignum_1.integer(-2));
        if (find_1.Find(d2, x) || assume_1.isPositive(A) !== true) {
            return null;
        }
        const at0 = (p) => eval_1.Eval(subst_1.subst(p, x, defs_1.Constants.zero));
        const B = add_1.subtract(at0(d1), multiply_1.multiply(i(), w));
        return multiply_1.multiply(power_1.power(multiply_1.divide(pi(), A), bignum_1.rational(1, 2)), misc_1.exponential(add_1.add(at0(defs_1.caddr(g)), multiply_1.divide(multiply_1.multiply(B, B), multiply_1.multiply(bignum_1.integer(4), A)))));
    }
    const inner = [defs_1.ARCTAN, defs_1.TANH, defs_1.ERF].some((name) => isfn(g, name)) && laplace_1.linear(defs_1.cadr(g), x);
    if (inner && inner.every((p) => assume_1.isReal(p) === true)) {
        // odd about its real zero: no impulse at w = 0, so G is the transform of g'
        // over i w
        const G = fourier(derivative_1.derivative(g, x), x, w);
        return failed(G) ? null : multiply_1.divide(G, multiply_1.multiply(i(), w));
    }
    if (defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && [defs_1.COSH, defs_1.SINH, defs_1.ABS].some((name) => isfn(defs_1.cadr(g), name))) {
        return powerOfFunction(defs_1.car(defs_1.cadr(g)), defs_1.cadr(defs_1.cadr(g)), defs_1.caddr(g), x, w);
    }
    if (defs_1.car(g) === symbol_1.symbol(defs_1.POWER) && bignum_1.nativeInt(defs_1.caddr(g)) < 0) {
        return reciprocal(defs_1.cadr(g), -bignum_1.nativeInt(defs_1.caddr(g)), x, w);
    }
    const lin = (isfn(g, defs_1.DIRAC) || isfn(g, defs_1.SGN)) && laplace_1.linear(defs_1.cadr(g), x);
    if (!lin || assume_1.isReal(lin[0]) !== true) {
        return null;
    }
    // g(a x + c) = g(a (x - x0)) -> exp(-i w x0) ...
    const [a, c] = lin;
    const shift = misc_1.exponential(multiply_1.divide(multiply_1.multiply(multiply_1.multiply(i(), w), c), a));
    if (isfn(g, defs_1.DIRAC)) {
        return multiply_1.divide(shift, call(defs_1.ABS, a));
    }
    // sgn(x) -> 2/(i w), sgn(a x) = sgn(a) sgn(x)
    const s = sign3(a);
    return s ? multiply_1.multiply(multiply_1.multiply(bignum_1.integer(s), shift), multiply_1.divide(bignum_1.integer(2), multiply_1.multiply(i(), w))) : null;
}
// f(a x + c)^e: 1/cosh, 1/cosh^2, 1/sinh (principal value) and abs^e for
// -1 < e < 0
function powerOfFunction(f, arg, e, x, w) {
    const lin = laplace_1.linear(arg, x);
    if (!lin || !sign3(lin[0]) || assume_1.isReal(lin[1]) !== true) {
        return null;
    }
    const [a, c] = lin;
    const v = multiply_1.divide(w, a);
    const u = multiply_1.divide(multiply_1.multiply(pi(), v), bignum_1.integer(2));
    const n = bignum_1.nativeInt(e);
    let F;
    if (f === symbol_1.symbol(defs_1.COSH) && n === -1) {
        F = multiply_1.divide(pi(), call(defs_1.COSH, u));
    }
    else if (f === symbol_1.symbol(defs_1.COSH) && n === -2) {
        F = multiply_1.divide(multiply_1.multiply(pi(), v), call(defs_1.SINH, u));
    }
    else if (f === symbol_1.symbol(defs_1.SINH) && n === -1) {
        F = multiply_1.negate(multiply_1.multiply(multiply_1.multiply(i(), pi()), call(defs_1.TANH, u)));
    }
    else if (f === symbol_1.symbol(defs_1.ABS) && sign3(e) === -1 && sign3(add_1.add(e, defs_1.Constants.one)) === 1) {
        const p = add_1.add(e, defs_1.Constants.one);
        const k = multiply_1.multiply(bignum_1.integer(-2), call(defs_1.SIN, multiply_1.divide(multiply_1.multiply(pi(), e), bignum_1.integer(2))));
        F = multiply_1.divide(multiply_1.multiply(k, gamma_1.gamma(p)), power_1.power(call(defs_1.ABS, v), p));
    }
    else {
        return null;
    }
    return multiply_1.divide(multiply_1.multiply(F, misc_1.exponential(multiply_1.multiply(multiply_1.multiply(i(), v), c))), call(defs_1.ABS, a));
}
// 1/base^n with a polynomial base
function reciprocal(base, n, x, w) {
    const at0 = (p) => eval_1.Eval(subst_1.subst(p, x, defs_1.Constants.zero));
    const d1 = derivative_1.derivative(base, x);
    const d2 = derivative_1.derivative(d1, x);
    if (find_1.Find(d2, x)) {
        return n === 1 ? biquadratic(base, x, w) : biquadraticPower(base, n, x, w);
    }
    if (is_1.isZeroAtomOrTensor(d2)) {
        // 1/(x - x0) -> -i pi sgn(w) exp(-i w x0) for a real x0 (principal
        // value), 2 pi i exp(-i w x0) heaviside(-w) for x0 above the real axis,
        // -2 pi i exp(-i w x0) heaviside(w) below; the n-th power is the
        // (n-1)-th derivative: times (-i w)^(n-1)/(n-1)!
        const x0 = multiply_1.negate(multiply_1.divide(at0(base), d1));
        const side = sign3(imag_1.imag(x0));
        if (side === undefined || (side === 0 && assume_1.isReal(x0) !== true)) {
            return null;
        }
        const F = side === 0
            ? multiply_1.multiply(multiply_1.negate(multiply_1.multiply(i(), pi())), call(defs_1.SGN, w))
            : multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2 * side), multiply_1.multiply(i(), pi())), call('heaviside', multiply_1.multiply(bignum_1.integer(-side), w)));
        return multiply_1.divide(multiply_1.multiply(multiply_1.multiply(F, misc_1.exponential(multiply_1.negate(multiply_1.multiply(multiply_1.multiply(i(), w), x0)))), power_1.power(multiply_1.negate(multiply_1.multiply(i(), w)), bignum_1.integer(n - 1))), multiply_1.multiply(factorial_1.factorial(bignum_1.integer(n - 1)), power_1.power(d1, bignum_1.integer(n))));
    }
    // b2 ((x - h)^2 + r^2) -> pi/(b2 r) exp(-r abs(w)) exp(-i w h), r^2 > 0
    const b2 = multiply_1.divide(d2, bignum_1.integer(2));
    const h = multiply_1.negate(multiply_1.divide(at0(d1), d2));
    const r2 = add_1.subtract(multiply_1.divide(at0(base), b2), multiply_1.multiply(h, h));
    if (assume_1.isPositive(r2) === true && assume_1.isReal(h) === true) {
        const transform = (c) => {
            const r = power_1.power(c, bignum_1.rational(1, 2));
            return multiply_1.multiply(multiply_1.divide(pi(), multiply_1.multiply(power_1.power(b2, bignum_1.integer(n)), r)), misc_1.exponential(add_1.subtract(multiply_1.negate(multiply_1.multiply(r, call(defs_1.ABS, w))), multiply_1.multiply(multiply_1.multiply(i(), w), h))));
        };
        if (n === 1) {
            return transform(r2);
        }
        // d/dc (u^2 + c)^(-k) = -k (u^2 + c)^(-k-1)
        const c = symbol_1.usr_symbol('$c');
        let F = transform(c);
        for (let k = 1; k < n; k++) {
            F = multiply_1.divide(derivative_1.derivative(F, c), bignum_1.integer(-k));
        }
        return eval_1.Eval(subst_1.subst(F, c, r2));
    }
    // any other quadratic b2 (x - r1)(x - r2), also with complex coefficients:
    // 1/((x - r1)(x - r2)) = (1/(x - r1) - 1/(x - r2))/(r1 - r2)
    if (n !== 1) {
        return null;
    }
    const pole = (r, order) => reciprocal(add_1.subtract(x, r), order, x, w);
    const q = power_1.power(multiply_1.negate(r2), bignum_1.rational(1, 2));
    if (is_1.isZeroAtomOrTensor(q)) {
        const F = pole(h, 2);
        return F && multiply_1.divide(F, b2);
    }
    const [F1, F2] = [pole(add_1.add(h, q), 1), pole(add_1.subtract(h, q), 1)];
    return F1 && F2 && multiply_1.divide(add_1.subtract(F1, F2), multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), q), b2));
}
// 1/(c (x^4 + p x^2 + q2))^n, n > 1, real and even
function biquadraticPower(base, n, x, w) {
    const [c0, c1, c2, c3, c] = is_1.ispolyexpandedform(base, x) ? coeff_1.coeff(base, x) : [];
    if (!c || coeff_1.coeff(base, x).length !== 5 || ![c1, c3].every(is_1.isZeroAtomOrTensor)) {
        return null;
    }
    const v = call(defs_1.ABS, w);
    const damped = (r) => misc_1.exponential(multiply_1.negate(multiply_1.multiply(r, v)));
    const over = (u, value) => {
        const r = power_1.power(u, bignum_1.rational(1, 2));
        return assume_1.isPositive(value) === true ? multiply_1.divide(multiply_1.multiply(pi(), damped(r)), r) : null;
    };
    // the zeros +-m/2 +- i r
    const joined = (q, m, r) => {
        const arg = multiply_1.divide(multiply_1.multiply(m, v), bignum_1.integer(2));
        const wave = add_1.add(multiply_1.divide(call(defs_1.COS, arg), multiply_1.multiply(bignum_1.integer(2), r)), multiply_1.divide(call(defs_1.SIN, arg), m));
        return multiply_1.divide(multiply_1.multiply(multiply_1.multiply(pi(), damped(r)), wave), q);
    };
    const F = quartic_power_1.quarticPower(multiply_1.divide(c2, c), multiply_1.divide(c0, c), n, over, joined);
    return F && multiply_1.divide(F, power_1.power(c, bignum_1.integer(n)));
}
// 1/(c (x^4 + p x^2 + q2)): with d^2 = p^2 - 4 q2 > 0 as
// (1/(x^2 + (p-d)/2) - 1/(x^2 + (p+d)/2))/(d c), else (x^4 + 1) with
// q^2 = q2, s^2 = 2 q - p as ((x + s)/(x^2 + s x + q) - (x - s)/(x^2 - s x + q))/(2 q s c)
function biquadratic(base, x, w) {
    const [c0, c1, c2, c3, c] = coeff_1.coeff(base, x);
    if (!c || find_1.Find(c, x) || coeff_1.coeff(base, x).length !== 5 || ![c1, c3].every(is_1.isZeroAtomOrTensor)) {
        return null;
    }
    const [p, q2] = [multiply_1.divide(c2, c), multiply_1.divide(c0, c)];
    const square = multiply_1.multiply(x, x);
    const d2 = add_1.subtract(multiply_1.multiply(p, p), multiply_1.multiply(bignum_1.integer(4), q2));
    if (assume_1.isPositive(d2) === true) {
        const d = power_1.power(d2, bignum_1.rational(1, 2));
        const [F1, F2] = [add_1.subtract(p, d), add_1.add(p, d)].map((r) => reciprocal(add_1.add(square, multiply_1.divide(r, bignum_1.integer(2))), 1, x, w));
        return F1 && F2 && multiply_1.divide(add_1.subtract(F1, F2), multiply_1.multiply(d, c));
    }
    if (assume_1.isPositive(q2) !== true) {
        return null;
    }
    const q = power_1.power(q2, bignum_1.rational(1, 2));
    const s2 = add_1.subtract(multiply_1.multiply(bignum_1.integer(2), q), p);
    if (assume_1.isPositive(s2) !== true) {
        return null;
    }
    const s = power_1.power(s2, bignum_1.rational(1, 2));
    const part = (t) => {
        const F = reciprocal(add_1.add(add_1.add(square, multiply_1.multiply(t, x)), q), 1, x, w);
        return F && add_1.add(multiply_1.multiply(i(), settleImpulses(derivative_1.derivative(F, w), w)), multiply_1.multiply(t, F));
    };
    const [F1, F2] = [part(s), part(multiply_1.negate(s))];
    return F1 && F2 && multiply_1.divide(add_1.subtract(F1, F2), multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), multiply_1.multiply(q, s)), c));
}
// exponential decay for t -> inf: every term has a factor exp(B t + C) with
// Re B < 0 next to powers of t and sin/cos of real linear arguments
function decays(f, t) {
    return terms(f).every((g) => {
        const dep = factors(g).filter((h) => find_1.Find(h, t));
        const damped = dep.some((h) => {
            const lin = isexp(h) ? laplace_1.linear(defs_1.caddr(h), t) : null;
            return lin !== null && assume_1.isNegative(real_1.real(lin[0])) === true;
        });
        return (damped &&
            dep.every((h) => {
                const lin = isexp(h) || isfn(h, defs_1.SIN) || isfn(h, defs_1.COS) ? laplace_1.linear(isexp(h) ? defs_1.caddr(h) : defs_1.cadr(h), t) : null;
                return xPower(h, t) > 0 || (lin !== null && (isexp(h) || assume_1.isReal(lin[0]) === true));
            }));
    });
}
// The integral piece by piece between the kinks of abs and sgn: defint on a
// finite piece, the laplace transform at s = +-i w on a decaying infinite one.
function piecewise(f, x, w) {
    const ps = pieces(f, x, minusInf(), symbol_1.symbol(defs_1.INF));
    if (ps === null) {
        return null;
    }
    const s = symbol_1.usr_symbol('$s');
    const iw = multiply_1.multiply(i(), w);
    let total = defs_1.Constants.zero;
    // the infinite pieces: 1/(1+i w) + 1/(1-i w) only becomes 2/(1+w^2) over the
    // common denominator
    const tails = [];
    for (const p of ps) {
        if (is_1.isZeroAtomOrTensor(p.f)) {
            continue;
        }
        if (isMinusInf(p.lo) || isInf(p.hi)) {
            if (isMinusInf(p.lo) && isInf(p.hi)) {
                return null;
            }
            // x = lo + t, or x = hi - t: exp(-i w lo) L(i w), exp(-i w hi) L(-i w)
            const up = isInf(p.hi);
            const from = up ? p.lo : p.hi;
            const g = eval_1.Eval(subst_1.subst(p.f, x, up ? add_1.add(from, x) : add_1.subtract(from, x)));
            if (!decays(g, x)) {
                return null;
            }
            const L = laplace_1.laplace(g, x, s);
            if (find_1.Find(L, symbol_1.symbol(defs_1.LAPLACE))) {
                return null;
            }
            const at = (q) => eval_1.Eval(subst_1.subst(q, s, up ? iw : multiply_1.negate(iw)));
            tails.push({ L, at, shift: misc_1.exponential(multiply_1.negate(multiply_1.multiply(iw, from))) });
            continue;
        }
        const re = integrate(multiply_1.multiply(p.f, call(defs_1.COS, multiply_1.multiply(w, x))), x, p.lo, p.hi);
        const im = re && integrate(multiply_1.multiply(p.f, call(defs_1.SIN, multiply_1.multiply(w, x))), x, p.lo, p.hi);
        const part = im
            ? add_1.subtract(re, multiply_1.multiply(i(), im))
            : integrate(multiply_1.multiply(p.f, misc_1.exponential(multiply_1.negate(multiply_1.multiply(iw, x)))), x, p.lo, p.hi, true);
        if (part === null) {
            return null;
        }
        total = add_1.add(total, im ? part : toTrig(part, w, false));
    }
    // many terms with parameters: coefficients of hundreds of digits
    if (tails.length === 2 && !tails.some(({ L }) => terms(L).length > 2 && guessSymbol(subst_1.subst(L, s, defs_1.Constants.one)))) {
        const [[n1, d1], [n2, d2]] = tails.map(({ L, at, shift }) => {
            const G = rationalize_1.rationalize(L);
            return [multiply_1.multiply(shift, at(numerator_1.numerator(G))), at(denominator_1.denominator(G))];
        });
        return add_1.add(total, simplify_1.simplify(multiply_1.divide(add_1.add(multiply_1.multiply(n1, d2), multiply_1.multiply(n2, d1)), multiply_1.multiply(d1, d2))));
    }
    return add_1.add(total, sum(tails.map(({ L, at, shift }) => multiply_1.multiply(shift, at(L)))));
}
