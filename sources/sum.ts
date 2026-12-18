import {
  caddddr,
  cadddr,
  caddr,
  cadr,
  Constants,
  FACTORIAL,
  INF,
  isadd,
  iscons,
  ispower,
  isdouble,
  isfactorial,
  ismultiply,
  isNumericAtom,
  isrational,
  issymbol,
  noexpand,
  Num,
  PI,
  SECRETX,
  U
} from '../runtime/defs';
import { count } from '../runtime/count';
import { Find } from '../runtime/find';
import { check_esc_flag, stop } from '../runtime/run';
import {
  collectUserSymbols,
  get_binding,
  set_binding,
  symbol,
  usr_symbol
} from '../runtime/symbol';
import { add, subtract } from './add';
import { integer, nativeInt, rational } from './bignum';
import { coeff } from './coeff';
import { Eval, evaluate_integer } from './eval';
import { factorpoly } from './factorpoly';
import {
  equaln,
  isinteger,
  isnegativenumber,
  ispolyexpandedform,
  ispolyfactoredorexpandedform,
  isZeroAtomOrTensor
} from './is';
import { apart } from './expand';
import { arctan } from './arctan';
import { arctanh } from './arctanh';
import { cosine } from './cos';
import { sine } from './sin';
import { ycosh } from './cosh';
import { ysinh } from './sinh';
import { denominator } from './denominator';
import { numerator } from './numerator';
import { logarithm } from './log';
import { derivative } from './derivative';
import { evalExactly, zzfloat } from './float';
import { zeta } from './zeta';
import { divide, multiply, negate } from './multiply';
import { power } from './power';
import { simplify } from './simplify';
import { subst } from './subst';
import { makeList } from './list';
import { checkArgCount, equal, exponential, yyexpand } from './misc';
import { constantSign, hasSymbol, isInteger, isPositive } from './assume';
import { binomial } from './binomial';
import { limit } from './limit';
import { rationalize } from './rationalize';
import { gosper } from './sum_gosper';
import { shiftedPower, squareRoot, symmetricSum } from './sum_symmetric';
import { linearTrig, trigSeries, trigSum } from './sum_trig';

// 'sum' function

export function Eval_sum(p1: U) {
  // exact even inside float(): a float inf bound would never end the loop
  return evalExactly(evalSum, p1);
}

function evalSum(p1: U): U {
  checkArgCount(p1, 4);
  // 1st arg
  const body = cadr(p1);

  // 2nd arg (index)
  const indexVariable = caddr(p1);
  if (!issymbol(indexVariable)) {
    stop('sum: 2nd arg?');
  }

  // 3rd arg (lower limit), 4th arg (upper limit)
  const j = evaluate_integer(cadddr(p1));
  const k = evaluate_integer(caddddr(p1));
  if (isNaN(j) || isNaN(k)) {
    return symbolicSum(p1, body, indexVariable);
  }

  // remember contents of the index
  // variable so we can put it back after the loop
  const p4 = get_binding(indexVariable);

  let temp: U = Constants.zero;
  try {
    for (let i = j; i <= k; i++) {
      set_binding(indexVariable, integer(i));
      temp = add(temp, Eval(body));
    }
  } finally {
    // put back the index variable to original content,
    // also when the body stops with an error
    set_binding(indexVariable, p4);
  }
  return temp;
}

// Closed form for a symbolic bound. The summand is split into its additive
// terms: the polynomial ones (in the index) are summed with power sums, every
// other term must be geometric. Anything else is returned unevaluated. As in
// other CAS, the formula is given without knowing whether b >= a.
function symbolicSum(p1: U, body: U, x: U): U {
  // the index must be unbound while the summand is taken apart
  const saved = get_binding(x);
  set_binding(x, x);
  try {
    const f = linearTrig(Eval(body), x);
    const a = Eval(cadddr(p1));
    const b = Eval(caddddr(p1));
    // numeric bounds that are not integers: the closed forms below assume
    // integer steps from a to b, sum(k,k,1/2,3) is not F(3) - F(-1/2)
    if ([a, b].some((p) => isNumericAtom(p) && isNaN(nativeInt(p)))) {
      return p1;
    }
    if (hasIntegerPole(f, x, a)) {
      stop('divide by zero');
    }
    const row = binomialRow(f, x, a, b);
    if (row) {
      return row;
    }
    let terms = isadd(f) ? f.tail() : [f];
    const isPoly = (t: U) => !Find(t, x) || ispolyexpandedform(t, x);
    if (b === symbol(INF)) {
      return infiniteSum(p1, terms, x, a);
    }

    // rational terms are summed together: their partial fractions may telescope
    const rationalTerms = terms.filter((t) => !isPoly(t) && isRationalIn(t, x));
    let telescoped: U = Constants.zero;
    if (rationalTerms.length > 0) {
      const r = telescope(rationalTerms.reduce(add, Constants.zero), x, a, b);
      if (r !== null) {
        telescoped = r;
        terms = terms.filter((t) => !rationalTerms.includes(t));
        if (terms.length === 0) {
          return telescoped;
        }
      }
    }

    let result = polynomialSum(
      terms.filter(isPoly).reduce(add, Constants.zero),
      x,
      a,
      b
    );
    // term by term, and the terms together when one has no closed form of
    // its own: (k+1)! - k!
    const rest = terms.filter((t) => !isPoly(t));
    const closed = rest.map(
      (t) => trigSum(t, x, a, b) || geometricSum(t, x, a, b) || gosperSum(t, x, a, b)
    );
    if (closed.every((g) => g)) {
      return closed.reduce(add, add(telescoped, result));
    }
    const together =
      rest.length > 1 && gosperSum(rest.reduce(add, Constants.zero), x, a, b);
    return together ? add(add(telescoped, result), together) : p1;
  } finally {
    set_binding(x, saved);
  }
}

