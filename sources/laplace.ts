import {
  ABS,
  BESSELI,
  BESSELJ,
  caddr,
  cadddr,
  cadr,
  car,
  Constants,
  COS,
  COSH,
  DEFINT,
  DERIVATIVE,
  DIRAC,
  E,
  ERF,
  ERFC,
  INF,
  INVLAPLACE,
  isadd,
  iscons,
  ismultiply,
  LAPLACE,
  LOG,
  NIL,
  PI,
  POWER,
  SGN,
  SIN,
  SINH,
  SYMBOL_S,
  SYMBOL_T,
  U,
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { isInteger } from './assume';
import { evalTransform } from './at';
import { integer, nativeInt, rational } from './bignum';
import { coeff } from './coeff';
import { denominator } from './denominator';
import { derivative } from './derivative';
import { withFractions } from './decimals';
import { Eval } from './eval';
import { apart } from './expand';
import { factorial } from './factorial';
import { argumentsOf, integrate, kinks, pieces, steps } from './fourier';
import { gamma } from './gamma';
import { integral } from './integral';
import { trigProductToSum } from './integral_heuristic';
import { hasEasyFactors } from './integral_algebraic';
import { isinteger, isplusone, ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { repeated } from './invlaplace_periodic';
import { byRules, higherDegree, overQuarticPower } from './invlaplace_rules';
import { limit } from './limit';
import { makeList } from './list';
import { logarithm } from './log';
import { checkArgCount, equal, exponential } from './misc';
import { modAsFloor } from './mod';
import { divide, multiply, negate } from './multiply';
import { numerator } from './numerator';
import { extremaAsAbs, hasExtremum } from './piecewise';
import { power } from './power';
import { commonMultiple } from './solve_inequality';
import { subst } from './subst';
import { cmp_values } from './test';

// laplace(f, t, s) and invlaplace(F, s, t), table based.
// Rules not covered return the call unevaluated, like unknown functions.

export function Eval_laplace(p1: U) {
  checkArgCount(p1, 1, 3);
  return evalTransform(p1, symbol(SYMBOL_T), symbol(SYMBOL_S), (...args) => withFractions(laplace, ...args));
}

export function Eval_invlaplace(p1: U) {
  checkArgCount(p1, 1, 3);
  return evalTransform(p1, symbol(SYMBOL_S), symbol(SYMBOL_T), (...args) =>
    withFractions(invlaplace, ...args)
  );
}

const call = (name: string, ...xs: U[]): U => Eval(makeList(symbol(name), ...xs));
const factors = (p: U): U[] => (ismultiply(p) ? p.tail() : [p]);
const terms = (p: U): U[] => (isadd(p) ? p.tail() : [p]);
const product = (ps: U[]): U => ps.reduce(multiply, Constants.one);
const sum = (ps: U[]): U => ps.reduce(add, Constants.zero);
const isexp = (p: U) => car(p) === symbol(POWER) && cadr(p) === symbol(E);

// u = a*x + c with a, c free of x, else null
export function linear(u: U, x: U): [U, U] | null {
  const a = derivative(u, x);
  if (Find(a, x)) {
    return null;
  }
  return [a, Eval(subst(u, x, Constants.zero))];
}

// ---------------------------------------------------------------- laplace

export function laplace(f: U, t: U, s: U): U {
  const unevaluated = makeList(symbol(LAPLACE), f, t, s);
  if (!Find(f, t)) {
    return divide(f, s);
  }
  const steps = modAsFloor(f, t);
  if (steps !== f) {
    const F = laplace(steps, t, s);
    return failed(F) ? unevaluated : F;
  }
  if (hasExtremum(f, t)) {
    const F = laplace(extremaAsAbs(f, t), t, s);
    return failed(F) ? unevaluated : F;
  }
  if (isadd(f)) {
    const results = f.tail().map((g: U) => laplace(g, t, s));
    // 1/t and exp(-t)/t have no transform, their difference has one
    const open = f.tail().filter((_: U, k: number) => failed(results[k]));
    const group = open.length > 1 && open.every((g: U) => overPower(g, t)) ? divided(sum(open), t, s) : null;
    if (group) {
      return add(sum(results.filter((F: U) => !failed(F))), group);
    }
    // (t-floor(t))^2 is periodic, its terms are not
    return (open.length && periodic(f, t, s)) || sum(results);
  }

  const constant = factors(f).filter((g) => !Find(g, t));
  const dep = factors(f).filter((g) => Find(g, t));
  const c = product(constant);
  const result =
    (dep.length === 1 && single(dep[0], t, s)) ||
    productRule(dep, t, s) ||
    rewritten(product(dep), t, s) ||
    overPieces(product(dep), t, s) ||
    periodic(product(dep), t, s);
  return result === null
    ? isplusone(c)
      ? unevaluated
      : multiply(c, makeList(symbol(LAPLACE), product(dep), t, s))
    : multiply(c, result);
}

const failed = (F: U) => Find(F, symbol(LAPLACE));

// [a, C] when g = C*exp(a*t), also for 2^(t+1)
function exponent(g: U, t: U): [U, U] | null {
  const isPower = car(g) === symbol(POWER) && !Find(cadr(g), t) && !isZeroAtomOrTensor(cadr(g));
  const lin = isPower ? linear(caddr(g), t) : null;
  return lin && [multiply(lin[0], logarithm(cadr(g))), power(cadr(g), lin[1])];
}

// Products of t-dependent factors: shift theorem and multiplication by t^n.
function productRule(dep: U[], t: U, s: U): U | null {
  const others = (k: number) => product(dep.filter((_, i) => i !== k));
  const e = dep.findIndex((g) => exponent(g, t));
  if (e >= 0) {
    // L{C exp(a t) g(t)} = C G(s - a)
    const [a, C] = exponent(dep[e], t);
    return multiply(C, Eval(subst(laplace(others(e), t, s), s, subtract(s, a))));
  }
  const p = dep.findIndex((g) => tPower(g, t) > 0);
  if (p >= 0) {
    // L{t^n g(t)} = (-1)^n d^n/ds^n G(s)
    const n = tPower(dep[p], t);
    let G = laplace(others(p), t, s);
    for (let i = 0; i < n; i++) {
      G = negate(derivative(G, s));
    }
    return G;
  }
  for (let k = 0; k < dep.length; k++) {
    const F = impulse(dep[k], others(k), t, s) || jump(dep[k], others(k), t, s);
    if (F && !failed(F)) {
      return F;
    }
  }
  return null;
}

// t0 and the sign of a for u = a*t + c = a*(t - t0)
function zeroOf(u: U, t: U): [U, number] | null {
  const lin = linear(u, t);
  const sign = lin && cmp_values(lin[0], Constants.zero);
  return sign ? [negate(divide(lin[1], lin[0])), sign] : null;
}

const before0 = (t0: U) => cmp_values(t0, Constants.zero) === -1;

// L{dirac(a (t - t0)) g(t)} = exp(-t0 s) g(t0)/abs(a). A t0 of unknown sign
// counts as a delay, t0 >= 0, here and in jump().
function impulse(f: U, g: U, t: U, s: U): U | null {
  const zero = car(f) === symbol(DIRAC) ? zeroOf(cadr(f), t) : null;
  if (!zero) {
    return null;
  }
  const [t0, sign] = zero;
  if (before0(t0)) {
    return Constants.zero;
  }
  const a = multiply(integer(sign), derivative(cadr(f), t));
  try {
    return divide(multiply(exponential(negate(multiply(t0, s))), Eval(subst(g, t, t0))), a);
  } catch (e) {
    return null; // a pole of g at t0
  }
}

// sgn(u)^n g(t) and abs(u)^n g(t) = sgn(u)^n u^n g(t) for linear u with its
// zero at t0. Even n: the sign is 1. Odd n: h(t) = sgn(a) u^n g(t) with the
// other sign before t0, so L = 2 exp(-t0 s) L{h(t + t0)} - L{h}
function jump(f: U, g: U, t: U, s: U): U | null {
  const [base, n] = car(f) === symbol(POWER) ? [cadr(f), nativeInt(caddr(f))] : [f, 1];
  const isabs = car(base) === symbol(ABS);
  const zero = n > 0 && (isabs || car(base) === symbol(SGN)) ? zeroOf(cadr(base), t) : null;
  if (!zero) {
    return null;
  }
  const [t0, sign] = zero;
  const h = isabs ? multiply(g, power(cadr(base), integer(n))) : g;
  const H = laplace(h, t, s);
  if (n % 2 === 0) {
    return H;
  }
  if (before0(t0)) {
    return multiply(integer(sign), H);
  }
  const later = laplace(Eval(subst(h, t, add(t, t0))), t, s);
  const shift = exponential(negate(multiply(t0, s)));
  return multiply(integer(sign), subtract(multiply(multiply(integer(2), shift), later), H));
}

// abs and sgn of anything with finitely many zeros for t > 0, abs(t^2-1) or
// one inside the other: the integral over each piece, the last one shifted to 0
function overPieces(f: U, t: U, s: U): U | null {
  const ps = kinks(f, t).length ? pieces(f, t, Constants.zero, symbol(INF)) : null;
  if (!ps) {
    return null;
  }
  const last = ps[ps.length - 1];
  const parts = ps
    .slice(0, -1)
    .map((p) => call(DEFINT, multiply(p.f, exponential(negate(multiply(s, t)))), t, p.lo, p.hi));
  const rest = laplace(Eval(subst(last.f, t, add(t, last.lo))), t, s);
  const F = add(sum(parts), multiply(exponential(negate(multiply(last.lo, s))), rest));
  return failed(F) || Find(F, symbol(DEFINT)) ? null : F;
}

// f(t+T) = c*f(t) + d, with c = -1 for half a period of sgn(sin(t)) and d = 1
// for floor(t): the integral over [0,T] gives the transform. Only with jumps
// or kinks, anything else has a rule of its own or no antiderivative.
function periodic(f: U, t: U, s: U): U | null {
  const jumps = steps(f, t);
  if (!jumps.length && !kinks(f, t).length) {
    return null;
  }
  const lengths = [
    ...argumentsOf([SIN, COS], f, t).map((u) => [u, multiply(integer(2), symbol(PI))]),
    ...jumps.map((p) => [cadr(p), Constants.one]),
  ].map(([u, P]) => {
    const a = linear(u, t)?.[0];
    const sign = a ? cmp_values(a, Constants.zero) : 0;
    return sign ? divide(P, multiply(integer(sign), a)) : null;
  });
  const P = lengths.length && !lengths.includes(null) ? commonMultiple(lengths) : undefined;
  if (!P) {
    return null;
  }
  for (const T of [divide(P, integer(2)), P]) {
    // floor(a*t+b) grows by a*T when that is an integer
    const growth = jumps.map((p) => multiply(derivative(cadr(p), t), T));
    if (!growth.every(isinteger)) {
      continue;
    }
    const later = jumps.reduce(
      (g, p, k) => subst(g, makeList(car(p), Eval(subst(cadr(p), t, add(t, T)))), add(p, growth[k])),
      Eval(subst(f, t, add(t, T)))
    );
    for (const c of [1, -1]) {
      const d = subtract(Eval(later), multiply(integer(c), f));
      if (Find(d, t)) {
        continue;
      }
      const parts = (pieces(f, t, Constants.zero, T) || []).map((p) =>
        integrate(multiply(p.f, exponential(negate(multiply(s, t)))), t, p.lo, p.hi)
      );
      if (!parts.length || parts.includes(null)) {
        return null;
      }
      const delay = exponential(negate(multiply(s, T)));
      const total = add(sum(parts), divide(multiply(d, delay), s));
      return divide(total, subtract(Constants.one, multiply(integer(c), delay)));
    }
  }
  return null;
}

// f in another form that has a transform, else null
function rewritten(f: U, t: U, s: U): U | null {
  if (overPower(f, t)) {
    return divided(f, t, s);
  }
  // sin(t)^2, sin(t)*cos(2*t): a sum of single ones
  const trig = trigProductToSum(f, t);
  let g = trig ? sum(trig.terms.map((p) => multiply(p, product(trig.others)))) : f;
  // cosh(t)^2, sinh(t)*sin(t): through exp
  if (equal(g, f) && factors(f).length + (car(f) === symbol(POWER) ? 1 : 0) > 1) {
    g = Eval(withExp(f));
  }
  if (equal(g, f)) {
    return null;
  }
  const F = laplace(g, t, s);
  return failed(F) ? null : F;
}

function withExp(p: U): U {
  if (!iscons(p)) {
    return p;
  }
  const sign = car(p) === symbol(COSH) ? 1 : car(p) === symbol(SINH) ? -1 : 0;
  if (sign) {
    const [plus, minus] = [exponential(cadr(p)), exponential(negate(cadr(p)))];
    return divide(add(plus, multiply(integer(sign), minus)), integer(2));
  }
  return makeList(...[...p].map(withExp));
}

// g has a factor 1/t^n
const overPower = (g: U, t: U) =>
  factors(g).some((p) => car(p) === symbol(POWER) && cadr(p) === t && nativeInt(caddr(p)) < 0);

// L{h(t)/t} = integral of L{h} from s to infinity, if h(0) = 0
function divided(f: U, t: U, s: U): U | null {
  try {
    const h = multiply(t, f);
    if (!isZeroAtomOrTensor(limit(h, t, Constants.zero, [1]))) {
      return null;
    }
    const H = laplace(h, t, s);
    if (failed(H)) {
      return null;
    }
    // apart: one log per pole, with the pole itself as zero of its argument
    const G = sum(terms(apart(H, s)).map((p) => integral(p, s)));
    const end = limit(G, s, symbol(INF));
    return Find(end, symbol(INF)) ? null : subtract(end, withoutAbs(G, s));
  } catch (e) {
    return null; // a limit or an integral that is not found
  }
}

// log(abs(u)) -> log(u): s is right of every pole, and the result has to hold
// for complex s, too
function withoutAbs(p: U, s: U): U {
  if (!iscons(p)) {
    return p;
  }
  const lin = car(p) === symbol(ABS) ? linear(cadr(p), s) : null;
  if (lin) {
    return multiply(integer(cmp_values(lin[0], Constants.zero) || 1), cadr(p));
  }
  return Eval(makeList(...[...p].map((q) => withoutAbs(q, s))));
}

// n for t or t^n (n a positive integer), else 0
function tPower(g: U, t: U): number {
  if (g === t) {
    return 1;
  }
  if (car(g) === symbol(POWER) && cadr(g) === t) {
    const n = nativeInt(caddr(g));
    return n > 0 ? n : 0;
  }
  return 0;
}

function single(g: U, t: U, s: U): U | null {
  const n = tPower(g, t);
  if (n > 0) {
    return divide(factorial(integer(n)), power(s, integer(n + 1)));
  }

  if (car(g) === symbol(DERIVATIVE) && caddr(g) === t && cadddr(g) === symbol(NIL)) {
    // L{g'} = s G(s) - g(0)
    const inner = cadr(g);
    return subtract(multiply(s, laplace(inner, t, s)), initialValue(inner, t));
  }

  const f = car(g);
  if (f === symbol(POWER)) {
    return powerOfT(cadr(g), caddr(g), t, s) || bellCurve(g, t, s);
  }
  const positive = (p: U) => cmp_values(p, Constants.zero) === 1;
  const isI = f === usr_symbol(BESSELI);
  const isBessel = isI || f === symbol(BESSELJ);
  const special = isBessel ? caddr(g) : cadr(g);
  const lin = linear(special, t);
  if (lin === null) {
    return null;
  }
  const [a, c] = lin;
  if (isZeroAtomOrTensor(c) && positive(a)) {
    if (f === symbol(LOG)) {
      // digamma(1) is -0.5772..., minus Euler's constant
      const euler = Eval(makeList(usr_symbol('digamma'), Constants.one));
      return divide(add(euler, subtract(logarithm(a), logarithm(s))), s);
    }
    if (f === symbol(ERF)) {
      return divide(gaussErfc(divide(s, multiply(integer(2), a))), s);
    }
    if (f === symbol(ERFC)) {
      return divide(subtract(Constants.one, gaussErfc(divide(s, multiply(integer(2), a)))), s);
    }
    const n = isBessel ? nativeInt(cadr(g)) : NaN;
    if (n >= 0) {
      const a2 = power(a, integer(2));
      const root = power(add(power(s, integer(2)), isI ? negate(a2) : a2), rational(1, 2));
      const difference = isI ? subtract(s, root) : subtract(root, s);
      return divide(power(divide(difference, a), integer(n)), root);
    }
  }

  // sin/cos(a t + c) = sin/cos(a t) cos(c) +/- cos/sin(a t) sin(c)
  const trig = (sq: U, x: U, y: U) =>
    divide(add(multiply(a, x), multiply(s, y)), sq);
  const circ = add(power(s, integer(2)), power(a, integer(2)));
  const hyp = subtract(power(s, integer(2)), power(a, integer(2)));
  if (f === symbol(SIN)) {
    return trig(circ, call(COS, c), call(SIN, c));
  }
  if (f === symbol(COS)) {
    return trig(circ, negate(call(SIN, c)), call(COS, c));
  }
  if (f === symbol(SINH)) {
    return trig(hyp, call(COSH, c), call(SINH, c));
  }
  if (f === symbol(COSH)) {
    return trig(hyp, call(SINH, c), call(COSH, c));
  }

  return null;
}

// exp(x^2)*erfc(x)
const gaussErfc = (x: U) => multiply(exponential(multiply(x, x)), call(ERFC, x));

// (b t)^p -> b^p Gamma(p+1)/s^(p+1) for b > 0 and p > -1
function powerOfT(base: U, p: U, t: U, s: U): U | null {
  const lin = Find(p, t) ? null : linear(base, t);
  if (
    !lin ||
    !isZeroAtomOrTensor(lin[1]) ||
    cmp_values(lin[0], Constants.zero) !== 1 ||
    cmp_values(p, integer(-1)) !== 1
  ) {
    return null;
  }
  const q = add(p, Constants.one);
  const c = isInteger(p) === true ? factorial(p) : gamma(q);
  return multiply(power(lin[0], p), divide(c, power(s, q)));
}

// exp(-a t^2 + b t + c), a > 0: with x = (s - b)/(2 sqrt(a)) it is
// exp(c) sqrt(pi)/(2 sqrt(a)) exp(x^2) erfc(x)
function bellCurve(g: U, t: U, s: U): U | null {
  if (!isexp(g)) {
    return null;
  }
  const u = caddr(g);
  const du = derivative(u, t);
  const lin = linear(du, t);
  if (!lin || cmp_values(lin[0], Constants.zero) !== -1) {
    return null;
  }
  const r = power(multiply(integer(-2), lin[0]), rational(1, 2)); // 2 sqrt(a)
  const c = exponential(Eval(subst(u, t, Constants.zero)));
  const bell = divide(power(symbol(PI), rational(1, 2)), r);
  return multiply(multiply(c, bell), gaussErfc(divide(subtract(s, lin[1]), r)));
}

// g(0); a derivative becomes y'(0)
function initialValue(g: U, t: U): U {
  return Eval(subst(g, t, Constants.zero));
}

// ------------------------------------------------------------- invlaplace

export function invlaplace(F: U, s: U, t: U): U {
  if (!Find(F, s)) {
    return multiply(F, call(DIRAC, t));
  }
  if (isadd(F)) {
    // log(s+1) and log(s) only have an inverse together
    const results = F.tail().map((G: U) => invlaplace(G, s, t));
    const isOpen = (f: U) => Find(f, symbol(INVLAPLACE));
    const open = F.tail().filter((_: U, k: number) => isOpen(results[k]));
    const group = open.length > 1 ? byRules(sum(open), s, t) : null;
    return group ? add(sum(results.filter((f: U) => !isOpen(f))), group) : sum(results);
  }

  const f0 = repeated(F, s, t);
  if (f0) {
    return f0;
  }

  // exp(-t0 s + c) G(s) -> exp(c) heaviside(t - t0) g(t - t0), t0 >= 0;
  // an impulse in g is only delayed, dirac(t - t0) needs no heaviside
  const fs = factors(F);
  const e = fs.findIndex((g) => isexp(g) && linear(caddr(g), s));
  if (e >= 0) {
    const [a, c] = linear(caddr(fs[e]), s);
    const t0 = negate(a);
    const g = invlaplace(product(fs.filter((_, i) => i !== e)), s, t);
    if (Find(g, symbol(INVLAPLACE)) || cmp_values(t0, Constants.zero) === -1) {
      return makeList(symbol(INVLAPLACE), F, s, t);
    }
    const step = call('heaviside', subtract(t, t0));
    const shifted = Eval(subst(g, t, subtract(t, t0)));
    const terms = isadd(shifted) ? shifted.tail() : [shifted];
    return multiply(
      exponential(c),
      terms.reduce(
        (acc: U, g: U) => add(acc, Find(g, symbol(DIRAC)) ? g : multiply(step, g)),
        Constants.zero
      )
    );
  }

  // 1/(s^5+1) as a whole: apart leaves four terms over the same quartic
  const D = denominator(F);
  const whole = ispolyexpandedform(D, s) && coeff(D, s).length > 5 && !hasEasyFactors(D, s);
  const f = whole && higherDegree(numerator(F), D, s, t);
  if (f) {
    return f;
  }

  const parts = apart(F, s);
  const terms = isadd(parts) ? parts.tail() : [parts];
  return terms.reduce((acc: U, G: U) => add(acc, invterm(G, s, t)), Constants.zero);
}

function invterm(G: U, s: U, t: U): U {
  if (!Find(G, s)) {
    return invlaplace(G, s, t);
  }
  return partialFraction(G, s, t) || byRules(G, s, t) || makeList(symbol(INVLAPLACE), G, s, t);
}

// c/(b1 s + b0)^n, (alpha s + beta)/(b2 s^2 + b1 s + b0)^n or a denominator
// without rational factors
function partialFraction(G: U, s: U, t: U): U | null {
  const fractional = fractionalPower(G, s, t);
  if (fractional) {
    return fractional;
  }
  // the s-dependent factor with a negative integer exponent is the
  // denominator base^n; power() is avoided, it would expand (s+1)^3
  const isden = (g: U) =>
    car(g) === symbol(POWER) && nativeInt(caddr(g)) < 0 && Find(g, s);
  const dens = factors(G).filter(isden);
  const N = product(factors(G).filter((g) => !isden(g)));
  if (dens.length !== 1) {
    return null;
  }
  const base = cadr(dens[0]);
  const n = -nativeInt(caddr(dens[0]));

  const zero = Constants.zero;
  const d1 = derivative(base, s);
  const d2 = derivative(d1, s);
  const lin = linear(N, s);
  if (Find(d2, s)) {
    return n === 1 ? higherDegree(N, base, s, t) : overQuarticPower(N, base, n, s, t);
  }
  if (lin === null) {
    return null;
  }
  const [alpha, beta] = lin;

  if (isZeroAtomOrTensor(d2)) {
    // c/(s - a)^n -> c t^(n-1) exp(a t)/(n-1)!
    if (!isZeroAtomOrTensor(alpha)) {
      return null;
    }
    const a = negate(divide(Eval(subst(base, s, zero)), d1));
    const c = divide(beta, power(d1, integer(n)));
    return divide(
      multiply(multiply(c, power(t, integer(n - 1))), exponential(multiply(a, t))),
      factorial(integer(n - 1))
    );
  }
  return overQuadratic(alpha, beta, [Eval(subst(base, s, zero)), Eval(subst(d1, s, zero)), divide(d2, integer(2))], n, t);
}

// (alpha s + beta)/(b2 s^2 + b1 s + b0)^n
export function overQuadratic(alpha: U, beta: U, [b0, b1, b2]: U[], n: number, t: U): U | null {
  const zero = Constants.zero;
  // s^2 + b1/b2 s + b0/b2 = (s - h)^2 + w2, so with u = s - h this is
  // (A u + B)/(u^2 + w2)^n, shifted by exp(h t)
  const h = negate(divide(b1, multiply(integer(2), b2)));
  const w2 = subtract(divide(b0, b2), multiply(h, h));
  const bn = power(b2, integer(n));
  const A = divide(alpha, bn);
  const B = divide(add(beta, multiply(alpha, h)), bn);
  const eht = exponential(multiply(h, t));
  const sign = cmp_values(w2, zero);

  if (sign === 0) {
    // (s - h)^2n: apart gives linear factors, so only n = 1 gets here
    return n === 1 ? multiply(eht, add(A, multiply(B, t))) : null;
  }
  const hyperbolic = sign === -1;
  const [p, q] = quadratic(n, hyperbolic ? negate(w2) : w2, hyperbolic, t);
  return multiply(eht, add(multiply(A, p), multiply(B, q)));
}

// c (b s + d)^(-p) -> c b^(-p) t^(p-1) exp(-d/b t)/Gamma(p), p > 0 no integer
function fractionalPower(G: U, s: U, t: U): U | null {
  const dep = factors(G).filter((g) => Find(g, s));
  const [base, e] = [cadr(dep[0]), caddr(dep[0])];
  if (dep.length !== 1 || car(dep[0]) !== symbol(POWER) || Find(e, s) || !isNaN(nativeInt(e))) {
    return null;
  }
  const lin = linear(base, s);
  if (!lin || cmp_values(lin[0], Constants.zero) !== 1 || cmp_values(e, Constants.zero) !== -1) {
    return null;
  }
  const p = negate(e);
  const c = multiply(divide(G, dep[0]), power(lin[0], e));
  const shift = exponential(negate(multiply(divide(lin[1], lin[0]), t)));
  return divide(multiply(multiply(c, power(t, subtract(p, Constants.one))), shift), gamma(p));
}

// Inverses of u/(u^2 + c)^n and 1/(u^2 + c)^n (u^2 - c when hyperbolic).
// n = 1 is the table; since d/dc (u^2 + c)^-n = -n (u^2 + c)^-(n+1),
// each further power is -1/n (+1/n when hyperbolic) times the c-derivative.
function quadratic(n: number, c: U, hyperbolic: boolean, t: U): [U, U] {
  const k = usr_symbol('$c'); // placeholder for c, the parser can't produce it
  const r = power(k, rational(1, 2));
  let p = call(hyperbolic ? COSH : COS, multiply(r, t));
  let q = divide(call(hyperbolic ? SINH : SIN, multiply(r, t)), r);
  for (let i = 1; i < n; i++) {
    const f = rational(hyperbolic ? 1 : -1, i);
    p = multiply(f, derivative(p, k));
    q = multiply(f, derivative(q, k));
  }
  return [Eval(subst(p, k, c)), Eval(subst(q, k, c))];
}
