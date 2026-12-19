"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.extremumCases = exports.extremaBranches = exports.extremaAsAbs = exports.extremaAsCases = exports.hasExtremum = exports.isExtremum = exports.Eval_aspiecewise = exports.casesIntegral = exports.piecewiseIntegral = exports.piecewiseDefint = exports.piecesOfLine = exports.resolvePiecewiseAll = exports.resolvePiecewise = exports.openCondition = exports.activeBranch = exports.mapPiecewise = exports.mapPiecewiseValues = exports.Eval_piecewise = exports.hasPiecewise = exports.isPiecewise = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const abs_1 = require("./abs");
const denominator_1 = require("./denominator");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const float_1 = require("./float");
const fourier_1 = require("./fourier");
const integral_1 = require("./integral");
const is_1 = require("./is");
const limit_1 = require("./limit");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const rationalize_1 = require("./rationalize");
const solve_inequality_1 = require("./solve_inequality");
const subst_1 = require("./subst");
/* piecewise =====================================================================

Parameters
----------
value1, condition1, value2, condition2, ..., [default]

General description
-------------------
A function defined by cases. The conditions are tested in order: the first
true one selects its value, a false one drops its branch, an undecided one
keeps the branch symbolic. A trailing unpaired argument is the value
otherwise. The values of branches that are not taken are not evaluated.

*/
const NAME = 'piecewise';
const USAGE = 'value1, condition1, ..., [default]';
// a call of the builtin, not of a function the user bound to the name
function isPiecewise(p) {
    const head = defs_1.car(p);
    return defs_1.iscons(p) && defs_1.issymbol(head) && head.printname === NAME && symbol_1.get_binding(head) === head;
}
exports.isPiecewise = isPiecewise;
function hasPiecewise(p) {
    return defs_1.iscons(p) && (isPiecewise(p) || p.tail().some(hasPiecewise));
}
exports.hasPiecewise = hasPiecewise;
function branches(p) {
    const args = defs_1.iscons(p) ? p.tail() : [];
    const pairs = [];
    for (let i = 0; i + 1 < args.length; i += 2) {
        pairs.push([args[i], args[i + 1]]);
    }
    return { pairs, otherwise: args.length % 2 ? args[args.length - 1] : undefined };
}
// the last branches with the same value as otherwise need no condition
function build(pairs, otherwise) {
    while (otherwise !== undefined && pairs.length && misc_1.equal(pairs[pairs.length - 1][0], otherwise)) {
        pairs = pairs.slice(0, -1);
    }
    if (otherwise !== undefined && pairs.length === 0) {
        return otherwise;
    }
    const args = [].concat(...pairs);
    return list_1.makeList(symbol_1.usr_symbol(NAME), ...args, ...(otherwise === undefined ? [] : [otherwise]));
}
function Eval_piecewise(p1) {
    const { pairs, otherwise } = branches(p1);
    if (pairs.length === 0 && otherwise === undefined) {
        run_1.stop(`piecewise: expected ${USAGE}`);
    }
    const kept = [];
    for (const [value, condition] of pairs) {
        const c = evalCondition(condition);
        if (!defs_1.isNumericAtom(c)) {
            kept.push([eval_1.Eval(value), c]);
        }
        else if (!is_1.isZeroAtomOrTensor(c)) {
            return build(kept, eval_1.Eval(value)); // true: the value otherwise
        }
    }
    if (kept.length === 0 && otherwise === undefined) {
        run_1.stop('piecewise: no condition holds and there is no default value');
    }
    return build(kept, otherwise === undefined ? undefined : eval_1.Eval(otherwise));
}
exports.Eval_piecewise = Eval_piecewise;
const isRelation = (p) => [defs_1.TESTLT, defs_1.TESTLE, defs_1.TESTGT, defs_1.TESTGE, defs_1.TESTEQ].some((r) => defs_1.car(p) === symbol_1.symbol(r));
// 1, 0 or the condition as the evaluator leaves it: comparisons cancel,
// and/or/not join their bounds and lose their decided parts
// (logic_simplify.ts). What cannot be a condition stops: 2, x+1, -x
function evalCondition(c) {
    const v = eval_1.Eval(c);
    if (defs_1.iscons(v) && !misc_1.equal(v, c) && (isRelation(v) || [defs_1.AND, defs_1.OR, defs_1.NOT].some((h) => defs_1.car(v) === symbol_1.symbol(h)))) {
        return evalCondition(v); // a symbol bound to a condition
    }
    const bad = defs_1.isNumericAtom(v)
        ? !is_1.isZeroAtomOrTensor(v) && !is_1.isplusone(v)
        : defs_1.istensor(v) || defs_1.isstr(v) || defs_1.isadd(v) || defs_1.ismultiply(v) || defs_1.ispower(v);
    if (bad) {
        run_1.stop(`piecewise: ${v} is not a condition, the arguments are ${USAGE}`);
    }
    return v;
}
// f applied to the value of every branch, conditions kept
function mapPiecewiseValues(p, f) {
    const { pairs, otherwise } = branches(p);
    return build(pairs.map(([v, c]) => [f(v), c]), otherwise === undefined ? undefined : f(otherwise));
}
exports.mapPiecewiseValues = mapPiecewiseValues;
// mapPiecewiseValues on every piecewise inside p
function mapPiecewise(p, f) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    if (isPiecewise(p)) {
        return mapPiecewiseValues(p, f);
    }
    return list_1.makeList(defs_1.car(p), ...p.tail().map((q) => mapPiecewise(q, f)));
}
exports.mapPiecewise = mapPiecewise;
// the (unevaluated) value of the branch that holds at X = at, undefined
// when a condition is undecided there or no branch holds
function activeBranch(p, X, at) {
    const { pairs, otherwise } = branches(p);
    for (const [value, condition] of pairs) {
        const c = truthAt(condition, X, at);
        if (c === undefined) {
            return undefined;
        }
        if (c) {
            return value;
        }
    }
    return otherwise;
}
exports.activeBranch = activeBranch;
function truthAt(condition, X, at) {
    const c = evalCondition(subst_1.subst(condition, X, at));
    return defs_1.isNumericAtom(c) ? !is_1.isZeroAtomOrTensor(c) : undefined;
}
// the first condition left open in p
function openCondition(p) {
    if (!defs_1.iscons(p)) {
        return undefined;
    }
    return isPiecewise(p)
        ? defs_1.caddr(p)
        : p.tail().reduce((found, q) => found || openCondition(q), undefined);
}
exports.openCondition = openCondition;
// p with every piecewise replaced by its branch at X = at
function resolvePiecewise(p, X, at) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    if (isPiecewise(p)) {
        const branch = activeBranch(p, X, at);
        return branch === undefined ? undefined : resolvePiecewise(branch, X, at);
    }
    const parts = p.tail().map((q) => resolvePiecewise(q, X, at));
    return parts.some((q) => q === undefined) ? undefined : list_1.makeList(defs_1.car(p), ...parts);
}
exports.resolvePiecewise = resolvePiecewise;
// p with every piecewise replaced by the branch whose condition decide()
// calls true first, for each condition it cannot tell (undefined) both
// ways: the list of candidates, undefined when there are more than 16
function resolvePiecewiseAll(p, decide) {
    const MAX = 16;
    if (!defs_1.iscons(p)) {
        return [p];
    }
    if (isPiecewise(p)) {
        const { pairs, otherwise } = branches(p);
        const out = [];
        for (const [value, condition] of pairs) {
            const c = decide(condition);
            if (c === false) {
                continue;
            }
            const vs = resolvePiecewiseAll(value, decide);
            if (vs === undefined || out.push(...vs) > MAX) {
                return undefined;
            }
            if (c) {
                return out;
            }
        }
        const vs = otherwise === undefined ? [] : resolvePiecewiseAll(otherwise, decide);
        return vs === undefined || out.push(...vs) > MAX ? undefined : out;
    }
    let out = [[]];
    for (const q of p.tail()) {
        const vs = resolvePiecewiseAll(q, decide);
        if (vs === undefined || out.length * vs.length > MAX) {
            return undefined;
        }
        out = [].concat(...out.map((args) => vs.map((v) => [...args, v])));
    }
    return out.map((args) => list_1.makeList(defs_1.car(p), ...args));
}
exports.resolvePiecewiseAll = resolvePiecewiseAll;
// The break points of the piecewise functions in p: the zeros of l-r for
// every comparison of their conditions and its poles, sorted. undefined when
// one cannot be found.
function breakPoints(p, X) {
    const cuts = [];
    const cutAt = (u) => {
        const { d } = float_1.zzfloat(u);
        if (!cuts.some((c) => c.d === d)) {
            cuts.push({ u, d });
        }
    };
    const walk = (q, inCondition) => {
        if (!defs_1.iscons(q) || !find_1.Find(q, X)) {
            return true;
        }
        if (isPiecewise(q)) {
            return q.tail().every((arg, i) => walk(arg, inCondition || i % 2 === 1));
        }
        if (!inCondition) {
            return q.tail().every((arg) => walk(arg, false));
        }
        if ([defs_1.AND, defs_1.OR, defs_1.NOT].some((h) => defs_1.car(q) === symbol_1.symbol(h))) {
            return q.tail().every((arg) => walk(arg, true));
        }
        if (!isRelation(q)) {
            return false;
        }
        const g = add_1.subtract(defs_1.cadr(q), defs_1.caddr(q));
        if (!find_1.Find(g, X)) {
            return true;
        }
        // piecewise inside: g may change its sign at a jump
        const line = hasPiecewise(g) ? piecesOfLine(g, X) : { cuts: [], pieces: [{ forms: [g] }] };
        if (!line || fourier_1.hasTrig(g, X)) {
            return false;
        }
        line.cuts.forEach(cutAt);
        // min or max inside: where any two arguments are equal
        const bs = [].concat(...line.pieces.map((p) => p.forms)).map((f) => extremaBranches(f, X));
        if (bs.some((b) => !b)) {
            return false;
        }
        for (const h of [].concat(...bs.map((b) => [...b.forms, ...b.differences]))) {
            // x-1/x changes its sign at the pole, too
            const R = rationalize_1.rationalize(h);
            for (const r of [numerator_1.numerator(R), denominator_1.denominator(R)].filter((r) => find_1.Find(r, X))) {
                const zeros = fourier_1.realZeros(r, X);
                if (zeros === null) {
                    return false;
                }
                zeros.forEach(cutAt);
            }
        }
        return true;
    };
    return walk(p, false) ? cuts.sort((a, b) => a.d - b.d) : undefined;
}
// a point inside (lo, hi), either may be infinite
function inside(lo, hi) {
    if (lo === -Infinity) {
        return hi === Infinity ? 0 : hi - 1;
    }
    return hi === Infinity ? lo + 1 : (lo + hi) / 2;
}
function pieceAt(F, X, at) {
    const G = resolvePiecewise(F, X, bignum_1.double(at));
    return G === undefined ? undefined : eval_1.Eval(G);
}
function piecesOfLine(p, X) {
    // p itself: abs(x-a) has no place on the line, but may stay in the forms
    return cutLine(asPiecewise(p), X) || cutLine(p, X);
}
exports.piecesOfLine = piecesOfLine;
function cutLine(p, X) {
    const cuts = hasPiecewise(p) ? breakPoints(p, X) : undefined;
    if (cuts === undefined) {
        return undefined;
    }
    // the ends of the real domain: log(x) has no value at 0
    for (const g of fourier_1.hasTrig(p, X) ? [] : solve_inequality_1.domainArgs(p, X)) {
        for (const u of fourier_1.realZeros(g, X) || []) {
            const { d } = float_1.zzfloat(u);
            if (!cuts.some((c) => c.d === d)) {
                cuts.push({ u, d });
            }
        }
    }
    cuts.sort((a, b) => a.d - b.d);
    const bounds = [-Infinity, ...cuts.map((c) => c.d), Infinity];
    const pieces = bounds.slice(1).map((hi, i) => {
        const at = bignum_1.double(inside(bounds[i], hi));
        let isComplex = false; // log(-1) > 0 is neither true nor false
        const forms = resolvePiecewiseAll(p, (c) => {
            const truth = truthAt(c, X, at);
            isComplex = isComplex || (truth === undefined && !assume_1.hasSymbol(eval_1.Eval(subst_1.subst(c, X, at))));
            return truth;
        });
        return { lo: bounds[i], hi, forms: isComplex ? [] : forms && forms.map(eval_1.Eval), isComplex };
    });
    return pieces.every(({ forms }) => forms !== undefined)
        ? { cuts: cuts.map((c) => c.u), pieces: pieces }
        : undefined;
}
// The integral of F from A to B (a and b as numbers, infinite allowed): the
// interval is split at the break points and `definite` integrates the
// active branch on every piece. undefined when the break points or the
// branch of a piece cannot be found.
function piecewiseDefint(F, X, [A, a], [B, b], definite) {
    if (a > b) {
        const reversed = piecewiseDefint(F, X, [B, b], [A, a], definite);
        return reversed === undefined ? undefined : multiply_1.negate(reversed);
    }
    if (a === b) {
        return defs_1.Constants.zero;
    }
    const cuts = breakPoints(F, X);
    if (cuts === undefined) {
        return undefined;
    }
    const points = [{ u: A, d: a }, ...cuts.filter((c) => c.d > a && c.d < b), { u: B, d: b }];
    let total = defs_1.Constants.zero;
    for (let i = 0; i + 1 < points.length; i++) {
        const G = pieceAt(F, X, inside(points[i].d, points[i + 1].d));
        if (G === undefined) {
            return undefined;
        }
        total = add_1.add(total, definite(G, points[i].u, points[i + 1].u));
    }
    return total;
}
exports.piecewiseDefint = piecewiseDefint;
// The continuous antiderivative: the antiderivative of the active branch
// between the break points, plus the constant that joins it to the piece
// on its left, as piecewise(G0, X<c1, G1+K1, X<c2, ...). undefined when the
// break points or a branch cannot be found, or a piece has no finite limit
// at its break point (log(x) at 0).
function piecewiseIntegral(F, X) {
    const line = cutLine(F, X);
    if (line === undefined) {
        return undefined;
    }
    // log(x) < 0 beyond the real domain: nothing to integrate there
    const from = line.pieces.findIndex((p) => !p.isComplex);
    const to = line.pieces.length - [...line.pieces].reverse().findIndex((p) => !p.isComplex);
    const cuts = line.cuts.slice(from, to - 1);
    const used = line.pieces.slice(from, to);
    if (cuts.length === 0 || used.some(({ forms }) => forms.length !== 1)) {
        return undefined;
    }
    const pieces = used.map(({ forms }) => forms[0]);
    let current = integral_1.integral(pieces[0], X);
    const pairs = [];
    try {
        cuts.forEach((c, i) => {
            if (misc_1.equal(pieces[i], pieces[i + 1])) {
                return; // a single point (x==0) or the break point of another piece
            }
            pairs.push([current, list_1.makeList(symbol_1.symbol(defs_1.TESTLT), X, c)]);
            const next = integral_1.integral(pieces[i + 1], X);
            const K = add_1.subtract(limit_1.limit(current, X, c, [-1]), limit_1.limit(next, X, c, [1]));
            if (find_1.Find(K, symbol_1.symbol(defs_1.INF))) {
                throw new Error('no continuous antiderivative');
            }
            current = add_1.add(next, K);
        });
    }
    catch (e) {
        return undefined;
    }
    return build(pairs, current);
}
exports.piecewiseIntegral = piecewiseIntegral;
// abs and sgn in F as cases, undefined without any. Only where F is real, so
// abs(log(x)) has the cases log(x) < 0 and log(x) > 0.
function casesIntegral(F, X) {
    const P = asPiecewise(F, (a) => assume_1.isReal(a) !== false);
    return hasPiecewise(P) ? piecewiseIntegral(P, X) : undefined;
}
exports.casesIntegral = casesIntegral;
// aspiecewise(expr): abs, sgn of real arguments and min, max written as cases
function Eval_aspiecewise(p1) {
    misc_1.checkArgCount(p1, 1);
    return eval_1.Eval(asPiecewise(eval_1.Eval(defs_1.cadr(p1))));
}
exports.Eval_aspiecewise = Eval_aspiecewise;
function asPiecewise(p, real = (a) => assume_1.isReal(a) === true) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    if (isPiecewise(p)) {
        return mapPiecewiseValues(p, (v) => asPiecewise(v, real));
    }
    const args = p.tail().map((q) => asPiecewise(q, real));
    const [a] = args;
    const cases = (...list) => list_1.makeList(symbol_1.usr_symbol(NAME), ...list);
    const rel = (name, l, r) => list_1.makeList(symbol_1.symbol(name), l, r);
    const { zero, one, negOne } = defs_1.Constants;
    if (args.length === 1 && real(a)) {
        if (defs_1.car(p) === symbol_1.symbol(defs_1.ABS)) {
            return cases(multiply_1.negate(a), rel(defs_1.TESTLT, a, zero), a);
        }
        if (defs_1.car(p) === symbol_1.symbol(defs_1.SGN)) {
            return cases(negOne, rel(defs_1.TESTLT, a, zero), zero, rel(defs_1.TESTEQ, a, zero), one);
        }
    }
    const q = list_1.makeList(defs_1.car(p), ...args);
    return exports.isExtremum(p) ? extremumCases(q) : q;
}
const isExtremum = (p) => defs_1.car(p) === symbol_1.symbol(defs_1.MIN) || defs_1.car(p) === symbol_1.symbol(defs_1.MAX);
exports.isExtremum = isExtremum;
// a min or max of X
function hasExtremum(p, X) {
    return defs_1.iscons(p) && find_1.Find(p, X) && (exports.isExtremum(p) || p.tail().some((q) => hasExtremum(q, X)));
}
exports.hasExtremum = hasExtremum;
// f on every min and max of X inside p, the inner ones first
function mapExtrema(p, X, f) {
    if (!hasExtremum(p, X)) {
        return p;
    }
    const q = list_1.makeList(defs_1.car(p), ...p.tail().map((el) => mapExtrema(el, X, f)));
    return exports.isExtremum(p) ? f(q) : q;
}
// the outer ones first: the conditions keep the min and max inside them
function extremaAsCases(p, X) {
    const cases = (q) => {
        if (!hasExtremum(q, X)) {
            return q;
        }
        return exports.isExtremum(q) ? mapPiecewiseValues(extremumCases(q), cases) : list_1.makeList(defs_1.car(q), ...q.tail().map(cases));
    };
    return eval_1.Eval(cases(p));
}
exports.extremaAsCases = extremaAsCases;
// max(a,b) = (a+b+abs(a-b))/2, for what has rules for abs but not for cases
function extremaAsAbs(p, X) {
    const pair = (sign) => (a, b) => multiply_1.multiply(bignum_1.rational(1, 2), add_1.add(add_1.add(a, b), multiply_1.multiply(sign, abs_1.absval(add_1.subtract(a, b)))));
    return eval_1.Eval(mapExtrema(p, X, (q) => q.tail().map(eval_1.Eval).reduce(pair(defs_1.car(q) === symbol_1.symbol(defs_1.MAX) ? defs_1.Constants.one : defs_1.Constants.negOne))));
}
exports.extremaAsAbs = extremaAsAbs;
// p with every argument in place of its min or max of X, in all combinations,
// and the differences that decide between them. undefined for more than 64.
function extremaBranches(p, X) {
    let forms = [p];
    const differences = [];
    while (forms.some((f) => hasExtremum(f, X))) {
        const next = [];
        for (const f of forms) {
            let inner;
            mapExtrema(f, X, (q) => (inner = inner || q)); // has no min or max of X inside
            const args = inner ? inner.tail() : [];
            next.push(...(inner ? args.map((a) => eval_1.Eval(subst_1.subst(f, inner, a))) : [f]));
            args.forEach((a, i) => args.slice(0, i).forEach((b) => differences.push(add_1.subtract(a, b))));
        }
        forms = next.filter((f, i) => next.findIndex((g) => misc_1.equal(f, g)) === i);
        if (forms.length > 64) {
            return undefined;
        }
    }
    return { forms, differences: differences.filter((d) => find_1.Find(d, X)) };
}
exports.extremaBranches = extremaBranches;
// min(a,b,...) or max(a,b,...): every argument against the later ones is
// enough, an earlier one that wins was taken before
function extremumCases(p) {
    const args = p.tail();
    const relation = symbol_1.symbol(defs_1.car(p) === symbol_1.symbol(defs_1.MIN) ? defs_1.TESTLE : defs_1.TESTGE);
    const cases = args.slice(0, -1).map((a, i) => {
        const wins = args.slice(i + 1).map((b) => list_1.makeList(relation, a, b));
        return [a, wins.length > 1 ? list_1.makeList(symbol_1.symbol(defs_1.AND), ...wins) : wins[0]];
    });
    return list_1.makeList(symbol_1.usr_symbol(NAME), ...[].concat(...cases), args[args.length - 1]);
}
exports.extremumCases = extremumCases;