// A factorial over the index and a symbol of the limits, as in
// binomial(n,k) summed up to n: the antidifference of Gosper's algorithm has
// poles there, (-1)^k*binomial(n,k) would come out as 0 also for n = 0.
function mixesIndexAndLimits(t: U, x: U, limits: U[]): boolean {
  const syms: U[] = [];
  limits.forEach((l) => collectUserSymbols(l, syms));
  const mixes = (p: U): boolean =>
    iscons(p) &&
    ((isfactorial(p) && Find(p, x) && syms.some((v) => Find(p, v))) ||
      p.tail().some(mixes));
  return mixes(t);
}

function hasFactorial(p: U): boolean {
  return iscons(p) && (isfactorial(p) || p.tail().some(hasFactorial));
}

// Gosper's antidifference; a summand that stops somewhere on the way has none
function antidifference(t: U, x: U, limits: U[]): U | null {
  if (mixesIndexAndLimits(t, x, limits)) {
    return null;
  }
  try {
    return gosper(t, x);
  } catch (e) {
    return null;
  }
}

// sum_{x=a}^{b} t = z(b+1) - z(a) for the antidifference z of Gosper
function gosperSum(t: U, x: U, a: U, b: U): U | null {
  const z = antidifference(t, x, [a, b]);
  const lower = z && lowerValue(z, t, x, a);
  return (
    lower &&
    subtract(simplify(Eval(subst(z, x, add(b, Constants.one)))), lower)
  );
}

// z(a), or z(a+1) - t(a) where z(a) runs into the factorial of a negative
// integer: x!/(6*(x-3)!) at x = 2 is 0, but not for the evaluator
function lowerValue(z: U, t: U, x: U, a: U): U | null {
  const at = (p: U, v: U) => simplify(Eval(subst(p, x, v)));
  const hasPole = (p: U): boolean =>
    iscons(p) &&
    ((isfactorial(p) && isnegativenumber(cadr(p))) || p.tail().some(hasPole));
  const direct = at(z, a);
  if (!hasPole(direct)) {
    return direct;
  }
  const next = subtract(at(z, add(a, Constants.one)), at(t, a));
  return hasPole(next) ? null : next;
}

// sum_{x=a}^{inf} t = lim z - z(a). With t(x+1)/t(x) -> rho, abs(rho) < 1,
// t decays geometrically and so does z, a rational multiple of t; for
// rho = 1 the limit of z is tried. A symbolic rho (k*x^k) is taken as
// abs(rho) < 1, as for the geometric series: the formula holds where the
// series converges.
function gosperSeries(t: U, x: U, a: U): Series {
  const z = antidifference(t, x, [a]);
  if (!z) {
    return null;
  }
  const next = Eval(subst(t, x, add(x, Constants.one)));
  const atInf = (p: U): U | null => {
    try {
      return limit(p, x, symbol(INF));
    } catch (e) {
      return null; // no limit found
    }
  };
  const rho = atInf(simplify(divide(next, t)));
  const size = !rho || Find(rho, x)
    ? NaN
    : Find(rho, symbol(INF))
    ? Infinity
    : ratioSize(rho);
  if (size > 1) {
    return DIVERGES;
  }
  const end = size < 1 ? Constants.zero : size === 1 ? atInf(z) : null;
  if (!end || Find(end, symbol(INF)) || Find(end, x)) {
    return null;
  }
  const lower = lowerValue(z, t, x, a);
  return lower && subtract(end, lower);
}

// The whole row of binomial coefficients, from the binomial theorem
//   sum_{x=0}^{b} binomial(b,x)*y^x = (1+y)^b
// and theta = y*d/dy, which multiplies the summand by x:
//   sum p(x)*r^x*binomial(b,x) = p(theta) (1+y)^b at y = r,
// and sum binomial(b,x)^2 = binomial(2*b,b). For r = -1 the row adds up to
// 0^b, which is 0 only for an integer b >= 1. Terms that a lower limit
// above 0 skips are subtracted.
function binomialRow(f: U, x: U, a: U, b: U): U | null {
  const from = nativeInt(a);
  if (
    b === symbol(INF) ||
    isNumericAtom(b) ||
    !(from >= 0 && from <= MAX_SKIPPED) ||
    !hasFactorial(f)
  ) {
    return null;
  }
  // only for a summand of the right shape: 1/x has no value at 0
  const head = () => {
    let acc: U = Constants.zero;
    for (let j = 0; j < from; j++) {
      acc = add(acc, Eval(subst(f, x, integer(j))));
    }
    return acc;
  };
  const row = binomial(b, x);
  const q = simplify(divide(f, row));
  const square = simplify(divide(q, row));
  if (!Find(square, x)) {
    return subtract(
      multiply(square, binomial(multiply(integer(2), b), b)),
      head()
    );
  }

  const split = splitPower(q, x, (p) => !Find(p, x) || ispolyexpandedform(p, x));
  if (!split) {
    return null;
  }
  const { p, r } = split;
  if (isZeroAtomOrTensor(simplify(add(r, Constants.one)))) {
    return !Find(p, x) && isPositive(b) && isInteger(b) ? negate(head()) : null;
  }
  const y = symbol(SECRETX);
  let g: U = power(add(Constants.one, y), b);
  let total: U = Constants.zero;
  for (const c of coeff(p, x)) {
    total = add(total, multiply(c, g));
    g = multiply(y, derivative(g, y));
  }
  return subtract(simplify(Eval(subst(total, y, r))), head());
}

