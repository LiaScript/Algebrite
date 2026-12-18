import bigInt from 'big-integer';
import {
  AND,
  caddr,
  cadr,
  car,
  Constants,
  COS,
  iscons,
  isdouble,
  isNumericAtom,
  isrational,
  LOG,
  ispower,
  Num,
  OR,
  PI,
  SIN,
  TAN,
  TESTEQ,
  TESTGE,
  TESTGT,
  TESTLE,
  TESTLT,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { stop } from '../runtime/run';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { facts, violatesAssumptions } from './assume';
import { derivative } from './derivative';
import { divide, multiply, negate } from './multiply';
import { simplify } from './simplify';
import { double, integer, rational } from './bignum';
import { cosine } from './cos';
import { denominator } from './denominator';
import { Eval } from './eval';
import { zzfloat } from './float';
import { isinteger, isone } from './is';
import { makeList } from './list';
import { numerator } from './numerator';
import { rationalize } from './rationalize';
import { solveEquation, solveWithFamily } from './solve_transcendental';
import { subst } from './subst';

// solve(lhs < rhs, x) for a real x: the line is cut at the real roots of
// numerator and denominator of lhs-rhs, at the roots of every log or even
// radical argument (where the expression stops being real) and at 0, the
// inequality is tested on each open piece and at each cut, and the true
// pieces are joined. The answer is a comparison, and(...) of two, or(...)
// of several pieces, 1 when it always holds and 0 when it never does.
//
// With sin, cos or tan of x the line becomes a circle, see periodicPieces;
// n names the integer of solve(lhs < rhs, x, n).
export function solveInequality(rel: U, x: U, n?: U): U {
  return solveInequalities([rel], x, n);
}

type Side = { op: U; E: U };
type Cuts = { zeros: U[]; others: U[] };

// Several relations: the pieces of the line where all of them hold.
export function solveInequalities(rels: U[], x: U, n?: U): U {
  const sides = rels.map((rel) => {
    const E = subtract(Eval(cadr(rel)), Eval(caddr(rel)));
    // sin(x)^2+cos(x)^2 is a constant
    return { op: car(rel), E: hasTrig(E, x) ? simplify(E) : E };
  });

  if (sides.length === 1) {
    const linear = linearWithParameters(sides[0].op, sides[0].E, x);
    if (linear !== undefined) {
      return linear;
    }
  }

  const constant = sides.filter(({ E }) => !Find(E, x));
  for (const { op, E } of constant) {
    const t = truth(op, E);
    if (t === undefined) {
      stop('solve: inequalities with parameters are not supported');
    }
    if (!t) {
      return Constants.zero;
    }
  }
  const active = sides.filter(({ E }) => Find(E, x));
  if (active.length === 0) {
    return Constants.one;
  }
  if (active.some(({ E }) => hasTrig(E, x))) {
    return solvePeriodic(active, x, n);
  }

  const cutSets = active.map(({ E }) => cutsOnLine(E, x));
  const pts = sortedCuts(cutSets);
  return joinPieces(x, pts, segmentsOfLine(pts, holdsFor(active, cutSets, x)));
}

// the zeros of the numerator of E, and every other cut (poles and the ends
// of the real domain)
function cutsOnLine(E: U, x: U): Cuts {
  const R = rationalize(E);
  return {
    zeros: realRoots(numerator(R), x),
    others: [denominator(R), ...domainArgs(E, x)].reduce<U[]>(
      (acc, p) => acc.concat(realRoots(p, x)),
      []
    )
  };
}

function sortedCuts(cutSets: Cuts[]): U[] {
  const cuts = cutSets
    .reduce<U[]>((acc, c) => acc.concat(c.zeros, c.others), [])
    .concat([Constants.zero]);
  return cuts
    .filter((p, i) => cuts.findIndex((q) => toNumber(q) === toNumber(p)) === i)
    .sort((a, b) => toNumber(a) - toNumber(b));
}

function isAmong(v: U, list: U[]): boolean {
  return list.some(
    (q) => Math.abs(toNumber(q) - toNumber(v)) <= 1e-12 * Math.max(1, Math.abs(toNumber(v)))
  );
}

// do all relations, and the assumptions about x, hold at v?
function holdsFor(
  active: Side[],
  cutSets: Cuts[],
  x: U,
  assumed = true
): (v: U) => boolean {
  return (v) => {
    let parametric = false;
    let result: boolean;
    try {
      result =
        !(assumed && violatesAssumptions(v, x)) &&
        active.every(({ op, E }, i) => {
          // at a zero of E the value is exactly 0, whatever rounding says
          // about 3^x - 7^15 there: only <= and >= hold
          if (isAmong(v, cutSets[i].zeros) && !isAmong(v, cutSets[i].others)) {
            return op === symbol(TESTLE) || op === symbol(TESTGE);
          }
          const value = Eval(subst(E, x, v));
          const f = zzfloat(value);
          if (isdouble(f) && !Number.isFinite(f.d)) {
            return false; // log(0) and the like
          }
          // symbols left over: the sign depends on a parameter
          if (!isNumberLike(f)) {
            parametric = true;
          }
          return truth(op, value) === true;
        });
    } catch (e) {
      result = false; // a pole
    }
    if (parametric) {
      stop('solve: inequalities with parameters are not supported');
    }
    return result;
  };
}

// segments alternate: interval before pts[0], pts[0], interval, ..., after
function segmentsOfLine(pts: U[], holdsAt: (v: U) => boolean): boolean[] {
  const n = pts.length;
  const segments: boolean[] = [];
  for (let i = 0; i <= n; i++) {
    const lo = i === 0 ? toNumber(pts[0]) - 1 : toNumber(pts[i - 1]);
    const hi = i === n ? toNumber(pts[n - 1]) + 1 : toNumber(pts[i]);
    segments.push(holdsAt(double((lo + hi) / 2)));
    if (i < n) {
      segments.push(holdsAt(pts[i]));
    }
  }
  return segments;
}

// ------------------------------------------------------------- sin, cos, tan

// Relations with sin, cos or tan of x. Alone they repeat with a period and
// the answer is that of one period, or with n all of them. Together with
// relations that bound x, or with a known sign of x, every piece in the
// bounded range is listed.
function solvePeriodic(active: Side[], x: U, n: U | undefined): U {
  let trig = active.filter(({ E }) => hasTrig(E, x));
  const rest = active.filter((s) => !trig.includes(s));
  const restCuts = rest.map(({ E }) => cutsOnLine(E, x));

  // always or never true: sin(x) < 2
  const alone = trig.map((s) => periodicPieces([s], x, n));
  if (alone.some((p) => p === Constants.zero)) {
    return Constants.zero;
  }
  trig = trig.filter((_, i) => alone[i] !== Constants.one);
  if (trig.length === 0) {
    return rest.length === 0
      ? Constants.one
      : joinPieces(x, sortedCuts(restCuts), segmentsOfLine(sortedCuts(restCuts), holdsFor(rest, restCuts, x)));
  }

  let pts: U[];
  if (rest.length > 0) {
    pts = sortedCuts(restCuts);
    const segments = segmentsOfLine(pts, holdsFor(rest, restCuts, x));
    if (!segments.some((s) => s)) {
      return Constants.zero;
    }
    if (segments[0] || segments[segments.length - 1]) {
      stop('solve: infinitely many intervals, bound x on both sides');
    }
  } else {
    const sign = [1, -1].filter((v) => !violatesAssumptions(double(v), x));
    if (n !== undefined || sign.length !== 1) {
      return trig.length === 1 ? alone[0] : periodicPieces(trig, x, n);
    }
    const P = commonPeriod(trig, x);
    pts = sign[0] > 0 ? [Constants.zero, P] : [negate(P), Constants.zero];
  }

  const [lo, hi] = [toNumber(pts[0]), toNumber(pts[pts.length - 1])];
  const trigCuts = trig.map(({ E }) => {
    const c = cutFamilies(E, x);
    return { zeros: inRange(c.zeros, lo, hi), others: inRange(c.others, lo, hi) };
  });
  const bounds = { zeros: [] as U[], others: pts };
  const all = distinctCuts([bounds, ...trigCuts]);
  const holds = holdsFor([...rest, ...trig], [...restCuts, ...trigCuts], x);
  const inside = (v: U) => toNumber(v) >= lo && toNumber(v) <= hi && holds(v);
  return joinPieces(x, all, segmentsOfLine(all, inside));
}

// The answer on the circle of one common period P: the true pieces, joined
// across the end of the period, each moved to the copy whose middle is
// closest to 0. With n the period is the smallest one of the answer and
// n*P is added to every bound.
function periodicPieces(active: Side[], x: U, n: U | undefined): U {
  let P = commonPeriod(active, x);
  let period = toNumber(P);
  // one copy more on each side, for isAmong at the ends of the period
  const cutSets = active.map(({ E }) => {
    const c = cutFamilies(E, x);
    return { zeros: inRange(c.zeros, -period, period), others: inRange(c.others, -period, period) };
  });
  // a family in n has both signs: assumptions about x are left to the caller
  const holds = holdsFor(active, cutSets, x, false);
  let pts = distinctCuts(cutSets).filter(
    (p) => toNumber(p) >= -period / 2 - 1e-9 && toNumber(p) < period / 2 - 1e-9
  );
  if (pts.length === 0) {
    return holdsBetween(holds, 0, period, x) ? Constants.one : Constants.zero;
  }

  // segments: pts[0], the interval after it, pts[1], ..., the last one
  // reaches pts[0]+P
  let segments: boolean[] = [];
  pts.forEach((p, i) => {
    const next = i + 1 < pts.length ? toNumber(pts[i + 1]) : toNumber(pts[0]) + period;
    segments.push(holds(p), holdsBetween(holds, toNumber(p), next, x));
  });
  if (segments.every((s) => s)) {
    return Constants.one;
  }
  if (!segments.some((s) => s)) {
    return Constants.zero;
  }

  // cuts at which nothing changes
  const idle = (i: number) =>
    segments[2 * i] === segments[2 * i + 1] &&
    segments[2 * i] === segments[(2 * i + segments.length - 1) % segments.length];
  const keep = pts.map((_, i) => !idle(i));
  segments = segments.filter((_, i) => keep[i >> 1]);
  pts = pts.filter((_, i) => keep[i]);

  if (n !== undefined) {
    for (let k = pts.length; k > 1; k--) {
      const step = pts.length / k;
      const num = (i: number) => toNumber(pts[i % pts.length]) + (i >= pts.length ? period : 0);
      if (
        Number.isInteger(step) &&
        pts.every((_, i) => Math.abs(num(i + step) - num(i) - period / k) < 1e-9) &&
        segments.every((s, i) => s === segments[(i + 2 * step) % segments.length])
      ) {
        pts = pts.slice(0, step);
        segments = segments.slice(0, 2 * step);
        P = divide(P, integer(k));
        period /= k;
        break;
      }
    }
  }

  // segment j on the line through two periods: piece() counts the interval
  // below pts[0] as 0
  const m = segments.length;
  const twice = [...pts, ...pts.map((p) => add(p, P))];
  const pieces: { at: number; condition: U }[] = [];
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
    const shift = -Math.ceil((lo + hi) / 2 / period - 0.5 - 1e-9);
    const offset = multiply(
      P,
      n === undefined ? integer(shift) : add(integer(shift), n)
    );
    const moved = twice.map((p) => add(p, offset));
    pieces.push({ at: lo + shift * period, condition: piece(x, moved, start + 1, end + 1) });
  }
  const sorted = pieces.sort((a, b) => a.at - b.at).map((p) => p.condition);
  return sorted.length === 1 ? sorted[0] : makeList(symbol(OR), ...sorted);
}

