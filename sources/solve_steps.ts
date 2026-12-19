import { add, subtract } from './add';
import { double, integer, rational } from './bignum';
import { coeff } from './coeff';
import { Eval } from './eval';
import { zzfloat } from './float';
import { steps } from './fourier';
import { isinteger, ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { divide, multiply, negate } from './multiply';
import { simplify } from './simplify';
import { commonMultiple, zerosBetween } from './solve_inequality';
import { exactRoots } from './solve_transcendental';
import { subst } from './subst';
import {
  ABS,
  cadr,
  caddr,
  car,
  CEILING,
  Constants,
  iscons,
  isadd,
  isdouble,
  ismultiply,
  ispower,
  ROUND,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { check_esc_flag, stop } from '../runtime/run';
import { symbol, usr_symbol } from '../runtime/symbol';

// Equations and inequalities with floor, ceiling and round of x, also beside
// x itself: x+floor(x) = 5/2, x-floor(x) < 1/2. With floor(g) = g-t,
// ceiling(g) = g+t, round(g) = g+1/2-t and 0 <= t < 1 the expression becomes
// a function M of x and the t's.
// - M without x, every g linear: it repeats with the common period of the t's.
// - M a polynomial in x whose leading coefficient is not 0 for any t: M = 0
//   holds in a bounded part of the line only, which interval arithmetic finds,
//   and the sign of M does not change beyond it.
// There the steps jump finitely often and are constants in between.

type Range = [number, number];

export type StepCuts = {
  // where the expression is 0 between two jumps, and the jumps
  zeros: U[];
  jumps: U[];
  // is it 0 on a whole interval?
  isFlat: boolean;
  // set when it repeats: the cuts are those of 0 <= x <= period
  period?: U;
};

const MAX_JUMPS = 200;

// undefined: no steps, a parameter, or a shape that is none of the two
export function stepCuts(E: U, x: U): StepCuts | undefined {
  const spread = withoutSteps(E, x);
  if (!spread) {
    return undefined;
  }
  const period = periodOf(spread, x);
  const regions = period ? [[0, toNumber(period)] as Range] : regionsOfZeros(spread.M, x);
  if (!regions) {
    return undefined;
  }
  const out: StepCuts = { zeros: [], jumps: [], isFlat: false, period };
  return regions.every(([lo, hi]) => collect(E, x, lo, hi, out)) ? out : undefined;
}

// the period of an expression such as mod(x,3)+mod(x,2), undefined for others
export function stepPeriod(E: U, x: U): U | undefined {
  const spread = withoutSteps(E, x);
  return spread && periodOf(spread, x);
}

// a step of x without another one inside
function innermost(E: U, x: U): U | undefined {
  return steps(E, x).find((k) => steps(cadr(k), x).length === 0);
}

// M as above, and the arguments of the steps written in the same way
function withoutSteps(E: U, x: U): { M: U; args: U[] } | undefined {
  let M = E;
  const args: U[] = [];
  for (let k = innermost(M, x); k; k = innermost(M, x)) {
    const g = cadr(k);
    const t = usr_symbol(REST + args.length);
    args.push(g);
    const value =
      car(k) === symbol(CEILING)
        ? add(g, t)
        : subtract(car(k) === symbol(ROUND) ? add(g, rational(1, 2)) : g, t);
    M = Eval(subst(M, k, value));
  }
  return args.length ? { M, args } : undefined;
}

const REST = 'solve_t';

function periodOf({ M, args }: { M: U; args: U[] }, x: U): U | undefined {
  if (Find(M, x)) {
    return undefined;
  }
  const periods: U[] = [];
  for (const g of args) {
    const cs = ispolyexpandedform(g, x) ? coeff(g, x) : [];
    const size = cs.length === 2 ? toNumber(cs[1]) : NaN;
    if (Number.isNaN(size)) {
      return undefined;
    }
    periods.push(divide(Constants.one, size < 0 ? negate(cs[1]) : cs[1]));
  }
  return commonMultiple(periods);
}

// The parts of the line outside of which M is not 0. They are slightly larger
// than needed.
function regionsOfZeros(M: U, x: U): Range[] | undefined {
  const cs = ispolyexpandedform(M, x) ? rangesOfCoefficients(M, x) : undefined;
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
  const out: Range[] = [];
  const walk = (lo: number, hi: number): void => {
    check_esc_flag();
    const [p, q] = rangeOfPolynomial(cs, [lo, hi]);
    if (p > 0 || q < 0) {
      return;
    }
    const last = out[out.length - 1];
    if (hi - lo > 0.25) {
      walk(lo, (lo + hi) / 2);
      walk((lo + hi) / 2, hi);
    } else if (last && last[1] === lo) {
      last[1] = hi;
    } else if (out.push([lo, hi]) > MAX_JUMPS) {
      stop('solve: too many intervals');
    }
  };
  walk(-bound, bound);
  return out;
}

// The zeros and jumps of E between lo and hi. false when they are not found.
function collect(E: U, x: U, lo: number, hi: number, out: StepCuts): boolean {
  check_esc_flag();
  const k = innermost(E, x);
  if (!k) {
    if (isZeroAtomOrTensor(simplify(E))) {
      out.isFlat = true;
      return true;
    }
    const zeros = Find(E, x) ? zerosBetween(E, x, double(lo), double(hi)) : [];
    return zeros !== null && out.zeros.push(...zeros) >= 0;
  }
  const jumps = jumpsBetween(k, x, lo, hi);
  if (!jumps) {
    return false;
  }
  out.jumps.push(...jumps);
  if (out.jumps.length > 4 * MAX_JUMPS) {
    stop('solve: too many intervals');
  }
  const bounds = [lo, ...jumps.map(toNumber).sort((a, b) => a - b), hi];
  return bounds.slice(1).every((b, i) => {
    const a = bounds[i];
    if (b - a < 1e-9) {
      return true;
    }
    const value = toNumber(subst(k, x, double((a + b) / 2)));
    return !Number.isNaN(value) && collect(Eval(subst(E, k, integer(value))), x, a, b, out);
  });
}

// where g in floor(g), ceiling(g) or round(g) is an integer (plus 1/2)
function jumpsBetween(k: U, x: U, lo: number, hi: number): U[] | undefined {
  const g = cadr(k);
  const cs = ispolyexpandedform(g, x) ? rangesOfCoefficients(g, x) : undefined;
  if (!cs) {
    return undefined;
  }
  const shift = car(k) === symbol(ROUND) ? rational(1, 2) : Constants.zero;
  const [p, q] = rangeOfPolynomial(cs, [lo, hi]).map((v) => v - toNumber(shift));
  const [from, to] = [Math.ceil(p), Math.floor(q)];
  if (to - from > MAX_JUMPS) {
    stop('solve: too many intervals');
  }
  const out: U[] = [];
  for (let n = from; n <= to; n++) {
    const at = exactRoots(subtract(g, add(integer(n), shift)), x);
    out.push(...at.filter((u) => toNumber(u) >= lo - 1e-9 && toNumber(u) <= hi + 1e-9));
  }
  return out;
}

// ------------------------------------------------------- interval arithmetic

function rangesOfCoefficients(p: U, x: U): Range[] | undefined {
  const cs = coeff(p, x).map(rangeOf);
  return cs.every((c) => !Number.isNaN(c[0] + c[1])) ? cs : undefined;
}

// the values of p for all t's between 0 and 1, [NaN, NaN] when not known
function rangeOf(p: U): Range {
  if (isRest(p)) {
    return [0, 1];
  }
  if (iscons(p) && hasRest(p)) {
    if (isadd(p)) {
      return p.tail().map(rangeOf).reduce(plus);
    }
    if (ismultiply(p)) {
      return p.tail().map(rangeOf).reduce(times);
    }
    if (car(p) === symbol(ABS)) {
      const [a, b] = rangeOf(cadr(p));
      return [Math.max(a, -b, 0), Math.max(-a, b)];
    }
    const n = toNumber(caddr(p));
    if (ispower(p) && isinteger(caddr(p)) && n > 0 && n < 100) {
      const base = rangeOf(cadr(p));
      return Array.from({ length: n }, () => base).reduce(times);
    }
    return [NaN, NaN];
  }
  const v = toNumber(p);
  return [v, v];
}

const isRest = (p: U) => !iscons(p) && `${p}`.startsWith(REST);

function hasRest(p: U): boolean {
  return isRest(p) || (iscons(p) && p.tail().some(hasRest));
}

const plus = ([a, b]: Range, [c, d]: Range): Range => [a + c, b + d];

function times([a, b]: Range, [c, d]: Range): Range {
  const all = [a * c, a * d, b * c, b * d];
  return [Math.min(...all), Math.max(...all)];
}

// Horner's scheme, widened by more than its rounding errors
function rangeOfPolynomial(cs: Range[], X: Range): Range {
  const [a, b] = [...cs].reverse().reduce((acc, c) => plus(times(acc, X), c));
  const size = Math.max(Math.abs(X[0]), Math.abs(X[1]));
  const pad = 1e-13 * cs.reduce((s, [p, q], i) => s + Math.max(-p, q) * size ** i, 1);
  return [a - pad, b + pad];
}

function toNumber(p: U): number {
  const f = zzfloat(p);
  return isdouble(f) ? f.d : NaN;
}