// q = p(x)*r^x for integers x, p must have the wanted shape. Read off the
// factors, b^(c*x+d) = b^d*(b^c)^x, since simplify does not see that
// (2*y)^(2*x) is 4^x*y^(2*x). r keeps its factors, (y-1)^2 has a square root.
export function splitPower(q: U, x: U, shape: (p: U) => boolean): { p: U; r: U } | null {
  const strip = (u: U): { p: U; r: U } => {
    const whole = { p: u, r: Constants.one };
    if (!Find(u, x)) {
      return whole;
    }
    if (ismultiply(u)) {
      const parts = u.tail().map(strip);
      return {
        p: parts.map((f) => f.p).reduce(multiply, Constants.one),
        r: noexpand(() => parts.map((f) => f.r).reduce(multiply, Constants.one))
      };
    }
    if (isadd(u)) {
      const parts = u.tail().map(strip);
      return parts.every((f) => equal(f.r, parts[0].r))
        ? { p: parts.map((f) => f.p).reduce(add, Constants.zero), r: parts[0].r }
        : whole;
    }
    if (ispower(u)) {
      const [b, e] = [cadr(u), caddr(u)];
      if (!Find(e, x)) {
        const f = strip(b);
        return { p: power(f.p, e), r: noexpand(power, f.r, e) };
      }
      const exponent = yyexpand(e);
      const c = !Find(b, x) && ispolyexpandedform(exponent, x) ? coeff(exponent, x) : [];
      if (c.length === 2) {
        return { p: power(b, c[0]), r: noexpand(power, b, c[1]) };
      }
    }
    return whole;
  };
  const { p, r } = strip(q);
  const expanded = yyexpand(simplify(p));
  return shape(expanded) ? { p: expanded, r } : null;
}

// sum_{i=a}^{b} f(i) = F(b) - F(a-1), with F built from power sums.
function polynomialSum(f: U, x: U, a: U, b: U): U {
  const c = coeff(f, x);
  const upper = powerSums(b, c.length - 1);
  const lower = powerSums(subtract(a, Constants.one), c.length - 1);
  return c.reduce(
    (acc: U, cp, p) => add(acc, multiply(cp, subtract(upper[p], lower[p]))),
    Constants.zero
  );
}

// A term is geometric when t(x+1)/t(x) is free of x; the sum is then
// t(a) * (r^(b-a+1) - 1) / (r - 1). Returns null for any other term.
function geometricSum(t: U, x: U, a: U, b: U): U | null {
  const next = Eval(subst(t, x, add(x, Constants.one)));
  const r = simplify(divide(next, t));
  if (Find(r, x) || equaln(r, 1)) {
    return null;
  }
  const count = add(subtract(b, a), Constants.one);
  return simplify(
    divide(
      multiply(
        Eval(subst(t, x, a)),
        subtract(power(r, count), Constants.one)
      ),
      subtract(r, Constants.one)
    )
  );
}

// S[p] = sum_{i=1}^{n} i^p for p = 0..maxP, from the telescoping identity
// (n+1)^(p+1) - 1 = sum_{j=0}^{p} C(p+1,j) * S[j].
function powerSums(n: U, maxP: number): U[] {
  const S: U[] = [];
  for (let p = 0; p <= maxP; p++) {
    let t = subtract(
      power(add(n, Constants.one), integer(p + 1)),
      Constants.one
    );
    let binom: U = Constants.one; // C(p+1, j), exact: beyond 2^53 from degree 56 on
    for (let j = 0; j < p; j++) {
      t = subtract(t, multiply(binom, S[j]));
      binom = divide(multiply(binom, integer(p + 1 - j)), integer(j + 1));
    }
    S.push(divide(t, integer(p + 1)));
  }
  return S;
}

// a value, null when there is no closed form, or the series diverges
const DIVERGES = 'diverges';
type Series = U | null | typeof DIVERGES;