// The truth on an open interval between two cuts. It must be the same at
// three points: a cut that solve did not find would give a wrong answer.
function holdsBetween(holds: (v: U) => boolean, lo: number, hi: number, x: U): boolean {
  const [first, ...others] = [0.5, 0.137, 0.811].map((t) => holds(double(lo + t * (hi - lo))));
  if (others.some((s) => s !== first)) {
    stop('solve: cannot solve the inequality for ' + x);
  }
  return first;
}

// sorted, without the copies that differ by rounding only
function distinctCuts(cutSets: Cuts[]): U[] {
  return cutSets
    .reduce<U[]>((acc, c) => acc.concat(c.zeros, c.others), [])
    .reduce<U[]>((acc, p) => (isAmong(p, acc) ? acc : [...acc, p]), [])
    .sort((a, b) => toNumber(a) - toNumber(b));
}

// The smallest common period of sin, cos (2*pi/c) and tan (pi/c) of c*x+d.
function commonPeriod(active: Side[], x: U): U {
  const periods: U[] = [];
  const collect = (p: U) => {
    if (p === x) {
      stop('solve: inequalities with x inside and outside of sin, cos, tan are not supported');
    }
    if (!iscons(p) || !Find(p, x)) {
      return;
    }
    if (!isTrig(p)) {
      p.tail().forEach(collect);
      return;
    }
    const c = derivative(cadr(p), x);
    const size = toNumber(c);
    if (Find(c, x) || Number.isNaN(size)) {
      stop(
        Find(c, x)
          ? 'solve: periodic inequalities need sin, cos, tan of a linear argument'
          : 'solve: inequalities with parameters are not supported'
      );
    }
    const full = car(p) === symbol(TAN) ? symbol(PI) : multiply(integer(2), symbol(PI));
    periods.push(divide(full, size < 0 ? negate(c) : c));
  };
  active.forEach(({ E }) => collect(E));
  // lcm of the rationals a/b in lowest terms: lcm(a)/gcd(b)
  const ratios = periods.map((p) => simplify(divide(p, periods[0])));
  let [a, b] = [bigInt(1), bigInt(0)];
  for (const q of ratios) {
    if (!isrational(q)) {
      return stop('solve: the inequality has no period');
    }
    [a, b] = [bigInt.lcm(a, q.a), bigInt.gcd(b, q.b)];
  }
  return multiply(periods[0], rational(a, b));
}

