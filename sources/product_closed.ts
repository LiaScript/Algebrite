import {
  cadr,
  caddr,
  Constants,
  COS,
  INF,
  isadd,
  isdouble,
  ismultiply,
  isNumericAtom,
  noexpand,
  ispower,
  isrational,
  PI,
  SUM,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { check_esc_flag, stop } from '../runtime/run';
import { symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { isNegative, isPositive } from './assume';
import { integer, nativeInt, rational } from './bignum';
import { coeff } from './coeff';
import { cosine } from './cos';
import { ycosh } from './cosh';
import { denominator } from './denominator';
import { Eval } from './eval';
import { factorial } from './factorial';
import { factorpoly } from './factorpoly';
import { gamma } from './gamma';
import { equaln, isinteger, ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { zzfloat } from './float';
import { factorsOf, isFn } from './integral_heuristic';
import { limit } from './limit';
import { makeList } from './list';
import { equal, yyexpand } from './misc';
import { divide, multiply, negate } from './multiply';
import { numerator } from './numerator';
import { power } from './power';
import { rationalize } from './rationalize';
import { simplify } from './simplify';
import { sine } from './sin';
import { ysinh } from './sinh';
import { subst } from './subst';
import { squareRoot } from './sum_symmetric';

/* Products of f(x) over x = a, ..., b with a symbolic bound, or b = inf. The
factors that are rational in x are split into (x+m)^e and irreducible
quadratics: factors with whole differences of the m telescope, the rest gives
factorials, or up to infinity Gamma values and

  product (1-t/j^2) = sin(pi*w)/(pi*w)  over j = 1, 2, ...,     w^2 = t
                    = cos(pi*w)         over j = 1/2, 3/2, ...

with sinh and cosh for t < 0. c^g(x) goes through the sum of g, cos(c*2^x)
through sin(2*u) = 2*sin(u)*cos(u).

*/

interface Linear {
  m: U;
  e: U;
}
interface Quadratic {
  b: U; // x^2+b*x+c
  c: U;
  e: U;
}
interface Factors {
  front: U;
  linear: Linear[];
  quadratic: Quadratic[];
}

const MAX_SHIFT = 50;
const SAMPLES = 20; // factors tested for their sign

export function closedProduct(f: U, x: U, a: U, b: U, infinite: boolean): U | null {
  try {
    return infinite ? infiniteProduct(f, x, a) : finiteProduct(f, x, a, b);
  } catch (e) {
    check_esc_flag();
    if (e instanceof Error && e.message.endsWith('divide by zero')) {
      throw e;
    }
    return null;
  }
}

const range = (from: number, to: number): number[] =>
  Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

const toNumber = (p: U): number => {
  const v = zzfloat(p);
  return isdouble(v) ? v.d : NaN;
};

const sumOf = (g: U, x: U, a: U, b: U): U | null => {
  const s = Eval(makeList(symbol(SUM), g, x, a, b));
  return Find(s, symbol(SUM)) || Find(s, symbol(INF)) ? null : s;
};

// the factors of f that have a product of their own: their product, and the
// remaining ones; null when one has none
function splitOff(f: U, x: U, a: U, b: U): { done: U; rest: U } | null {
  let done: U = Constants.one;
  let rest: U = Constants.one;
  for (const g of factorsOf(f)) {
    if (ispower(g) && !Find(cadr(g), x) && Find(caddr(g), x)) {
      const s = sumOf(caddr(g), x, a, b);
      if (!s) {
        return null;
      }
      done = multiply(done, power(cadr(g), s));
      continue;
    }
    const h = halvedAngles(g, x, a, b);
    if (h) {
      done = multiply(done, h);
    } else {
      rest = multiply(rest, g);
    }
  }
  return { done, rest };
}

// cos(u(x)) with u(x+1) = u(x)/2 or 2*u(x)
function halvedAngles(g: U, x: U, a: U, b: U): U | null {
  if (!isFn(g, COS) || !Find(g, x)) {
    return null;
  }
  const u = (v: U) => Eval(subst(cadr(g), x, v));
  const r = simplify(divide(u(add(x, Constants.one)), u(x)));
  const twice = (p: U) => multiply(integer(2), p);
  if (b === symbol(INF)) {
    return isHalf(r) ? divide(sine(twice(u(a))), twice(u(a))) : null;
  }
  const scale = power(integer(2), add(subtract(b, a), Constants.one));
  return isHalf(r)
    ? divide(sine(twice(u(a))), multiply(scale, sine(u(b))))
    : equaln(r, 2)
    ? divide(sine(twice(u(b))), multiply(scale, sine(u(a))))
    : null;
}

const isHalf = (r: U): boolean => equaln(multiply(integer(2), r), 1);

// f = front * product of (x+m)^e * product of (x^2+b*x+c)^e
function factorize(f: U, x: U): Factors | null {
  const result: Factors = { front: Constants.one, linear: [], quadratic: [] };
  const take = (p: U, e: U): boolean => {
    if (!Find(p, x)) {
      result.front = multiply(result.front, power(p, e));
      return true;
    }
    if (ismultiply(p)) {
      return p.tail().every((q) => take(q, e));
    }
    if (ispower(p) && !Find(caddr(p), x)) {
      return take(cadr(p), multiply(e, caddr(p)));
    }
    const k = ispolyexpandedform(p, x) ? coeff(p, x) : [];
    if (k.length === 2 || k.length === 3) {
      const lead = k[k.length - 1];
      result.front = multiply(result.front, power(lead, e));
      const [c, b] = k.map((v) => divide(v, lead));
      if (k.length === 2) {
        result.linear.push({ m: c, e });
      } else {
        result.quadratic.push({ b, c, e });
      }
      return true;
    }
    if (k.length > 3) {
      const q = factorpoly(p, x);
      return (ismultiply(q) || ispower(q)) && take(q, e);
    }
    return false;
  };
  const polynomial = (p: U, e: U): boolean => {
    const q = yyexpand(p);
    return take(Find(q, x) ? factorpoly(q, x) : q, e);
  };
  const takeFraction = (p: U, e: U): boolean =>
    polynomial(numerator(p), e) && polynomial(denominator(p), negate(e));
  const ok = factorsOf(f).every((g) => {
    const [base, e] = ispower(g) && !Find(caddr(g), x) ? [cadr(g), caddr(g)] : [g, Constants.one];
    return Find(base, x) ? takeFraction(rationalize(base), e) : take(base, e);
  });
  return ok ? result : null;
}

// the linear factors in groups whose m differ by integers
function groups(linear: Linear[]): { m: U; e: U; shift: number }[][] {
  const result: { m: U; e: U; shift: number }[][] = [];
  for (const { m, e } of linear) {
    const g = result.find((h) => !isNaN(nativeInt(simplify(subtract(m, h[0].m)))));
    if (g) {
      g.push({ m, e, shift: nativeInt(simplify(subtract(m, g[0].m))) });
    } else {
      result.push([{ m, e, shift: 0 }]);
    }
  }
  return result;
}

function finiteProduct(f: U, x: U, a: U, b: U): U | null {
  const split = splitOff(f, x, a, b);
  const F = split && factorize(split.rest, x);
  if (!F || F.quadratic.length > 0) {
    return null;
  }
  const one = Constants.one;
  let result = multiply(split.done, power(F.front, add(subtract(b, a), one)));
  for (const { m, e } of F.linear) {
    if (meetsZero(m, a)) {
      return isNegative(e) === true ? stop('divide by zero') : Constants.zero;
    }
  }
  for (const group of groups(F.linear)) {
    const first = Math.min(...group.map((p) => p.shift));
    const m0 = add(group[0].m, integer(first));
    let total: U = Constants.zero;
    for (const { e, shift } of group) {
      total = add(total, e);
      if (shift - first > MAX_SHIFT) {
        return null;
      }
      for (let j = 1; j <= shift - first; j++) {
        const at = (v: U) => add(add(v, m0), integer(j));
        result = noexpand(() => multiply(result, power(divide(at(b), at(subtract(a, one))), e)));
      }
    }
    if (!isZeroAtomOrTensor(total)) {
      result = noexpand(
        multiply,
        result,
        power(divide(below(add(b, m0)), below(add(subtract(a, one), m0))), total)
      );
    }
  }
  return result;
}

// x+m is 0 for some integer x >= a
function meetsZero(m: U, a: U): boolean {
  const first = nativeInt(add(a, m));
  return !isNaN(first) && first <= 0;
}

// p!, with (2*N)!/(4^N*N!) for p = N-1/2 without the factor Gamma(1/2), and
// Gamma(p+1) for other fractions such as n+1/3
function below(p: U): U {
  const N = add(p, rational(1, 2));
  // the 1/2 of n+1/2
  const constant = isadd(p) ? p.tail().find((q) => isNumericAtom(q)) : p;
  if (constant && isrational(constant) && !isinteger(constant) && isinteger(multiply(integer(2), constant))) {
    return divide(
      factorial(multiply(integer(2), N)),
      multiply(power(integer(2), multiply(integer(2), N)), factorial(N))
    );
  }
  return constant && isrational(constant) && !isinteger(constant)
    ? gamma(add(p, Constants.one))
    : factorial(p);
}

function infiniteProduct(f: U, x: U, a: U): U | null {
  const inf = symbol(INF);
  const from = nativeInt(a);
  if (isNaN(from)) {
    return null;
  }
  const vanishes = (p: U) =>
    isPositive(subtract(Constants.one, multiply(p, p))) === true ? Constants.zero : null;
  if (!Find(f, x)) {
    return vanishes(f) ?? power(f, inf);
  }
  const first = range(from, from + SAMPLES).map((k) => Eval(subst(f, x, integer(k))));
  if (first.some(isZeroAtomOrTensor)) {
    return Constants.zero;
  }
  // the product goes to infinity when its factors are positive
  const unbounded = () => (first.every((v) => isPositive(v) === true) ? inf : null);

  const L = limit(f, x, inf);
  if (!equaln(L, 1)) {
    const above = L === inf || isPositive(subtract(L, Constants.one)) === true;
    return above ? unbounded() : vanishes(L);
  }
  const split = splitOff(f, x, a, inf);
  const F = split && factorize(split.rest, x);
  if (!F) {
    return null;
  }
  if (![...F.linear, ...F.quadratic].every((p) => isinteger(p.e))) {
    return null;
  }
  const units: Linear[] = [];
  for (const { m, e } of F.linear) {
    const n = nativeInt(e);
    units.push(...range(0, Math.abs(n)).map(() => ({ m, e: integer(Math.sign(n)) })));
  }
  if (units.some((p) => meetsZero(p.m, a))) {
    return units.some((p) => meetsZero(p.m, a) && equaln(p.e, -1))
      ? stop('divide by zero')
      : Constants.zero;
  }

  // log(f) = s/x + O(1/x^2): the product goes to 0 or infinity for s != 0
  const s = simplify(
    [...units.map((p) => multiply(p.m, p.e)), ...F.quadratic.map((p) => multiply(p.b, p.e))].reduce(
      add,
      Constants.zero
    )
  );
  if (!isZeroAtomOrTensor(s)) {
    return isPositive(s) === true ? unbounded() : isNegative(s) === true ? Constants.zero : null;
  }

  // two factors x+m, x+n with m+n an integer are a quadratic like the others
  const isHalves = (m: U) => !isNaN(nativeInt(multiply(integer(2), m)));
  const quadratic = [...F.quadratic];
  const linear: Linear[] = [];
  for (const p of units) {
    const i = isHalves(p.m)
      ? -1
      : linear.findIndex(
          (q) => equal(p.e, q.e) && !isHalves(q.m) && !isNaN(nativeInt(simplify(add(p.m, q.m))))
        );
    if (i < 0) {
      linear.push(p);
    } else {
      const [q] = linear.splice(i, 1);
      quadratic.push({ b: simplify(add(p.m, q.m)), c: multiply(p.m, q.m), e: p.e });
    }
  }

  // from x = start on every j = x+b/2 and x+m is positive
  const least = [...quadratic.map((q) => divide(q.b, integer(2))), ...linear.map((p) => p.m)]
    .filter(isrational)
    .map((m) => 1 - Math.ceil(toNumber(m)));
  const start = Math.max(from, ...least);
  if (start - from > MAX_SHIFT) {
    return null;
  }
  let result = multiply(split.done, F.front);
  for (let k = from; k < start; k++) {
    const g = divide(Eval(subst(split.rest, x, integer(k))), F.front);
    result = multiply(result, g);
  }
  for (const { b, c, e } of quadratic) {
    if (isNaN(nativeInt(b))) {
      return null;
    }
    const half = divide(b, integer(2));
    const t = simplify(subtract(multiply(half, half), c));
    let g = squares(t, !isinteger(half));
    for (let j = add(integer(start - 1), half); isPositive(j) === true; j = subtract(j, Constants.one)) {
      g = divide(g, subtract(Constants.one, divide(t, multiply(j, j))));
    }
    result = multiply(result, power(g, e));
    linear.push({ m: half, e: multiply(integer(2), e) });
  }
  return linear.reduce(
    (acc: U, { m, e }) => multiply(acc, power(gamma(add(integer(start), m)), negate(e))),
    result
  );
}

// product of 1-t/j^2 over j = 1, 2, ... or j = 1/2, 3/2, ...
function squares(t: U, half: boolean): U {
  if (isZeroAtomOrTensor(t)) {
    return Constants.one;
  }
  const { y, negative } = squareRoot(t);
  const z = multiply(symbol(PI), y);
  return half
    ? negative ? ycosh(z) : cosine(z)
    : divide(negative ? ysinh(z) : sine(z), z);
}