// sum_{x=a}^{inf}: the polynomial and rational terms are summed together,
// each other term must be geometric (t(a)/(1-r)), an exponential series
// c*r^x/x! (c*exp(r)) or have an antidifference. Divergence is judged on the
// whole summand: one divergent part among convergent ones makes the series
// diverge, next to a part without closed form it says nothing, 1/x and
// -log(1+1/x) add up to Euler's constant.
function infiniteSum(p1: U, terms: U[], x: U, a: U): U {
  const isRational = (t: U) =>
    !Find(t, x) || ispolyexpandedform(t, x) || isRationalIn(t, x);
  let parts: { t: U; g: Series }[] = terms
    .filter((t) => !isRational(t) && !isZeroAtomOrTensor(t))
    .map((t) => ({
      t,
      g:
        trigSeries(t, x, a) ||
        infiniteTerm(t, x, a) ||
        gosperSeries(t, x, a) ||
        powerSeries(t, x, a)
    }));
  if (parts.some((p) => p.g === null)) {
    // (-1)^x*(2*x+1)/(x^2+x+1): the two terms only together
    const signed = parts.map((p) => alternatingFactor(p.t, x));
    const rest = signed.filter((R) => R);
    if (rest.length > 0) {
      const g = alternatingSeries(rest.reduce(add, Constants.zero), x, a);
      parts = parts.filter((_, i) => !signed[i]);
      parts.push({ t: rest.reduce((s, R) => add(s, multiply(power(Constants.negOne, x), R)), Constants.zero), g });
    }
  }
  const R = terms.filter(isRational).reduce(add, Constants.zero);
  if (!isZeroAtomOrTensor(R)) {
    parts.push(...rationalSeries(R, x, a));
  }
  if (parts.some((p) => p.g === null)) {
    return p1;
  }
  const sum = parts.reduce(
    (acc: U, p) => (p.g === DIVERGES ? acc : add(acc, p.g)),
    Constants.zero
  );
  // (k+1)*x^k is summed as k*x^k and x^k, with the same denominator
  const result = hasSymbol(denominator(sum))
    ? [simplify(sum), rationalize(simplify(sum))].reduce((u, v) => (count(v) < count(u) ? v : u), sum)
    : sum;
  const divergent = parts.filter((p) => p.g === DIVERGES).map((p) => p.t);
  if (divergent.length > 1) {
    // 2^x - 2^(x+1)/2: parts the evaluator did not combine may cancel
    const D = simplify(divergent.reduce(add, Constants.zero));
    const left = isadd(D) ? D.tail() : [D];
    if (isZeroAtomOrTensor(D)) {
      return result;
    }
    const merged = left.length < divergent.length ? left : mergeGeometric(divergent, x, a);
    if (merged !== undefined) {
      const rest = merged.length ? infiniteSum(p1, merged, x, a) : Constants.zero;
      return rest === p1 ? p1 : add(result, rest);
    }
    // what is left grows differently: geometric parts with different
    // ratios (abs(r) >= 1), polynomials, hypergeometric terms
  }
  if (divergent.length > 0) {
    stop('sum: the series diverges');
  }
  return result;
}

// Divergent geometric parts c*r^x with the same ratio, which simplify does
// not see (4^x and 2^(2*x), 2^x*3^x and 6^x), as one part (c1+c2)*r^x,
// dropped when c1+c2 is 0; a ratio 1 makes a constant, for the rational
// part ((2+sqrt(3))^x*(2-sqrt(3))^x - 1 + 1/x^2 is 1/x^2). Equal means
// equal after simplify or, for constants, a certified difference of 0.
// undefined when nothing merges.
function mergeGeometric(terms: U[], x: U, a: U): U[] | undefined {
  const same = (u: U, v: U) => {
    const d = simplify(subtract(u, v));
    return isZeroAtomOrTensor(d) || (!hasSymbol(d) && constantSign(d) === 0);
  };
  const at = (t: U, v: U) => Eval(subst(t, x, v));
  const groups: { r: U; c: U }[] = [];
  const other: U[] = [];
  let changed = false;
  for (const t of terms) {
    const r = simplify(divide(at(t, add(x, Constants.one)), t));
    if (Find(r, x)) {
      other.push(t);
      continue;
    }
    // t = t(a)*r^(x-a)
    const c = at(t, a);
    if (same(r, Constants.one)) {
      other.push(c);
      changed = true;
      continue;
    }
    const g = groups.find((h) => same(h.r, r));
    if (g) {
      g.c = add(g.c, c);
      changed = true;
    } else {
      groups.push({ r, c });
    }
  }
  if (!changed) {
    return undefined;
  }
  const geometric = groups
    .filter((g) => !same(g.c, Constants.zero))
    .map((g) => multiply(g.c, power(g.r, subtract(x, a))));
  return [...geometric, ...other];
}

// A rational summand converges when the degree of its denominator exceeds
// the degree of the numerator by 2 or more, whatever its partial fractions
// do one by one: 1/(x*(2*x+1)) = 1/x - 2/(2*x+1). Then the partial fractions
// with a simple pole are summed together, the others one by one as p-series
// c/x^s through zeta.
function rationalSeries(R: U, x: U, a: U): { t: U; g: Series }[] {
  const q = rationalize(R);
  const degree = (p: U) => coeff(yyexpand(p), x).length - 1;
  if (degree(denominator(q)) - degree(numerator(q)) < 2) {
    return [{ t: R, g: DIVERGES }];
  }
  const P = apart(R, x);
  const fractions = isadd(P) ? P.tail() : [P];
  const simple = fractions.filter((t) => degree(denominator(t)) === 1);
  const parts = fractions
    .filter((t) => !simple.includes(t))
    .map((t) => {
      const g = Find(t, x)
        ? shiftedPower(t, x, a, false) ||
          symmetric(t, x, a, false) ||
          gosperSeries(t, x, a)
        : null;
      return { t, g: g === DIVERGES ? null : g };
    });
  if (simple.length > 0) {
    const t = simple.reduce(add, Constants.zero);
    parts.push({ t, g: telescope(t, x, a, symbol(INF)) });
  }
  // k/(k^4+k^2+1), 1/(k^4+4): only the fractions together have a closed form
  if (parts.some(({ g }) => g === null || Find(g as U, usr_symbol('digamma')))) {
    const g = symmetric(R, x, a, false) || gosperSeries(R, x, a);
    if (g && g !== DIVERGES) {
      return [{ t: R, g }];
    }
  }
  return parts;
}