// The cuts of E as families in an integer, every copy of them.
function cutFamilies(E: U, x: U): { zeros: U[]; others: U[] } {
  const R = rationalize(E);
  const solved = (p: U) => periodicRoots(p, x);
  const tans: U[] = [];
  const collect = (p: U) => {
    if (iscons(p)) {
      if (car(p) === symbol(TAN) && Find(p, x)) {
        tans.push(cosine(cadr(p)));
      }
      p.tail().forEach(collect);
    }
  };
  collect(E);
  return {
    zeros: solved(numerator(R)),
    others: [denominator(R), ...tans, ...domainArgs(E, x)].reduce<U[]>(
      (acc, p) => acc.concat(solved(p)),
      []
    )
  };
}

// a name nobody can type: the integer of the families inside this file
const copies = () => usr_symbol('n of the period');

function periodicRoots(p: U, x: U): U[] {
  return realRoots(p, x, (E) => solveWithFamily(E, x, copies()));
}

// the members of the families between lo and hi
function inRange(families: U[], lo: number, hi: number): U[] {
  const out: U[] = [];
  for (const s of families) {
    const n = copies();
    const [start, step] = [Eval(subst(s, n, Constants.zero)), derivative(s, n)];
    const [a, d] = [toNumber(start), Math.abs(toNumber(step))];
    const [from, to] = [Math.ceil((lo - a) / d - 1e-9), Math.floor((hi - a) / d + 1e-9)];
    if (!(to - from <= MAX_COPIES)) {
      stop('solve: too many intervals');
    }
    const sign = toNumber(step) < 0 ? -1 : 1;
    for (let k = from; k <= to; k++) {
      out.push(add(start, multiply(integer(sign * k), step)));
    }
  }
  return out;
}

