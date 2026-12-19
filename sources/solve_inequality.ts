import bigInt from 'big-integer';
import {
  AND,
  ARCCOS,
  ARCCOSH,
  ARCSIN,
  ARCTANH,
  caddr,
  cadr,
  car,
  CEILING,
  Constants,
  COS,
  FLOOR,
  iscons,
  isdouble,
  ismultiply,
  isNumericAtom,
  isrational,
  LOG,
  ispower,
  Num,
  OR,
  PI,
  ROUND,
  SGN,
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
import { check_esc_flag, stop } from '../runtime/run';
import { symbol, usr_symbol } from '../runtime/symbol';
import { absval } from './abs';
import { add, subtract } from './add';
import { facts, hasSymbol, violatesAssumptions } from './assume';
import { coeff } from './coeff';
import { derivative } from './derivative';
import { yfloor } from './floor';
import { steps } from './fourier';
import { modAsFloor } from './mod';
import { divide, multiply, multiply_all, negate } from './multiply';
import { extremaBranches, hasExtremum, hasPiecewise, Line, piecesOfLine } from './piecewise';
import { power } from './power';
import { simplify } from './simplify';
import { double, integer, rational } from './bignum';
import { cosine } from './cos';
import { denominator } from './denominator';
import { Eval } from './eval';
import { equal } from './misc';
import { zzfloat } from './float';
import { isinteger, isone, ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { numerator } from './numerator';
import { rationalize } from './rationalize';
import { stepCuts, stepPeriod } from './solve_steps';
import { exactRoots, isResidueEquation, kernels, solveCases, solveEquation, solveWithFamily } from './solve_transcendental';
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
    const E = modAsFloor(subtract(Eval(cadr(rel)), Eval(caddr(rel))), x);
    // sin(x)^2+cos(x)^2 is a constant
    return { op: car(rel), E: hasTrig(E, x) ? simplify(E) : E };
  });

  if (sides.length === 1) {
    const { op, E } = sides[0];
    const direct = linearWithParameters(op, E, x) || quadraticWithParameters(op, E, x);
    if (direct !== undefined) {
      return direct;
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
  if (active.some(({ E }) => repeats(E, x))) {
    return solvePeriodic(active, x, n);
  }

  const cutSets = active.map(({ E }) => cutsOnLine(E, x));
  const pts = sortedCuts(cutSets);
  return joinPieces(x, pts, segmentsOfLine(pts, holdsFor(active, cutSets, x)));
}

// the zeros of the numerator of E, and every other cut (poles and the ends
// of the real domain)
function cutsOnLine(E: U, x: U): Cuts {
  const own = cutsOfSteps(E, x, (p) => cutsOnLine(p, x));
  if (own) {
    if (stepPeriod(E, x) && !hasConstantSign(E, x)) {
      stop('solve: infinitely many intervals, bound x on both sides');
    }
    return stepPeriod(E, x) ? { zeros: [], others: [] } : own;
  }
  const line = piecesOfLine(E, x);
  if (line) {
    return cutsOfCases(line, x, (p) => cutsOnLine(p, x));
  }
  if (hasExtremum(E, x)) {
    return cutsOfExtrema(E, x, (p) => cutsOnLine(p, x));
  }
  noSteps(E, x);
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

// ---------------------------------------------------- floor, ceiling, round

// The cuts of E with steps of x: floor(g) alone, also inside of other
// functions and for any g, or what stepCuts knows. With a period they are
// families. undefined for any other shape.
function cutsOfSteps(E: U, x: U, cuts: (p: U) => Cuts): Cuts | undefined {
  const [k] = steps(E, x);
  if (!k) {
    return undefined;
  }
  const u = usr_symbol('solve_u');
  const Eu = Eval(subst(E, k, u));
  if (!Find(Eu, x) && !hasTrig(Eu, u)) {
    // the sign changes beside a cut r of E as a function of the step
    const { zeros, others } = cutsOnLine(Eu, u);
    const half = car(k) === symbol(ROUND) ? rational(1, 2) : Constants.zero;
    const all = [...zeros, ...others].reduce<U[]>((acc, r) => {
      if (!(Math.abs(toNumber(r)) < 1e12)) {
        stop('solve: cannot solve the inequality for ' + x);
      }
      const at = [-1, 0, 1].map((i) => add(yfloor(r), add(integer(i), half)));
      return acc.concat(at.filter((v) => !acc.some((w) => equal(v, w))));
    }, []);
    const result = all.map((c) => cuts(subtract(cadr(k), c)));
    return { zeros: [], others: ([] as U[]).concat(...result.map((c) => [...c.zeros, ...c.others])) };
  }
  const found = stepCuts(E, x);
  const { period } = found || {};
  const family = (p: U) => (period ? add(p, multiply(period, copies())) : p);
  return found && { zeros: found.zeros.map(family), others: found.jumps.map(family) };
}

// Steps that cutsOfSteps does not know: realRoots would miss the jumps.
function noSteps(E: U, x: U): void {
  if (steps(E, x).length) {
    stop('solve: cannot solve the inequality for ' + x);
  }
}

function hasConstantSign(E: U, x: U): boolean {
  return [TESTLT, TESTGT].every((op) =>
    isNumericAtom(periodicPieces([{ op: symbol(op), E }], x, undefined))
  );
}

// E = 0 where E has steps and vanishes on whole intervals, as a condition:
// floor(x) = floor(2*x) for 0 <= x < 1/2. undefined when there is none and when E is 0
// everywhere.
export function solveStepIntervals(equation: U, x: U, n?: U): U | undefined {
  const E = modAsFloor(equation, x);
  const [k] = steps(E, x);
  if (!k || isResidueEquation(equation, x)) {
    return undefined;
  }
  if (Find(subst(E, k, usr_symbol('solve_u')), x) && !(stepCuts(E, x) || { isFlat: false }).isFlat) {
    return undefined;
  }
  const result = solveInequalities(
    [TESTGE, TESTLE].map((op) => makeList(symbol(op), E, Constants.zero)),
    x,
    n
  );
  if (result === Constants.zero) {
    stop('solve: no solution');
  }
  return result === Constants.one ? undefined : result;
}

// ------------------------------------------------------------- sin, cos, tan

// sin, cos, tan of x, or steps that repeat such as x-floor(x)
function repeats(E: U, x: U): boolean {
  return hasTrig(E, x) || stepPeriod(E, x) !== undefined;
}

// Relations with sin, cos or tan of x, or with mod(x,m). Alone they repeat with a period and
// the answer is that of one period, or with n all of them. Together with
// relations that bound x, or with a known sign of x, every piece in the
// bounded range is listed.
function solvePeriodic(active: Side[], x: U, n: U | undefined): U {
  let trig = active.filter(({ E }) => repeats(E, x));
  const rest = active.filter((s) => !trig.includes(s));
  const restCuts = rest.map(({ E }) => cutsOnLine(E, x));

  // always or never true: sin(x) < 2
  // x*sin(x) does not repeat
  const mixed = (s: Side) => !stepPeriod(s.E, x) && Find(withoutTrig(s.E), x);
  const alone = trig.map((s) => (mixed(s) ? undefined : periodicPieces([s], x, n)));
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
    if (trig.some(mixed)) {
      stop('solve: infinitely many intervals, bound x on both sides');
    }
    const sign = [1, -1].filter((v) => !violatesAssumptions(double(v), x));
    if (n !== undefined || sign.length !== 1) {
      return trig.length === 1 ? alone.find((p) => p !== Constants.one)! : periodicPieces(trig, x, n);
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
// closest to 0, or that starts in [0,P) when there are only steps. With n the period is the smallest one of the answer and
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
    // mod(x,3) > 1 from 1 to 3, as the solutions of mod(x,3) = 1
    const shift = active.some(({ E }) => hasTrig(E, x))
      ? -Math.ceil((lo + hi) / 2 / period - 0.5 - 1e-9)
      : -Math.floor(lo / period + 1e-9);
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

// The smallest common period of sin, cos (2*pi/c) and tan (pi/c) of c*x+d and
// of the steps.
function commonPeriod(active: Side[], x: U): U {
  const periods: U[] = [];
  const collect = (p: U) => {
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
  active.forEach(({ E }) => {
    const own = stepPeriod(E, x);
    own ? periods.push(own) : collect(E);
  });
  return commonMultiple(periods) || stop('solve: the inequality has no period');
}

// The smallest common multiple of positive ps, undefined when a ratio is
// irrational. Of rationals a/b in lowest terms it is lcm(a)/gcd(b).
export function commonMultiple(ps: U[]): U | undefined {
  const ratios = ps.map((p) => simplify(divide(p, ps[0])));
  let [a, b] = [bigInt(1), bigInt(0)];
  for (const q of ratios) {
    if (!isrational(q)) {
      return undefined;
    }
    [a, b] = [bigInt.lcm(a, q.a), bigInt.gcd(b, q.b)];
  }
  return multiply(ps[0], rational(a, b));
}

// The cuts of E as families in an integer, every copy of them.
function cutFamilies(E: U, x: U): Cuts {
  const own = cutsOfSteps(E, x, (p) => cutFamilies(p, x));
  if (own) {
    return own;
  }
  const line = piecesOfLine(E, x);
  if (line) {
    return cutsOfCases(line, x, (p) => cutFamilies(p, x));
  }
  if (hasExtremum(E, x)) {
    return cutsOfExtrema(E, x, (p) => cutFamilies(p, x));
  }
  noSteps(E, x);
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
    if (d === 0) {
      out.push(...(a >= lo && a <= hi ? [start] : []));
      continue;
    }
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

// the zeros of p, with sin, cos or tan of x, between two numbers; null when
// solve fails
export function zerosBetween(p: U, x: U, a: U, b: U): U[] | null {
  const [lo, hi] = [toNumber(a), toNumber(b)].sort((u, v) => u - v);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
    return null;
  }
  try {
    return inRange(periodicRoots(p, x), lo, hi);
  } catch (e) {
    check_esc_flag();
    return null;
  }
}

// min and max of x: the cuts of every argument put in their place and the
// points where two of them are equal. All are tested, so none is a zero.
function cutsOfExtrema(E: U, x: U, cuts: (p: U) => Cuts): Cuts {
  const b = extremaBranches(E, x);
  if (!b) {
    return stop('solve: cannot solve the inequality for ' + x);
  }
  const all = [...b.forms, ...b.differences].filter((p) => Find(p, x)).map(cuts);
  return { zeros: [], others: ([] as U[]).concat(...all.map((c) => [...c.zeros, ...c.others])) };
}

// piecewise, abs, sgn, min and max: the break points and the cuts of every
// form on its own piece; the copy 0 of a family has no place there
function cutsOfCases(line: Line, x: U, cuts: (p: U) => Cuts): Cuts {
  const result: Cuts = { zeros: [], others: [...line.cuts] };
  for (const { lo, hi, forms } of line.pieces) {
    const isFamily = (u: U) => Find(u, copies());
    const isInside = (u: U) => !isFamily(u) && toNumber(u) > lo && toNumber(u) < hi;
    for (const f of forms.filter((f) => Find(f, x))) {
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
  if (hasPiecewise(E)) {
    return undefined; // x and x+1 have the same slope
  }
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
    signNeeded(slope);
  }
  return makeList(sign.positive ? op : flipped(op), x, root);
}

function signNeeded(p: U): never {
  // 4*a and a have one sign
  const factors = ismultiply(p) ? p.tail().filter((f) => !isNumericAtom(f)) : [p];
  return stop(`solve: the solution depends on the sign of ${multiply_all(factors)}, see assume`);
}

function flipped(op: U): U {
  const pairs = [[TESTLT, TESTGT], [TESTGT, TESTLT], [TESTLE, TESTGE], [TESTGE, TESTLE]];
  return symbol(pairs.find(([from]) => op === symbol(from))![1]);
}

// A*x^2 + B*x + C op 0 with symbols in the coefficients: the signs of A and of
// the discriminant D decide. D >= 0 is enough, the pieces between or outside
// of two equal roots are right as well. undefined for any other shape.
function quadraticWithParameters(op: U, E: U, x: U): U | undefined {
  if (!ispolyexpandedform(E, x) || coeff(E, x).length !== 3) {
    return undefined;
  }
  let [C, B, A] = coeff(E, x);
  if (![A, B, C].some(hasSymbol)) {
    return undefined;
  }
  const lead = facts(A);
  if (!lead.positive && !lead.negative) {
    signNeeded(A);
  }
  if (lead.negative) {
    op = flipped(op);
    [A, B, C] = [A, B, C].map(negate);
  }
  const outside = op === symbol(TESTGT) || op === symbol(TESTGE);
  const strict = op === symbol(TESTGT) || op === symbol(TESTLT);
  const D = simplify(subtract(multiply(B, B), multiply(integer(4), multiply(A, C))));
  const sign = isZeroAtomOrTensor(D) ? { zero: true } : facts(D);
  if (sign.negative) {
    return outside ? Constants.one : Constants.zero;
  }
  if (sign.negative === undefined && !sign.zero) {
    signNeeded(D);
  }
  // (4*p)^(1/2) = 2*p^(1/2)
  const content = ismultiply(D) && isNumericAtom(cadr(D)) ? absval(cadr(D)) : Constants.one;
  const root = multiply(power(content, rational(1, 2)), power(divide(D, content), rational(1, 2)));
  const [r1, r2] = [negate(root), root].map((r) =>
    simplify(divide(subtract(r, B), multiply(integer(2), A)))
  );
  if (sign.zero && !(outside && strict)) {
    return outside ? Constants.one : strict ? Constants.zero : makeList(symbol(TESTEQ), x, r1);
  }
  const [less, greater] = strict ? [TESTLT, TESTGT] : [TESTLE, TESTGE];
  return outside
    ? makeList(symbol(OR), makeList(symbol(less), x, r1), makeList(symbol(greater), x, r2))
    : makeList(symbol(AND), makeList(symbol(greater), x, r1), makeList(symbol(less), x, r2));
}

// E = 0 where abs, max or piecewise make E vanish on whole intervals, as a
// condition: max(x,1) = 1 for x <= 1. undefined when there is none, when E is
// 0 everywhere and when a single solution has no place on the line.
export function solveIntervals(E: U, x: U): U | undefined {
  const line = piecesOfLine(E, x);
  const flat = (line ? line.pieces : []).filter(
    ({ forms }) => forms.length === 1 && isZeroAtomOrTensor(simplify(forms[0]))
  );
  const points = flat.length ? solveCases(E, x, 0, true) : undefined;
  if (!points || points.some((p) => Number.isNaN(toNumber(p)))) {
    return undefined;
  }
  const pts = sortedCuts([{ zeros: points, others: line!.cuts }]);
  const holdsAt = (v: U) =>
    !violatesAssumptions(v, x) &&
    (isAmong(v, points) || flat.some(({ lo, hi }) => toNumber(v) > lo && toNumber(v) < hi));
  const result = joinPieces(x, pts, segmentsOfLine(pts, holdsAt));
  if (result === Constants.zero) {
    stop(`solve: no solution satisfies the assumptions about ${x}`);
  }
  return result === Constants.one ? undefined : result;
}

// E = 0 for a polynomial E in one floor(g), ceiling(g), round(g) or sgn(g):
// the x where g lies in the interval of each root. undefined: other shape.
export function solveStep(E: U, x: U): U | undefined {
  const ks = kernels(E, x);
  const k = ks[0];
  const u = usr_symbol('solve_u');
  const half = rational(1, 2);
  // c -> [lower bound, its relation, upper bound, its relation]
  const bounds: { [name: string]: (c: U) => [U, string, U, string] } = {
    [FLOOR]: (c) => [c, TESTGE, add(c, Constants.one), TESTLT],
    [CEILING]: (c) => [subtract(c, Constants.one), TESTGT, c, TESTLE],
    // round(5/2) = 3, round(-5/2) = -2
    [ROUND]: (c) => [subtract(c, half), TESTGE, add(c, half), TESTLT]
  };
  const isSgn = ks.length === 1 && car(k) === symbol(SGN);
  const name = Object.keys(bounds).find((f) => ks.length === 1 && car(k) === symbol(f));
  if (!isSgn && name === undefined) {
    return undefined;
  }
  const Eu = subst(E, k, u);
  if (Find(Eu, x) || !ispolyexpandedform(Eu, u) || hasSymbol(Eval(subst(Eu, u, half)))) {
    return undefined;
  }
  const g = cadr(k);
  const pieces = exactRoots(Eu, u)
    .filter(isinteger)
    .map((c) => {
      if (isSgn) {
        const op = isZeroAtomOrTensor(c) ? TESTEQ : toNumber(c) > 0 ? TESTGT : TESTLT;
        return Math.abs(toNumber(c)) > 1
          ? Constants.zero
          : op === TESTEQ
          ? solveInequalities([makeList(symbol(TESTLE), g, c), makeList(symbol(TESTGE), g, c)], x)
          : solveInequality(makeList(symbol(op), g, Constants.zero), x);
      }
      const [lo, above, hi, below] = bounds[name!](c);
      return solveInequalities([makeList(symbol(above), g, lo), makeList(symbol(below), g, hi)], x);
    })
    .filter((p) => p !== Constants.zero);
  if (pieces.length === 0) {
    stop('solve: no solution');
  }
  return pieces.length === 1 ? pieces[0] : Eval(makeList(symbol(OR), ...pieces));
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

function withoutTrig(p: U): U {
  return isTrig(p) ? Constants.one : iscons(p) ? makeList(...[...p].map(withoutTrig)) : p;
}

function hasTrig(p: U, x: U): boolean {
  return (
    iscons(p) && ((isTrig(p) && Find(cadr(p), x)) || p.tail().some((el) => hasTrig(el, x)))
  );
}

// what vanishes at the ends of the real domain: arguments of log and of even
// radicals that contain x, u-1 and u+1 for arcsin(u)
export function domainArgs(p: U, x: U, acc: U[] = []): U[] {
  if (!iscons(p)) {
    return acc;
  }
  if (car(p) === symbol(LOG) && Find(cadr(p), x)) {
    acc.push(cadr(p));
  }
  const [arg, one] = [cadr(p), Constants.one];
  if (Find(arg, x) && [ARCSIN, ARCCOS, ARCTANH].some((f) => car(p) === symbol(f))) {
    acc.push(subtract(arg, one), add(arg, one));
  }
  if (Find(arg, x) && car(p) === symbol(ARCCOSH)) {
    acc.push(subtract(arg, one));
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