// a pole on the way to the formula, or a root that factorpoly stops at
function symmetric(R: U, x: U, a: U, alternating: boolean): U | null {
  try {
    return symmetricSum(R, x, a, alternating);
  } catch (e) {
    check_esc_flag();
    return null;
  }
}

// R for a term (-1)^x*R(x) with a rational R
function alternatingFactor(t: U, x: U): U | null {
  const split = findSign(t, x) && splitPower(t, x, isRationalFunction(x));
  return split && equaln(split.r, -1) ? split.p : null;
}

export const isRationalFunction = (x: U) => (p: U): boolean =>
  [numerator(p), denominator(p)].every((q) => !Find(q, x) || ispolyfactoredorexpandedform(q, x));

// sum_{x=a}^{inf} (-1)^x*R(x) for a rational R. The partial fractions with a
// simple pole are, two terms at a time,
//   sum (-1)^x/(x+m) = (-1)^a/2*(digamma((a+m+1)/2) - digamma((a+m)/2))
function alternatingSeries(R: U, x: U, a: U): Series {
  const from = nativeInt(a);
  if (isNaN(from)) {
    return null;
  }
  const degree = (p: U) => coeff(yyexpand(p), x).length - 1;
  if (degree(denominator(R)) <= degree(numerator(R))) {
    return DIVERGES;
  }
  const P = apart(R, x);
  let sum: U = Constants.zero;
  for (const part of isadd(P) ? P.tail() : [P]) {
    const k = coeff(yyexpand(denominator(part)), x);
    const m = k.length === 2 ? divide(k[0], k[1]) : null;
    let g = shiftedPower(part, x, a, true);
    if (!g && m && isrational(m)) {
      const half = rational(1, 2);
      const at = [add(add(a, m), Constants.one), add(a, m)].map((v) => multiply(v, half));
      const exact = at.map(digammaPlusEuler);
      const psi = exact.every((v) => v !== null)
        ? exact
        : at.map((v) => makeList(usr_symbol('digamma'), v));
      const c = divide(multiply(numerator(part), half), k[1]);
      g = multiply(from % 2 === 0 ? c : negate(c), subtract(psi[0], psi[1]));
    }
    g = g || symmetric(part, x, a, true);
    if (!g) {
      return symmetric(R, x, a, true);
    }
    sum = add(sum, g);
  }
  return sum;
}

// more terms than this are not subtracted from a known series
const MAX_SKIPPED = 1000;

// shortcut: 50 symbolic terms x^j, more take seconds to simplify
const maxSkipped = (r: U) => (hasSymbol(r) ? 50 : MAX_SKIPPED);

function infiniteTerm(t: U, x: U, a: U): Series {
  const at = (v: U) => Eval(subst(t, x, v));
  const next = at(add(x, Constants.one));
  // the terms below the lower bound, for series known from 0 or 1 on
  const skipped = (from: number): U | null => {
    const n = nativeInt(a);
    if (isNaN(n) || n < from || n - from > MAX_SKIPPED) {
      return null;
    }
    let acc: U = Constants.zero;
    for (let j = from; j < n; j++) {
      acc = add(acc, at(integer(j)));
    }
    return acc;
  };

  let r = simplify(divide(next, t));
  if (hasFactorial(r)) {
    // binomial(2*k,k): (k!)^2/((k+1)!)^2 is left by simplify
    const shifted = makeList(symbol(FACTORIAL), add(x, Constants.one));
    const product = multiply(add(x, Constants.one), makeList(symbol(FACTORIAL), x));
    r = simplify(Eval(subst(r, shifted, product)));
  }
  if (!Find(r, x)) {
    const f = zzfloat(r);
    if (isdouble(f) && Math.abs(f.d) >= 1) {
      return DIVERGES;
    }
    return simplify(divide(at(a), subtract(Constants.one, r)));
  }

  // t(x+1)/t(x) = q/(x+1): c*q^x/x!
  const q = simplify(multiply(r, add(x, Constants.one)));
  if (!Find(q, x)) {
    const head = skipped(0);
    return head && subtract(multiply(at(Constants.zero), exponential(q)), head);
  }

  // q = r*(x+c): the binomial series t(0)*(1-r)^(-c), binomial(n,k)*y^k
  const b = ispolyexpandedform(yyexpand(q), x) ? coeff(yyexpand(q), x) : [];
  if (b.length === 2 && !isZeroAtomOrTensor(b[0]) && ratioSize(b[1]) < 1) {
    const head = skipped(0);
    const sum = power(subtract(Constants.one, b[1]), simplify(negate(divide(b[0], b[1]))));
    return head && subtract(multiply(at(Constants.zero), sum), head);
  }

  // (-1)^x*c/x^s = -c*eta(s), eta(1) = log(2), eta(s) = (1-2^(1-s))*zeta(s)
  // the factor (-1)^(x+c), c an integer, is (-1)^c*(-1)^x
  const alternating = findSign(t, x);
  if (alternating !== undefined) {
    const u = simplify(divide(t, alternating));
    const su = simplify(negate(divide(multiply(x, derivative(u, x)), u)));
    const cu = isrational(su) && isPositive(su) ? simplify(multiply(u, power(x, su))) : x;
    const head = skipped(1);
    const shift = Eval(power(Constants.negOne, subtract(caddr(alternating), x)));
    if (findSign(u, x) === undefined && isNumericAtom(shift) && Find(cu, x)) {
      const g = leibniz(yyexpand(simplify(divide(Constants.one, u))), x, a);
      return g && multiply(shift, g);
    }
    if (findSign(u, x) !== undefined || Find(cu, x) || !head || !isNumericAtom(shift)) {
      return null;
    }
    const eta = equaln(su, 1)
      ? logarithm(integer(2))
      : multiply(
          subtract(Constants.one, power(integer(2), subtract(Constants.one, su))),
          zeta(su)
        );
    return subtract(negate(multiply(multiply(shift, cu), eta)), head);
  }

  // c/x^s: s = -x*t'/t
  const s = simplify(negate(divide(multiply(x, derivative(t, x)), t)));
  if (isrational(s) && isPositive(s)) {
    if (toNumber(s) <= 1) {
      return DIVERGES;
    }
    const c = simplify(multiply(t, power(x, s)));
    const head = skipped(1);
    return head && !Find(c, x) ? subtract(multiply(c, zeta(s)), head) : null;
  }
  return null;
}

