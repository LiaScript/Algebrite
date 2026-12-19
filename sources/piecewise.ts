import {
  ABS,
  AND,
  caddr,
  cadr,
  car,
  Cons,
  Constants,
  Double,
  INF,
  iscons,
  isadd,
  isdouble,
  ismultiply,
  isNumericAtom,
  ispower,
  isstr,
  issymbol,
  istensor,
  MAX,
  MIN,
  NOT,
  OR,
  SGN,
  TESTEQ,
  TESTGE,
  TESTGT,
  TESTLE,
  TESTLT,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { stop } from '../runtime/run';
import { get_binding, symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { hasSymbol, isReal } from './assume';
import { absval } from './abs';
import { denominator } from './denominator';
import { double, rational } from './bignum';
import { Eval } from './eval';
import { zzfloat } from './float';
import { hasTrig, realZeros } from './fourier';
import { integral } from './integral';
import { isplusone, isZeroAtomOrTensor } from './is';
import { limit } from './limit';
import { makeList } from './list';
import { checkArgCount, equal } from './misc';
import { multiply, negate } from './multiply';
import { numerator } from './numerator';
import { rationalize } from './rationalize';
import { domainArgs } from './solve_inequality';
import { subst } from './subst';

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

type Branch = [value: U, condition: U];

// a call of the builtin, not of a function the user bound to the name
export function isPiecewise(p: U): boolean {
  const head = car(p);
  return iscons(p) && issymbol(head) && head.printname === NAME && get_binding(head) === head;
}

export function hasPiecewise(p: U): boolean {
  return iscons(p) && (isPiecewise(p) || p.tail().some(hasPiecewise));
}

function branches(p: U): { pairs: Branch[]; otherwise?: U } {
  const args = iscons(p) ? p.tail() : [];
  const pairs: Branch[] = [];
  for (let i = 0; i + 1 < args.length; i += 2) {
    pairs.push([args[i], args[i + 1]]);
  }
  return { pairs, otherwise: args.length % 2 ? args[args.length - 1] : undefined };
}

// the last branches with the same value as otherwise need no condition
function build(pairs: Branch[], otherwise?: U): U {
  while (otherwise !== undefined && pairs.length && equal(pairs[pairs.length - 1][0], otherwise)) {
    pairs = pairs.slice(0, -1);
  }
  if (otherwise !== undefined && pairs.length === 0) {
    return otherwise;
  }
  const args = ([] as U[]).concat(...pairs);
  return makeList(usr_symbol(NAME), ...args, ...(otherwise === undefined ? [] : [otherwise]));
}

export function Eval_piecewise(p1: U): U {
  const { pairs, otherwise } = branches(p1);
  if (pairs.length === 0 && otherwise === undefined) {
    stop(`piecewise: expected ${USAGE}`);
  }
  const kept: Branch[] = [];
  for (const [value, condition] of pairs) {
    const c = evalCondition(condition);
    if (!isNumericAtom(c)) {
      kept.push([Eval(value), c]);
    } else if (!isZeroAtomOrTensor(c)) {
      return build(kept, Eval(value)); // true: the value otherwise
    }
  }
  if (kept.length === 0 && otherwise === undefined) {
    stop('piecewise: no condition holds and there is no default value');
  }
  return build(kept, otherwise === undefined ? undefined : Eval(otherwise));
}

const isRelation = (p: U) =>
  [TESTLT, TESTLE, TESTGT, TESTGE, TESTEQ].some((r) => car(p) === symbol(r));

// 1, 0 or the condition as the evaluator leaves it: comparisons cancel,
// and/or/not join their bounds and lose their decided parts
// (logic_simplify.ts). What cannot be a condition stops: 2, x+1, -x
function evalCondition(c: U): U {
  const v = Eval(c);
  if (iscons(v) && !equal(v, c) && (isRelation(v) || [AND, OR, NOT].some((h) => car(v) === symbol(h)))) {
    return evalCondition(v); // a symbol bound to a condition
  }
  const bad = isNumericAtom(v)
    ? !isZeroAtomOrTensor(v) && !isplusone(v)
    : istensor(v) || isstr(v) || isadd(v) || ismultiply(v) || ispower(v);
  if (bad) {
    stop(`piecewise: ${v} is not a condition, the arguments are ${USAGE}`);
  }
  return v;
}

// f applied to the value of every branch, conditions kept
export function mapPiecewiseValues(p: U, f: (value: U) => U): U {
  const { pairs, otherwise } = branches(p);
  return build(
    pairs.map(([v, c]): Branch => [f(v), c]),
    otherwise === undefined ? undefined : f(otherwise)
  );
}

// mapPiecewiseValues on every piecewise inside p
export function mapPiecewise(p: U, f: (value: U) => U): U {
  if (!iscons(p)) {
    return p;
  }
  if (isPiecewise(p)) {
    return mapPiecewiseValues(p, f);
  }
  return makeList(car(p), ...p.tail().map((q) => mapPiecewise(q, f)));
}

// the (unevaluated) value of the branch that holds at X = at, undefined
// when a condition is undecided there or no branch holds
export function activeBranch(p: U, X: U, at: U): U | undefined {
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

function truthAt(condition: U, X: U, at: U): boolean | undefined {
  const c = evalCondition(subst(condition, X, at));
  return isNumericAtom(c) ? !isZeroAtomOrTensor(c) : undefined;
}

// the first condition left open in p
export function openCondition(p: U): U | undefined {
  if (!iscons(p)) {
    return undefined;
  }
  return isPiecewise(p)
    ? caddr(p)
    : p.tail().reduce<U | undefined>((found, q) => found || openCondition(q), undefined);
}

// p with every piecewise replaced by its branch at X = at
export function resolvePiecewise(p: U, X: U, at: U): U | undefined {
  if (!iscons(p)) {
    return p;
  }
  if (isPiecewise(p)) {
    const branch = activeBranch(p, X, at);
    return branch === undefined ? undefined : resolvePiecewise(branch, X, at);
  }
  const parts = p.tail().map((q) => resolvePiecewise(q, X, at));
  return parts.some((q) => q === undefined) ? undefined : makeList(car(p), ...parts);
}

// p with every piecewise replaced by the branch whose condition decide()
// calls true first, for each condition it cannot tell (undefined) both
// ways: the list of candidates, undefined when there are more than 16
export function resolvePiecewiseAll(
  p: U,
  decide: (condition: U) => boolean | undefined
): U[] | undefined {
  const MAX = 16;
  if (!iscons(p)) {
    return [p];
  }
  if (isPiecewise(p)) {
    const { pairs, otherwise } = branches(p);
    const out: U[] = [];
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
  let out: U[][] = [[]];
  for (const q of p.tail()) {
    const vs = resolvePiecewiseAll(q, decide);
    if (vs === undefined || out.length * vs.length > MAX) {
      return undefined;
    }
    out = ([] as U[][]).concat(...out.map((args) => vs.map((v) => [...args, v])));
  }
  return out.map((args) => makeList(car(p), ...args));
}

type Cut = { u: U; d: number };

// The break points of the piecewise functions in p: the zeros of l-r for
// every comparison of their conditions and its poles, sorted. undefined when
// one cannot be found.
function breakPoints(p: U, X: U): Cut[] | undefined {
  const cuts: Cut[] = [];
  const cutAt = (u: U) => {
    const { d } = zzfloat(u) as Double;
    if (!cuts.some((c) => c.d === d)) {
      cuts.push({ u, d });
    }
  };
  const walk = (q: U, inCondition: boolean): boolean => {
    if (!iscons(q) || !Find(q, X)) {
      return true;
    }
    if (isPiecewise(q)) {
      return q.tail().every((arg, i) => walk(arg, inCondition || i % 2 === 1));
    }
    if (!inCondition) {
      return q.tail().every((arg) => walk(arg, false));
    }
    if ([AND, OR, NOT].some((h) => car(q) === symbol(h))) {
      return q.tail().every((arg) => walk(arg, true));
    }
    if (!isRelation(q)) {
      return false;
    }
    const g = subtract(cadr(q), caddr(q));
    if (!Find(g, X)) {
      return true;
    }
    // piecewise inside: g may change its sign at a jump
    const line = hasPiecewise(g) ? piecesOfLine(g, X) : { cuts: [], pieces: [{ forms: [g] }] };
    if (!line || hasTrig(g, X)) {
      return false;
    }
    line.cuts.forEach(cutAt);
    // min or max inside: where any two arguments are equal
    const bs = ([] as U[]).concat(...line.pieces.map((p) => p.forms)).map((f) => extremaBranches(f, X));
    if (bs.some((b) => !b)) {
      return false;
    }
    for (const h of ([] as U[]).concat(...bs.map((b) => [...b!.forms, ...b!.differences]))) {
      // x-1/x changes its sign at the pole, too
      const R = rationalize(h);
      for (const r of [numerator(R), denominator(R)].filter((r) => Find(r, X))) {
        const zeros = realZeros(r, X);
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
function inside(lo: number, hi: number): number {
  if (lo === -Infinity) {
    return hi === Infinity ? 0 : hi - 1;
  }
  return hi === Infinity ? lo + 1 : (lo + hi) / 2;
}

function pieceAt(F: U, X: U, at: number): U | undefined {
  const G = resolvePiecewise(F, X, double(at));
  return G === undefined ? undefined : Eval(G);
}

// The line cut at the break points of the piecewise, abs, sgn, min and max in
// p, with the form of p on every open piece: none where no branch holds,
// several when a condition depends on a parameter. undefined without a case
// in p and when a break point cannot be found.
export type Line = {
  cuts: U[];
  pieces: { lo: number; hi: number; forms: U[]; isComplex?: boolean }[];
};
export function piecesOfLine(p: U, X: U): Line | undefined {
  // p itself: abs(x-a) has no place on the line, but may stay in the forms
  return cutLine(asPiecewise(p), X) || cutLine(p, X);
}

function cutLine(p: U, X: U): Line | undefined {
  const cuts = hasPiecewise(p) ? breakPoints(p, X) : undefined;
  if (cuts === undefined) {
    return undefined;
  }
  // the ends of the real domain: log(x) has no value at 0
  for (const g of hasTrig(p, X) ? [] : domainArgs(p, X)) {
    for (const u of realZeros(g, X) || []) {
      const { d } = zzfloat(u) as Double;
      if (!cuts.some((c) => c.d === d)) {
        cuts.push({ u, d });
      }
    }
  }
  cuts.sort((a, b) => a.d - b.d);
  const bounds = [-Infinity, ...cuts.map((c) => c.d), Infinity];
  const pieces = bounds.slice(1).map((hi, i) => {
    const at = double(inside(bounds[i], hi));
    let isComplex = false; // log(-1) > 0 is neither true nor false
    const forms = resolvePiecewiseAll(p, (c) => {
      const truth = truthAt(c, X, at);
      isComplex = isComplex || (truth === undefined && !hasSymbol(Eval(subst(c, X, at))));
      return truth;
    });
    return { lo: bounds[i], hi, forms: isComplex ? [] : forms && forms.map(Eval), isComplex };
  });
  return pieces.every(({ forms }) => forms !== undefined)
    ? { cuts: cuts.map((c) => c.u), pieces: pieces as Line['pieces'] }
    : undefined;
}

// The integral of F from A to B (a and b as numbers, infinite allowed): the
// interval is split at the break points and `definite` integrates the
// active branch on every piece. undefined when the break points or the
// branch of a piece cannot be found.
export function piecewiseDefint(
  F: U,
  X: U,
  [A, a]: [U, number],
  [B, b]: [U, number],
  definite: (F: U, A: U, B: U) => U
): U | undefined {
  if (a > b) {
    const reversed = piecewiseDefint(F, X, [B, b], [A, a], definite);
    return reversed === undefined ? undefined : negate(reversed);
  }
  if (a === b) {
    return Constants.zero;
  }
  const cuts = breakPoints(F, X);
  if (cuts === undefined) {
    return undefined;
  }
  const points = [{ u: A, d: a }, ...cuts.filter((c) => c.d > a && c.d < b), { u: B, d: b }];
  let total: U = Constants.zero;
  for (let i = 0; i + 1 < points.length; i++) {
    const G = pieceAt(F, X, inside(points[i].d, points[i + 1].d));
    if (G === undefined) {
      return undefined;
    }
    total = add(total, definite(G, points[i].u, points[i + 1].u));
  }
  return total;
}

// The continuous antiderivative: the antiderivative of the active branch
// between the break points, plus the constant that joins it to the piece
// on its left, as piecewise(G0, X<c1, G1+K1, X<c2, ...). undefined when the
// break points or a branch cannot be found, or a piece has no finite limit
// at its break point (log(x) at 0).
export function piecewiseIntegral(F: U, X: U): U | undefined {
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
  let current = integral(pieces[0], X);
  const pairs: Branch[] = [];
  try {
    cuts.forEach((c, i) => {
      if (equal(pieces[i], pieces[i + 1])) {
        return; // a single point (x==0) or the break point of another piece
      }
      pairs.push([current, makeList(symbol(TESTLT), X, c)]);
      const next = integral(pieces[i + 1], X);
      const K = subtract(limit(current, X, c, [-1]), limit(next, X, c, [1]));
      if (Find(K, symbol(INF))) {
        throw new Error('no continuous antiderivative');
      }
      current = add(next, K);
    });
  } catch (e) {
    return undefined;
  }
  return build(pairs, current);
}

// abs and sgn in F as cases, undefined without any. Only where F is real, so
// abs(log(x)) has the cases log(x) < 0 and log(x) > 0.
export function casesIntegral(F: U, X: U): U | undefined {
  const P = asPiecewise(F, (a) => isReal(a) !== false);
  return hasPiecewise(P) ? piecewiseIntegral(P, X) : undefined;
}

// aspiecewise(expr): abs, sgn of real arguments and min, max written as cases
export function Eval_aspiecewise(p1: U): U {
  checkArgCount(p1, 1);
  return Eval(asPiecewise(Eval(cadr(p1))));
}

function asPiecewise(p: U, real = (a: U) => isReal(a) === true): U {
  if (!iscons(p)) {
    return p;
  }
  if (isPiecewise(p)) {
    return mapPiecewiseValues(p, (v) => asPiecewise(v, real));
  }
  const args = p.tail().map((q) => asPiecewise(q, real));
  const [a] = args;
  const cases = (...list: U[]) => makeList(usr_symbol(NAME), ...list);
  const rel = (name: string, l: U, r: U) => makeList(symbol(name), l, r);
  const { zero, one, negOne } = Constants;
  if (args.length === 1 && real(a)) {
    if (car(p) === symbol(ABS)) {
      return cases(negate(a), rel(TESTLT, a, zero), a);
    }
    if (car(p) === symbol(SGN)) {
      return cases(negOne, rel(TESTLT, a, zero), zero, rel(TESTEQ, a, zero), one);
    }
  }
  const q = makeList(car(p), ...args);
  return isExtremum(p) ? extremumCases(q) : q;
}

export const isExtremum = (p: U) => car(p) === symbol(MIN) || car(p) === symbol(MAX);

// a min or max of X
export function hasExtremum(p: U, X: U): boolean {
  return iscons(p) && Find(p, X) && (isExtremum(p) || p.tail().some((q) => hasExtremum(q, X)));
}

// f on every min and max of X inside p, the inner ones first
function mapExtrema(p: U, X: U, f: (extremum: U) => U): U {
  if (!hasExtremum(p, X)) {
    return p;
  }
  const q = makeList(car(p), ...(p as Cons).tail().map((el) => mapExtrema(el, X, f)));
  return isExtremum(p) ? f(q) : q;
}

// the outer ones first: the conditions keep the min and max inside them
export function extremaAsCases(p: U, X: U): U {
  const cases = (q: U): U => {
    if (!hasExtremum(q, X)) {
      return q;
    }
    return isExtremum(q) ? mapPiecewiseValues(extremumCases(q), cases) : makeList(car(q), ...(q as Cons).tail().map(cases));
  };
  return Eval(cases(p));
}

// max(a,b) = (a+b+abs(a-b))/2, for what has rules for abs but not for cases
export function extremaAsAbs(p: U, X: U): U {
  const pair = (sign: U) => (a: U, b: U) =>
    multiply(rational(1, 2), add(add(a, b), multiply(sign, absval(subtract(a, b)))));
  return Eval(
    mapExtrema(p, X, (q) =>
      (q as Cons).tail().map(Eval).reduce(pair(car(q) === symbol(MAX) ? Constants.one : Constants.negOne))
    )
  );
}

// p with every argument in place of its min or max of X, in all combinations,
// and the differences that decide between them. undefined for more than 64.
export function extremaBranches(p: U, X: U): { forms: U[]; differences: U[] } | undefined {
  let forms = [p];
  const differences: U[] = [];
  while (forms.some((f) => hasExtremum(f, X))) {
    const next: U[] = [];
    for (const f of forms) {
      let inner: U | undefined;
      mapExtrema(f, X, (q) => (inner = inner || q)); // has no min or max of X inside
      const args = inner ? (inner as Cons).tail() : [];
      next.push(...(inner ? args.map((a) => Eval(subst(f, inner as U, a))) : [f]));
      args.forEach((a, i) => args.slice(0, i).forEach((b) => differences.push(subtract(a, b))));
    }
    forms = next.filter((f, i) => next.findIndex((g) => equal(f, g)) === i);
    if (forms.length > 64) {
      return undefined;
    }
  }
  return { forms, differences: differences.filter((d) => Find(d, X)) };
}

// min(a,b,...) or max(a,b,...): every argument against the later ones is
// enough, an earlier one that wins was taken before
export function extremumCases(p: U): U {
  const args = (p as Cons).tail();
  const relation = symbol(car(p) === symbol(MIN) ? TESTLE : TESTGE);
  const cases = args.slice(0, -1).map((a, i): U[] => {
    const wins = args.slice(i + 1).map((b) => makeList(relation, a, b));
    return [a, wins.length > 1 ? makeList(symbol(AND), ...wins) : wins[0]];
  });
  return makeList(usr_symbol(NAME), ...[].concat(...cases), args[args.length - 1]);
}