const MAX_COPIES = 200;

// The runs of true segments as conditions on x: even indices are the open
// intervals (2*j is the one below pts[j]), odd indices 2*j+1 are pts[j].
// One piece, or(...) of several, 1 for the whole line, 0 for nothing.
export function joinPieces(x: U, pts: U[], segments: boolean[]): U {
  const pieces: U[] = [];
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
    return Constants.zero;
  }
  return pieces.length === 1 ? pieces[0] : makeList(symbol(OR), ...pieces);
}

// s*x + c op 0 with s free of x and symbols in the root: the sign of s
// decides the direction, x op -c/s or the flipped relation. undefined when
// E is not of that shape or has no parameters; stops when the sign of s is
// not known.
function linearWithParameters(op: U, E: U, x: U): U | undefined {
  const slope = derivative(E, x);
  if (!Find(E, x) || Find(slope, x)) {
    return undefined;
  }
  const root = simplify(negate(divide(Eval(subst(E, x, Constants.zero)), slope)));
  if (isdouble(zzfloat(root)) && isNumberLike(zzfloat(slope))) {
    return undefined; // all numbers: the general method handles it
  }
  const sign = facts(slope);
  if (!sign.positive && !sign.negative) {
    stop('solve: inequalities with parameters are not supported');
  }
  const flipped: { [op: string]: string } = {
    [TESTLT]: TESTGT,
    [TESTGT]: TESTLT,
    [TESTLE]: TESTGE,
    [TESTGE]: TESTLE
  };
  const name = (op as any).printname as string;
  return makeList(symbol(sign.positive ? name : flipped[name]), x, root);
}