// abs(r) of the ratio of a power series, 0 for a symbolic one: the formula
// holds where the series converges. NaN for a complex constant.
function ratioSize(r: U): number {
  return hasSymbol(r) ? 0 : Math.abs(toNumber(r));
}

// sum_{x=a}^{inf} p(x)*r^x with p rational in x or p polynomial over a factorial
function powerSeries(t: U, x: U, a: U): Series {
  const from = nativeInt(a);
  if (isNaN(from)) {
    return null;
  }
  const found: U[] = [];
  const collect = (p: U) => {
    if (iscons(p)) {
      if (isfactorial(p) && Find(p, x) && !found.some((q) => equal(p, q))) {
        found.push(p);
      }
      p.tail().forEach(collect);
    }
  };
  collect(t);
  return found.length === 0
    ? rationalPowerSeries(t, x, from)
    : found.length === 1
    ? factorialSeries(t, found[0], x, from)
    : null;
}

// Partial fractions c/(x+m) of p(x), with j = x+s:
//   m = s:     r^(-s)*sum r^j/j,       sum_{j>=1} r^j/j = -log(1-r)
//   m = s+1/2: r^(-s)*sum r^j/(j+1/2), sum_{j>=0} r^j/(j+1/2)
//              = 2*arctanh(y)/y for r = y^2, 2*arctan(y)/y for r = -y^2
function rationalPowerSeries(t: U, x: U, from: number): Series {
  const split = splitPower(t, x, isRationalFunction(x));
  if (!split) {
    return null;
  }
  const { p, r } = split;
  const size = ratioSize(r);
  if (size > 1) {
    return DIVERGES;
  }
  if (!(size <= 1) || equaln(r, 1)) {
    return null;
  }
  const P = apart(p, x);
  let result: U = Constants.zero;
  let polynomial: U = Constants.zero;
  for (const part of isadd(P) ? P.tail() : [P]) {
    const d = denominator(part);
    if (!Find(d, x)) {
      polynomial = add(polynomial, part);
      continue;
    }
    const k = coeff(yyexpand(d), x);
    const twice =
      k.length === 2 && !Find(numerator(part), x)
        ? nativeInt(divide(multiply(integer(2), k[0]), k[1]))
        : NaN;
    if (isNaN(twice)) {
      return null;
    }
    const s = Math.floor(twice / 2);
    const odd = twice % 2 !== 0;
    const first = odd ? 0 : 1;
    const start = from + s;
    if (Math.abs(start - first) > maxSkipped(r) || (!odd && start < 1)) {
      return null;
    }
    let series: U;
    if (odd) {
      const { y, negative } = squareRoot(r);
      series = divide(multiply(integer(2), negative ? arctan(y) : arctanh(y)), y);
    } else {
      series = negate(logarithm(yyexpand(subtract(Constants.one, r))));
    }
    const term = (j: number) =>
      divide(power(r, integer(j)), odd ? rational(2 * j + 1, 2) : integer(j));
    for (let j = first; j < start; j++) {
      series = subtract(series, term(j));
    }
    for (let j = start; j < first; j++) {
      series = add(series, term(j));
    }
    result = add(
      result,
      multiply(divide(numerator(part), k[1]), multiply(power(r, integer(-s)), series))
    );
  }
  if (!isZeroAtomOrTensor(polynomial)) {
    const q = multiply(polynomial, power(r, x));
    const g = infiniteTerm(q, x, integer(from)) || gosperSeries(q, x, integer(from));
    if (g === null || g === DIVERGES) {
      return g;
    }
    result = add(result, g);
  }
  return hasSymbol(result) ? simplify(result) : result;
}

// sum p(x)*r^x/(q*x+s)! for q = 1, 2: with n = q*x+s and r = y^q the series
//   S(y) = sum_{n>=0} y^(n-s)/n!  (for q = 2: over the n of the parity of s)
// is y^(-s) times exp, cosh or sinh, for r = -y^2 cos or sin, and
// theta = r*d/dr = y/q*d/dy multiplies each term by x. Terms below the lower
// limit are subtracted.
function factorialSeries(t: U, F: U, x: U, from: number): U | null {
  const arg = yyexpand(cadr(F));
  const k = ispolyexpandedform(arg, x) ? coeff(arg, x) : [];
  const [s, q] = k.map(nativeInt);
  if (k.length !== 2 || isNaN(s) || (q !== 1 && q !== 2)) {
    return null;
  }
  const rest = simplify(multiply(t, F));
  if (hasFactorial(rest)) {
    return null;
  }
  const split = splitPower(rest, x, (p) => !Find(p, x) || ispolyexpandedform(p, x));
  const first = -Math.floor(s / q); // 1/n! = 0 for n < 0
  if (!split || Math.abs(from - first) > maxSkipped(split.r)) {
    return null;
  }
  const { p, r } = split;
  const { y, negative } = q === 1 ? { y: r, negative: false } : squareRoot(r);
  const Y = symbol(SECRETX);
  const even = s % 2 === 0;
  const base =
    q === 1
      ? exponential(Y)
      : negative
      ? even ? cosine(Y) : sine(Y)
      : even ? ycosh(Y) : ysinh(Y);
  let g = multiply(power(Y, integer(-s)), base);
  if (negative && first % 2 !== 0) {
    g = negate(g);
  }
  let total: U = Constants.zero;
  for (const c of coeff(p, x)) {
    total = add(total, multiply(c, g));
    g = divide(multiply(Y, derivative(g, Y)), integer(q));
  }
  let result = Eval(subst(total, Y, y));
  for (let j = first; j < from; j++) {
    result = subtract(result, Eval(subst(t, x, integer(j))));
  }
  return simplify(result);
}

// sum_{x=a}^{inf} (-1)^x/(c1*x+c0) with 2*c0/c1 an integer, shifted to the
// alternating harmonic series -log(2) = sum_{j>=1} (-1)^j/j (c0/c1 = s) or to
// the Leibniz series pi/4 = sum_{j>=0} (-1)^j/(2*j+1) (c0/c1 = s + 1/2):
// j = x + s, and the terms below j = a + s are subtracted.
function leibniz(inverse: U, x: U, a: U): U | null {
  if (!ispolyexpandedform(inverse, x)) {
    return null;
  }
  const c = coeff(inverse, x);
  const twice = c.length === 2 ? nativeInt(simplify(divide(multiply(integer(2), c[0]), c[1]))) : NaN;
  const from = nativeInt(a);
  if (isNaN(twice) || isNaN(from)) {
    return null;
  }
  const odd = twice % 2 !== 0;
  const s = Math.floor(twice / 2);
  const first = odd ? 0 : 1;
  if (from + s < first || from + s > MAX_SKIPPED) {
    return null;
  }
  const term = (j: number) =>
    divide(integer(j % 2 === 0 ? 1 : -1), integer(odd ? 2 * j + 1 : j));
  let series: U = odd
    ? divide(symbol(PI), integer(4))
    : negate(logarithm(integer(2)));
  for (let j = first; j < from + s; j++) {
    series = subtract(series, term(j));
  }
  return divide(
    multiply(integer((s % 2 === 0 ? 1 : -1) * (odd ? 2 : 1)), series),
    c[1]
  );
}

// the factor (-1)^g of t with g = x + constant
function findSign(t: U, x: U): U | undefined {
  if (!iscons(t)) {
    return undefined;
  }
  if (
    ispower(t) &&
    equal(cadr(t), Constants.negOne) &&
    equaln(derivative(caddr(t), x), 1)
  ) {
    return t;
  }
  for (const q of t.tail()) {
    const r = findSign(q, x);
    if (r !== undefined) {
      return r;
    }
  }
  return undefined;
}

function isRationalIn(t: U, x: U): boolean {
  const isPoly = (p: U) => !Find(p, x) || ispolyfactoredorexpandedform(p, x);
  return Find(denominator(t), x) && isPoly(numerator(t)) && isPoly(denominator(t));
}