// The condition for the run of segments a..b: even indices are open
// intervals (2*j is the one below pts[j]), odd indices 2*j+1 are pts[j].
function piece(x: U, pts: U[], a: number, b: number): U {
  const conds: U[] = [];
  if (a % 2 === 1) {
    conds.push(makeList(symbol(TESTGE), x, pts[(a - 1) / 2]));
  } else if (a > 0) {
    conds.push(makeList(symbol(TESTGT), x, pts[a / 2 - 1]));
  }
  if (b % 2 === 1) {
    if (a === b) {
      return makeList(symbol(TESTEQ), x, pts[(b - 1) / 2]);
    }
    conds.push(makeList(symbol(TESTLE), x, pts[(b - 1) / 2]));
  } else if (b / 2 < pts.length) {
    conds.push(makeList(symbol(TESTLT), x, pts[b / 2]));
  }
  if (conds.length === 0) {
    return Constants.one;
  }
  return conds.length === 1 ? conds[0] : makeList(symbol(AND), ...conds);
}

// true/false when v op 0 evaluates to 1/0, undefined when it cannot be
// decided (symbols), false when evaluating it fails (a pole)
function truth(op: U, v: U): boolean | undefined {
  try {
    const r = Eval(makeList(op, v, Constants.zero));
    if (isone(r)) {
      return true;
    }
    return isrational(r) || isdouble(r) ? false : undefined;
  } catch (e) {
    return false;
  }
}

function toNumber(p: U): number {
  const f = zzfloat(p);
  return isdouble(f) ? f.d : NaN;
}

// The real roots of p in x as exact values; a root with other symbols in it
// has no place on the line and stops.
function realRoots(p: U, x: U, solver = (E: U) => solveEquation(E, x)): U[] {
  if (!Find(p, x)) {
    return [];
  }
  let sols: U[];
  try {
    sols = solver(p);
  } catch (e) {
    stop('solve: cannot solve the inequality for ' + x);
  }
  return sols.filter((s) => {
    // the copy 0 stands for a family
    const f = zzfloat(subst(s, copies(), Constants.zero));
    if (isdouble(f)) {
      return true;
    }
    if (!Find(f, x) && isNumberLike(f)) {
      return false; // complex
    }
    return stop('solve: inequalities with parameters are not supported');
  });
}

// a number after zzfloat: doubles combined by operators (complex values
// keep the (-1)^(1/2) of i), nothing symbolic
function isNumberLike(p: U): boolean {
  return isNumericAtom(p) || (iscons(p) && p.tail().every(isNumberLike));
}

function isTrig(p: U): boolean {
  return [SIN, COS, TAN].some((f) => car(p) === symbol(f));
}

function hasTrig(p: U, x: U): boolean {
  return (
    iscons(p) && ((isTrig(p) && Find(cadr(p), x)) || p.tail().some((el) => hasTrig(el, x)))
  );
}

// arguments of log and of even radicals that contain x
function domainArgs(p: U, x: U, acc: U[] = []): U[] {
  if (!iscons(p)) {
    return acc;
  }
  if (car(p) === symbol(LOG) && Find(cadr(p), x)) {
    acc.push(cadr(p));
  }
  const e = caddr(p);
  if (
    ispower(p) &&
    Find(cadr(p), x) &&
    isrational(e) &&
    !isinteger(e) &&
    (e as Num).b.isEven()
  ) {
    acc.push(cadr(p));
  }
  p.tail().forEach((el) => domainArgs(el, x, acc));
  return acc;
}