// sum_{x=a}^{b} R(x) for a rational R whose partial fractions are all
// c/(x+m) with numbers m: within a group of poles that differ by integers
//   sum 1/(x+m0+d) = H(b+m0) - H(a+m0-1)
//                    + sum_{j=1..d} 1/(b+m0+j) - sum_{j=1..d} 1/(a+m0-1+j),
// so the harmonic parts cancel when the coefficients of the group add up to
// 0 and a finite number of terms is left. With b = inf the terms in b vanish,
// and the groups that do not add up to 0 (the caller has checked that the
// series converges, so all of them together do) give
//   sum_{x>=a} sum_i c_i/(x+m_i) = -sum_i c_i*digamma(a+m_i),
// exactly where digamma is known up to Euler's constant, which drops out.
// null when R has another shape.
function telescope(R: U, x: U, a: U, b: U): U | null {
  const infinite = b === symbol(INF);
  const P = apart(R, x);
  const fractions: { c: U; m: Num }[] = [];
  for (const part of isadd(P) ? P.tail() : [P]) {
    const k = coeff(denominator(part), x);
    const num = numerator(part);
    if (k.length !== 2 || Find(num, x)) {
      return null;
    }
    const m = divide(k[0], k[1]);
    if (!isrational(m)) {
      return null;
    }
    fractions.push({ c: divide(num, k[1]), m });
  }
  const frac = (m: Num) => subtract(m, integer(Math.floor(toNumber(m))));
  let result: U = Constants.zero;
  const done: U[] = [];
  const loose: { c: U; m: Num }[] = [];
  for (const f of fractions) {
    const key = frac(f.m);
    if (done.some((d) => equal(d, key))) {
      continue;
    }
    done.push(key);
    const group = fractions.filter((g) => equal(frac(g.m), key));
    const total = group.reduce((acc: U, g) => add(acc, g.c), Constants.zero);
    if (!isZeroAtomOrTensor(simplify(total))) {
      if (!infinite) {
        return null;
      }
      loose.push(...group);
      continue;
    }
    const m0 = group.reduce((min, g) => (toNumber(g.m) < toNumber(min) ? g.m : min), group[0].m);
    for (const g of group) {
      const d = Math.round(toNumber(g.m) - toNumber(m0));
      for (let j = 1; j <= d; j++) {
        const lower = divide(g.c, add(add(subtract(a, Constants.one), m0), integer(j)));
        const upper = infinite
          ? Constants.zero
          : divide(g.c, add(add(b, m0), integer(j)));
        result = add(result, subtract(upper, lower));
      }
    }
  }
  if (loose.length === 0) {
    return result;
  }
  const total = loose.reduce((acc: U, g) => add(acc, g.c), Constants.zero);
  if (!isZeroAtomOrTensor(simplify(total))) {
    return null;
  }
  const at = loose.map((g) => add(a, g.m));
  const exact = at.map(digammaPlusEuler);
  const psi = exact.every((v) => v !== null)
    ? exact
    : at.map((v) => makeList(usr_symbol('digamma'), v));
  return loose.reduce(
    (acc: U, g, i) => subtract(acc, multiply(g.c, psi[i])),
    result
  );
}

// digamma(r) + Euler's constant for r = n + p/q with q = 1, 2, 3, 4 or 6,
// from Gauss's digamma theorem
//   digamma(p/q) = -gamma - log(2*q) - pi/2*cot(pi*p/q)
//                  + 2*sum_{j<q/2} cos(2*pi*j*p/q)*log(sin(pi*j/q))
// and digamma(r+1) = digamma(r) + 1/r. null for other r and at the poles.
function digammaPlusEuler(r: U): U | null {
  if (!isrational(r)) {
    return null;
  }
  const q = nativeInt(denominator(r));
  let n = Math.floor(toNumber(r));
  let f: U = subtract(r, integer(n)); // 0 < f <= 1
  if (isZeroAtomOrTensor(f)) {
    f = Constants.one;
    n--;
  }
  if (![1, 2, 3, 4, 6].includes(q) || (q === 1 && n < 0) || Math.abs(n) > MAX_SKIPPED) {
    return null;
  }
  const log = (k: number) => logarithm(integer(k));
  const root3Pi = multiply(power(integer(3), rational(1, 2)), symbol(PI));
  const [piTerm, logs]: U[] = {
    1: [Constants.zero, Constants.zero],
    2: [Constants.zero, multiply(integer(2), log(2))],
    3: [divide(root3Pi, integer(6)), multiply(rational(3, 2), log(3))],
    4: [divide(symbol(PI), integer(2)), multiply(integer(3), log(2))],
    6: [
      divide(root3Pi, integer(2)),
      add(multiply(integer(2), log(2)), multiply(rational(3, 2), log(3)))
    ]
  }[q];
  let value = subtract(2 * toNumber(f) < 1 ? negate(piTerm) : piTerm, logs);
  for (let j = 0; j < n; j++) {
    value = add(value, divide(Constants.one, add(f, integer(j))));
  }
  for (let j = 1; j <= -n; j++) {
    value = subtract(value, divide(Constants.one, subtract(f, integer(j))));
  }
  return value;
}

// a pole of the summand at an integer from the lower limit on: the closed
// forms would step over it, 1/(x*(x+1)) from -5 on has no sum
function hasIntegerPole(f: U, x: U, a: U): boolean {
  const from = nativeInt(a);
  if (isNaN(from)) {
    return false;
  }
  // the factors of p without their numeric exponents; x^s is left alone
  const bases = (p: U): U[] =>
    (ismultiply(p) ? p.tail() : [p])
      .filter((q) => !ispower(q) || isNumericAtom(caddr(q)))
      .map((q) => (ispower(q) ? cadr(q) : q));
  const isPole = (p: U) => {
    const c = Find(p, x) && ispolyexpandedform(p, x) ? coeff(p, x) : [];
    const root = c.length === 2 && negate(divide(c[0], c[1]));
    return root && isrational(root) && isinteger(root) && toNumber(root) >= from;
  };
  return bases(denominator(f)).some((p) => {
    if (!Find(p, x) || !ispolyexpandedform(p, x)) {
      return false;
    }
    const c = coeff(p, x);
    // rational roots are linear factors; symbolic coefficients are left alone
    return c.length > 2 && c.every((k) => isrational(k))
      ? bases(factorpoly(p, x)).some(isPole)
      : isPole(p);
  });
}

function toNumber(p: U): number {
  const f = zzfloat(p);
  return isdouble(f) ? f.d : NaN;
}
