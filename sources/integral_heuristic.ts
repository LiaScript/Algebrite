import {
  ABS,
  ARCCOS,
  ARCCOSH,
  ARCSIN,
  ARCSINH,
  ARCTAN,
  ARCTANH,
  AT,
  caddr,
  cadr,
  car,
  Constants,
  COS,
  E,
  ERF,
  COSH,
  DEFINT,
  DERIVATIVE,
  DIRAC,
  INF,
  INTEGRAL,
  PRODUCT,
  SUM,
  doexpand,
  noexpand,
  iscons,
  isdouble,
  isadd,
  ismultiply,
  isNumericAtom,
  ispower,
  isrational,
  LOG,
  Num,
  SGN,
  SIN,
  SINH,
  TAN,
  TANH,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { check_esc_flag } from '../runtime/run';
import { abs } from './abs';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { integer, nativeInt, rational } from './bignum';
import { coeff } from './coeff';
import { denominator } from './denominator';
import { derivative } from './derivative';
import { Eval } from './eval';
import { zzfloat } from './float';
import { argumentsOf } from './fourier';
import { gcd } from './gcd';
import { integral } from './integral';
import {
  eulerSubstitution,
  hyperbolicPower,
  overRootOfQuadratic,
  quadraticPower,
  rationalizedRoots,
  rootOfOnePlusCos,
  rootOfQuotient,
  twoLinearRoots
} from './integral_algebraic';
import { equal } from './misc';
import { constantSign, isNegative, isPositive, isReal, withSign } from './assume';
import { factor } from './factor';
import { rootsList } from './roots';
import {
  equalq,
  iseveninteger,
  isinteger,
  isnegativeterm,
  isnegativenumber,
  isposint,
  ispolyexpandedform,
  isZeroAtomOrTensor
} from './is';
import { lcm } from './lcm';
import { makeList } from './list';
import { logarithm } from './log';
import { divide, multiply, negate } from './multiply';
import { sine } from './sin';
import { cosine } from './cos';
import { numerator } from './numerator';
import { partition } from './partition';
import { power } from './power';
import { divpoly } from './quotient';
import { rationalize } from './rationalize';
import { simplify } from './simplify';
import { subst } from './subst';
import { trigexpand } from './trigexpand';

// Integration methods tried when the table (and partial fractions) fail:
// closed forms for exp(a*x)*sin(b*x), abs(linear) and 1/(quadratic with
// real roots), then tan^2 rewriting, u-substitution and integration by
// parts. Each returns undefined when it does not apply. Sub-integrals go
// back through integral(), so the methods combine; depth bounds the recursion.
// A quadratic with a linear term is shifted to the table forms, a rational
// function of sin, cos, tan becomes one of u = tan(x) or of t = tan(x/2).
// ponytail: no Risch; add a method here when a class of integrands keeps
// failing.

const MAX_DEPTH = 5;

// Results that are kept as they are: expanding the products of a Cardano
// root makes them six times longer (cubicDenominator).
const finalForms = new WeakSet<U>();

export function finished(p: U): U {
  finalForms.add(p);
  return p;
}

export function isFinalForm(p: U): boolean {
  return finalForms.has(p);
}

export function heuristicIntegral(F: U, X: U, depth: number): U | undefined {
  if (depth > MAX_DEPTH) {
    return undefined;
  }
  // partition splits the factors of a product, anything else is one factor
  const [c, G] = ismultiply(F) ? partition(F, X) : [Constants.one, F];
  const r =
    expTrig(G, X) ||
    (isExpLinear(G, X) ? linearizeTrig(G, X, depth) : undefined) ||
    trigOfLog(G, X, depth) ||
    halfPower(G, X, depth) ||
    absLinear(G, X) ||
    jumpProduct(G, X, depth) ||
    quadraticLog(G, X) ||
    completeSquare(G, X, depth) ||
    specialIntegral(G, X) ||
    sqrtTan(G, X) ||
    biquadraticDenominator(G, X, depth) ||
    cubicDenominator(G, X) ||
    quadraticPower(G, X, depth) ||
    rootOfOnePlusCos(G, X) ||
    hyperbolicPower(G, X, depth) ||
    hyperbolicToExp(G, X, depth) ||
    tanSquared(G, X, depth) ||
    bySubstitution(G, X, depth) ||
    rootSubstitution(G, X, depth) ||
    rootOfQuotient(G, X, depth) ||
    overRootOfQuadratic(G, X, depth) ||
    rationalizedRoots(G, X, depth) ||
    twoLinearRoots(G, X, depth) ||
    eulerSubstitution(G, X, depth) ||
    expSubstitution(G, X, depth) ||
    tanWithSinCos(G, X, depth) ||
    tanSubstitution(G, X, depth) ||
    weierstrass(G, X, depth) ||
    byParts(G, X, depth) ||
    linearizeTrig(G, X, depth) ||
    multipleAngles(G, X, depth);
  if (r === undefined) {
    return undefined;
  }
  return isFinalForm(r) ? finished(noexpand(multiply, c, r)) : multiply(c, r);
}

export function tryIntegral(F: U, X: U, depth: number): U | undefined {
  try {
    return integral(F, X, depth + 1);
  } catch (e) {
    return undefined;
  }
}

export function factorsOf(F: U): U[] {
  return ismultiply(F) ? F.tail() : [F];
}

export function isFn(p: U, name: string): boolean {
  return iscons(p) && car(p) === symbol(name);
}

// the slope of an expression linear in X, undefined otherwise
export function slope(p: U, X: U): U | undefined {
  const a = derivative(p, X);
  return Find(a, X) || isZeroAtomOrTensor(a) ? undefined : a;
}

// exp(p)*sin(q) = exp(p)*(a*sin(q)-b*cos(q))/(a^2+b^2), p' = a, q' = b,
// and exp(p)*cos(q) = exp(p)*(a*cos(q)+b*sin(q))/(a^2+b^2); for another
// base m^p = exp(p*log(m)) the slope a has the factor log(m)
function expTrig(F: U, X: U): U | undefined {
  const fs = factorsOf(F);
  if (fs.length !== 2) {
    return undefined;
  }
  const ex = fs.find((f) => ispower(f) && !Find(cadr(f), X));
  const tr = fs.find((f) => isFn(f, SIN) || isFn(f, COS));
  if (!ex || !tr) {
    return undefined;
  }
  const p = slope(caddr(ex), X);
  const a = p && multiply(p, logarithm(cadr(ex)));
  const b = slope(cadr(tr), X);
  if (!a || !b) {
    return undefined;
  }
  const q = cadr(tr);
  const other = makeList(symbol(isFn(tr, SIN) ? COS : SIN), q);
  const num = isFn(tr, SIN)
    ? subtract(multiply(a, tr), multiply(b, other))
    : add(multiply(a, tr), multiply(b, other));
  return Eval(divide(multiply(ex, num), add(power(a, integer(2)), power(b, integer(2)))));
}

function isExpLinear(F: U, X: U): boolean {
  return factorsOf(F).some(
    (f) => ispower(f) && !Find(cadr(f), X) && slope(caddr(f), X) !== undefined
  );
}

const MAX_TRIG_FACTORS = 20;

// A product of two or more sin and cos (powers counted) of linear arguments
// becomes a sum of single ones, cos(x)^2 = 1/2+1/2*cos(2*x), with
//   sin(a)*sin(q) = (cos(a-q)-cos(a+q))/2,  cos(a)*cos(q) = (cos(a-q)+cos(a+q))/2,
//   sin(a)*cos(q) = (sin(a+q)+sin(a-q))/2,  cos(a)*sin(q) = (sin(a+q)-sin(a-q))/2.
// undefined for anything else. `others` are the other factors.
export function trigProductToSum(
  F: U,
  X: U
): { terms: U[]; trig: U[]; others: U[] } | undefined {
  const others: U[] = [];
  const trig: U[] = [];
  for (const f of factorsOf(F)) {
    const [base, n] =
      ispower(f) && isposint(caddr(f)) ? [cadr(f), nativeInt(caddr(f))] : [f, 1];
    if ((isFn(base, SIN) || isFn(base, COS)) && slope(cadr(base), X)) {
      if (trig.length + n > MAX_TRIG_FACTORS) {
        return undefined;
      }
      trig.push(...Array(n).fill(base));
    } else {
      others.push(f);
    }
  }
  if (trig.length < 2) {
    return undefined;
  }
  const half = rational(1, 2);
  const times = (t: U, f: U): U => {
    const g = factorsOf(t).find((p) => isFn(p, SIN) || isFn(p, COS));
    if (!g) {
      return multiply(t, f);
    }
    const c = multiply(half, divide(t, g));
    const q = cadr(f);
    const [sum, difference] = [add(cadr(g), q), subtract(cadr(g), q)];
    const second = isFn(g, SIN) === isFn(f, SIN) ? cosine(difference) : sine(difference);
    const first = isFn(g, SIN) === isFn(f, SIN) ? cosine(sum) : sine(sum);
    return isFn(f, SIN)
      ? isFn(g, SIN)
        ? multiply(c, subtract(second, first))
        : multiply(c, subtract(first, second))
      : multiply(c, add(first, second));
  };
  const termsOf = (p: U) => (isadd(p) ? p.tail() : [p]);
  const linear = trig.reduce(
    (sum: U, f) => termsOf(sum).reduce((s: U, t) => add(s, times(t, f)), Constants.zero),
    Constants.one
  );
  return { terms: termsOf(linear), trig, others };
}

// every term times the other factors, exp(a*x) or a power of x, is integrated
function linearizeTrig(F: U, X: U, depth: number): U | undefined {
  const sums = trigProductToSum(F, X);
  if (!sums) {
    return undefined;
  }
  const { terms, trig, others } = sums;
  let result: U = Constants.zero;
  for (const t of terms) {
    const part = tryIntegral(others.reduce(multiply, t), X, depth);
    if (part === undefined) {
      return undefined;
    }
    result = add(result, part);
  }
  // the parts are simplified; with symbols, pi or log(2) in the slopes
  // simplifying the sum again brings it to one denominator and tears
  // 1/(2*a) apart
  const exps = others.filter((f) => ispower(f) && !Find(cadr(f), X));
  const rationalSlopes =
    exps.every((f) => cadr(f) === symbol(E)) &&
    [...trig.map(cadr), ...exps.map(caddr)].every((q) => isrational(derivative(q, X)));
  return rationalSlopes ? result : finished(result);
}

// sin or cos of log(g) with g = a*X+b, also times powers of X: with
// u = log(g), X = (exp(u)-b)/a, it is an exp(u)*sin(u)
function trigOfLog(F: U, X: U, depth: number): U | undefined {
  const isLog = (p: U) => isFn(p, LOG) && slope(cadr(p), X) !== undefined;
  const trig = findWhere(
    F,
    (p) => (isFn(p, SIN) || isFn(p, COS)) && findWhere(cadr(p), isLog) !== undefined
  );
  if (!trig) {
    return undefined;
  }
  const log = findWhere(trig, isLog);
  const g = cadr(log);
  const a = slope(g, X);
  const b = Eval(subst(g, X, Constants.zero));
  const u = usr_symbol('integral_u');
  const expu = power(symbol(E), u);
  const G = Eval(subst(subst(F, log, u), X, divide(subtract(expu, b), a)));
  const I = tryIntegral(divide(multiply(G, expu), a), u, depth);
  return I && Eval(subst(I, u, log));
}

// X^(m/2), m odd, times exp, sin or cos of a linear argument: u = sqrt(X)
// gives 2*u^(m+1)*exp(a*u^2), an erf (or a Fresnel integral). Below -1/2 one
// integration by parts raises the power first, also from X^(-n) to 1/X (Si,
// Ci, Ei); above it lowers the power beside sin and cos.
function halfPower(F: U, X: U, depth: number): U | undefined {
  const fs = factorsOf(F);
  const isInverse = (n: U) => isinteger(n) && isnegativenumber(add(n, Constants.one));
  const half = fs.find(
    (f) =>
      ispower(f) &&
      cadr(f) === X &&
      (equalq(fraction(caddr(f)), 1, 2) || isInverse(caddr(f)))
  );
  if (!half || fs.length !== 2) {
    return undefined;
  }
  const other = fs.find((f) => f !== half);
  const trig = (isFn(other, SIN) || isFn(other, COS)) && slope(cadr(other), X);
  if (!trig && !isExpLinear(other, X)) {
    return undefined;
  }
  const p1 = add(caddr(half), Constants.one);
  if (isnegativenumber(p1)) {
    const next = power(X, p1);
    const rest = tryIntegral(multiply(next, derivative(other, X)), X, depth);
    return rest && divide(subtract(multiply(next, other), rest), p1);
  }
  if (trig && !isnegativenumber(caddr(half))) {
    return parts(half, other, X, depth);
  }
  // exp(a*x+c) = exp(c)*exp(a*x), the table has no exp(a*u^2+c)
  const c = trig ? Constants.one : Eval(subst(other, X, Constants.zero));
  const f = trig
    ? other
    : power(cadr(other), multiply(slope(caddr(other), X), X));
  const u = usr_symbol('integral_u');
  const G = multiply(
    multiply(integer(2), power(u, subtract(multiply(integer(2), p1), Constants.one))),
    Eval(subst(f, X, power(u, integer(2))))
  );
  const I = tryIntegral(G, u, depth);
  return I && multiply(c, Eval(subst(I, u, power(X, rational(1, 2)))));
}

// p mod 1 for a rational p
function fraction(p: U): U {
  return isrational(p) ? new Num(p.a.mod(p.b).add(p.b).mod(p.b), p.b) : Constants.zero;
}

// abs(g) with g = a*X+b: g*abs(g)/(2*a)
// g(x)*sgn(u) with u = a*(x-x0): sgn(u)*(G(x)-G(x0)) for G' = g, continuous
// at x0. abs(u)*g is sgn(u)*u*g, dirac(u)*g is g(x0)*sgn(u)/(2*a).
function jumpProduct(F: U, X: U, depth: number): U | undefined {
  const fs = factorsOf(F);
  for (let k = 0; k < fs.length; k++) {
    const [base, n] =
      ispower(fs[k]) && isposint(caddr(fs[k])) ? [cadr(fs[k]), nativeInt(caddr(fs[k]))] : [fs[k], 1];
    const isDirac = isFn(base, DIRAC) && n === 1;
    const a = isDirac || isFn(base, SGN) || isFn(base, ABS) ? slope(cadr(base), X) : undefined;
    if (!a) {
      continue;
    }
    const u = cadr(base);
    const x0 = subtract(X, divide(u, a));
    const others = fs.filter((_, j) => j !== k).reduce(multiply, Constants.one);
    const sgnu = makeList(symbol(SGN), u);
    try {
      if (isDirac) {
        return Eval(multiply(Eval(subst(others, X, x0)), divide(sgnu, multiply(integer(2), a))));
      }
      const g = isFn(base, ABS) ? multiply(power(u, integer(n)), others) : others;
      if (n % 2 === 0) {
        return integral(g, X, depth + 1);
      }
      if (!Find(g, X)) {
        return multiply(g, divide(Eval(makeList(symbol(ABS), u)), a));
      }
      const G = integral(g, X, depth + 1);
      const G0 = Eval(subst(G, X, x0));
      if (hasValue(G0)) {
        return multiply(Eval(sgnu), subtract(G, G0));
      }
    } catch (e) {
      // no antiderivative of g, or a pole at x0
    }
  }
  return undefined;
}

const hasValue = (p: U) =>
  !Find(p, symbol(INF)) && !Find(p, makeList(symbol(LOG), Constants.zero));

// F = f(abs(g)), g = a*X+b, as exp(-abs(x)) or abs(abs(x)-c): with H' = f
// sgn(g)*(H(abs(g))-H(0))/a is continuous at the zero of g. Where f has a
// pole at 0 it takes any constant.
export function ofAbsLinear(F: U, X: U, depth: number): U | undefined {
  const u = usr_symbol(`$a${depth}`);
  for (const g of argumentsOf([ABS], F, X)) {
    const a = slope(g, X);
    const size = Eval(makeList(symbol(ABS), g));
    const f = a && Eval(subst(F, size, u));
    if (!f || Find(f, X)) {
      continue;
    }
    const H = withSign(u, 'positive', () => tryIntegral(f, u, depth));
    if (!H) {
      continue;
    }
    let H0: U = Constants.zero;
    try {
      H0 = Eval(subst(H, u, Constants.zero));
    } catch (e) {
      check_esc_flag(); // a pole
    }
    const G = hasValue(H0) ? subtract(H, H0) : H;
    const sgn = Eval(makeList(symbol(SGN), g));
    const terms = (isadd(G) ? G.tail() : [G]).map((t) => {
      // sgn(g)*abs(g) = g
      const hasSize = factorsOf(t).some((f) => equal(f, u) || (ispower(f) && equal(cadr(f), u) && isposint(caddr(f))));
      return hasSize ? multiply(g, divide(t, u)) : multiply(sgn, t);
    });
    return Eval(divide(subst(terms.reduce(add), u, size), a));
  }
  return undefined;
}

function absLinear(F: U, X: U): U | undefined {
  if (!isFn(F, ABS)) {
    return undefined;
  }
  const g = cadr(F);
  const a = slope(g, X);
  return a && divide(multiply(g, F), multiply(integer(2), a));
}

// 1/(c2*X^2+c1*X+c0) with D = c1^2-4*c0*c2 > 0:
// log|(2*c2*X+c1-sqrt(D))/(2*c2*X+c1+sqrt(D))|/sqrt(D)
function quadraticLog(F: U, X: U): U | undefined {
  if (!ispower(F) || !equal(caddr(F), Constants.negOne) || !ispolyexpandedform(cadr(F), X)) {
    return undefined;
  }
  const k = coeff(cadr(F), X);
  if (k.length !== 3) {
    return undefined;
  }
  const [c0, c1, c2] = k;
  const D = subtract(power(c1, integer(2)), multiply(integer(4), multiply(c0, c2)));
  if (isZeroAtomOrTensor(D) || isnegativenumber(D) || isPositive(D) !== true) {
    return undefined;
  }
  const s = power(D, rational(1, 2));
  const lin = add(multiply(integer(2), multiply(c2, X)), c1);
  const q = divide(
    makeList(symbol(ABS), subtract(lin, s)),
    makeList(symbol(ABS), add(lin, s))
  );
  return divide(makeList(symbol(LOG), q), s);
}

// Integrals that are special functions by definition: sin(a*X)/X = Si,
// cos(a*X)/X = Ci, exp(a*X)/X = Ei, 1/log(X) = Ei(log(X)), and with
// k = sqrt(2*a/pi), a > 0: sin(a*X^2) = fresnels(k*X)/k, cos likewise
function specialIntegral(F: U, X: U): U | undefined {
  const fn = (name: string, arg: U) => Eval(makeList(usr_symbol(name), arg));
  const isInverseOf = (f: U, g: (b: U) => boolean) =>
    ispower(f) && equal(caddr(f), Constants.negOne) && g(cadr(f));
  if (isInverseOf(F, (b) => isFn(b, LOG) && equal(cadr(b), X))) {
    return fn('Ei', cadr(F));
  }
  const fs = factorsOf(F);
  const overX = fs.find((f) => isInverseOf(f, (b) => equal(b, X)));
  if (fs.length === 2 && overX) {
    const g = fs.find((f) => f !== overX);
    const isExp = ispower(g) && cadr(g) === symbol(E);
    if (isFn(g, SIN) || isFn(g, COS) || isExp) {
      const arg = isExp ? caddr(g) : cadr(g);
      if (!Find(divide(arg, X), X)) {
        return fn(isFn(g, SIN) ? 'Si' : isFn(g, COS) ? 'Ci' : 'Ei', arg);
      }
    }
  }
  // 1/cosh(g)^2 is the derivative of tanh(g), 1/sinh(g)^2 of -1/tanh(g)
  if (ispower(F) && equalq(caddr(F), -2, 1) && (isFn(cadr(F), COSH) || isFn(cadr(F), SINH))) {
    const g = cadr(cadr(F));
    const a = slope(g, X);
    const tanh = makeList(symbol(TANH), g);
    return a && divide(isFn(cadr(F), COSH) ? tanh : negate(power(tanh, Constants.negOne)), a);
  }
  if (isFn(F, SIN) || isFn(F, COS)) {
    const a = divide(cadr(F), power(X, integer(2)));
    if (!Find(a, X) && isPositive(a) === true) {
      const k = power(divide(multiply(integer(2), a), Constants.Pi()), rational(1, 2));
      return divide(fn(isFn(F, SIN) ? 'fresnels' : 'fresnelc', multiply(k, X)), k);
    }
  }
  return undefined;
}

// P/(c4*X^4+c2*X^2+c0) with deg P < 4, b = c2/c4, c = c0/c4. The odd part of
// P goes through u = X^2. For the even part p0+p2*X^2:
// b^2 > 4*c: A/(X^2+r) + B/(X^2+s) with r, s = (b -+ sqrt(b^2-4*c))/2
// b^2 < 4*c: with q = sqrt(c), p = sqrt(2*q-b), w = sqrt(2*q+b)
// (A*X+B)/(X^2+p*X+q) + (-A*X+B)/(X^2-p*X+q), a log and two arctan
export function biquadraticDenominator(F: U, X: U, depth: number): U | undefined {
  const [N, D] = [numerator(F), denominator(F)];
  if (!Find(D, X) || !ispolyexpandedform(D, X) || (Find(N, X) && !ispolyexpandedform(N, X))) {
    return undefined;
  }
  const d = coeff(D, X);
  const n = coeff(N, X);
  if (d.length !== 5 || n.length > 4 || ![d[1], d[3]].every(isZeroAtomOrTensor)) {
    return undefined;
  }
  // partial fractions are nicer when D has factors over the rationals
  if (d.every(isrational) && factorsOf(factor(D, X)).filter((f) => Find(f, X)).length !== 1) {
    return undefined;
  }
  const two = integer(2);
  const root = (p: U) => simplify(power(p, rational(1, 2)));
  const [p0, p1, p2, p3] = [0, 1, 2, 3].map((i) => (i < n.length ? divide(n[i], d[4]) : Constants.zero));
  const [b, c] = [divide(d[2], d[4]), divide(d[0], d[4])];
  const disc = subtract(power(b, two), multiply(integer(4), c));

  let odd: U = Constants.zero;
  if (!isZeroAtomOrTensor(p1) || !isZeroAtomOrTensor(p3)) {
    const u = usr_symbol('integral_u' + depth); // X may be integral_u
    const G = divide(add(p1, multiply(p3, u)), add(power(u, two), add(multiply(b, u), c)));
    const I = tryIntegral(divide(G, two), u, depth);
    if (I === undefined) {
      return undefined;
    }
    odd = Eval(subst(I, u, power(X, two)));
  }
  if (isZeroAtomOrTensor(p0) && isZeroAtomOrTensor(p2)) {
    return odd;
  }

  if (isPositive(disc) === true) {
    const s = root(disc);
    const part = (r: U, other: U): U | undefined => {
      const A = simplify(divide(subtract(p0, multiply(p2, r)), subtract(other, r)));
      return isZeroAtomOrTensor(A) ? A : mapDefined(inverseSquarePlus(r, X), (I) => multiply(A, I));
    };
    const [r, t] = [divide(subtract(b, s), two), divide(add(b, s), two)];
    const [I, J] = [part(r, t), part(t, r)];
    return I && J && add(odd, add(I, J));
  }
  if (isNegative(disc) !== true) {
    return undefined;
  }
  const q = root(c);
  const [p, w] = [root(subtract(multiply(two, q), b)), root(add(multiply(two, q), b))];
  const B = divide(p0, multiply(two, q));
  const A = divide(subtract(multiply(two, B), p2), multiply(two, p));
  const x2 = power(X, two);
  const mid = multiply(p, X);
  const log = makeList(symbol(LOG), divide(add(add(x2, mid), q), add(subtract(x2, mid), q)));
  const at = (k: U) =>
    makeList(symbol(ARCTAN), add(divide(multiply(two, X), w), k));
  const k = divide(p, w);
  return Eval(
    add(
      odd,
      add(
        multiply(simplify(divide(A, two)), log),
        multiply(
          simplify(divide(subtract(multiply(two, B), multiply(A, p)), w)),
          add(at(k), at(negate(k)))
        )
      )
    )
  );
}

const mapDefined = (p: U | undefined, f: (p: U) => U): U | undefined => (p === undefined ? p : f(p));

// the integral of 1/(X^2+r) for a constant r of known sign
function inverseSquarePlus(r: U, X: U): U | undefined {
  if (isPositive(r) === true) {
    const s = simplify(power(r, rational(1, 2)));
    return divide(makeList(symbol(ARCTAN), divide(X, s)), s);
  }
  if (isNegative(r) === true) {
    const s = simplify(power(negate(r), rational(1, 2)));
    const abs = (p: U) => makeList(symbol(ABS), p);
    const log = makeList(symbol(LOG), divide(abs(subtract(X, s)), abs(add(X, s))));
    return divide(log, multiply(integer(2), s));
  }
  return undefined;
}

// A rational function of X and roots of one linear g = a*X+b: u = g^(1/n)
// with n the common denominator of the exponents, X = (u^n-b)/a
function rootSubstitution(F: U, X: U, depth: number): U | undefined {
  let g: U | undefined;
  let n = 1;
  const collect = (p: U): boolean => {
    if (ispower(p) && isrational(caddr(p)) && !isinteger(caddr(p)) && Find(cadr(p), X)) {
      g = g || cadr(p);
      n = nativeInt(lcm(integer(n), denominator(caddr(p))));
      return equal(g, cadr(p));
    }
    return !iscons(p) || p.tail().every(collect);
  };
  const a = collect(F) && g && slope(g, X);
  if (!a || n > 12) {
    return undefined;
  }
  const u = usr_symbol('integral_u' + depth);
  const roots = (p: U): U =>
    ispower(p) && equal(cadr(p), g)
      ? power(u, multiply(integer(n), caddr(p)))
      : iscons(p)
      ? makeList(car(p), ...p.tail().map(roots))
      : p;
  const x = divide(subtract(power(u, integer(n)), Eval(subst(g, X, Constants.zero))), a);
  const G = simplify(
    multiply(Eval(subst(roots(F), X, x)), divide(multiply(integer(n), power(u, integer(n - 1))), a))
  );
  return isRationalIn(G, u)
    ? mapDefined(tryIntegral(G, u, depth), (I) =>
        Eval(
          subst(Find(I, symbol(ARCTANH)) ? realTerms(I, u) : I, u, power(g, rational(1, n)))
        )
      )
    : undefined;
}

export function isRationalIn(p: U, u: U): boolean {
  const isPoly = (q: U) => !Find(q, u) || ispolyexpandedform(doexpand(Eval, q), u);
  return isPoly(numerator(p)) && isPoly(denominator(p));
}

// A rational function of exp(s1*X), exp(s2*X), ... and hyperbolic functions
// of linear arguments, the slopes being rational multiples of one another:
// u = exp(s*X) with all slopes integer multiples of s
function expSubstitution(F: U, X: U, depth: number): U | undefined {
  const e = symbol(E);
  const toExp = (p: U): U => {
    if (!iscons(p)) {
      return p;
    }
    const [f, g] = [makeList(car(p), ...p.tail().map(toExp)), cadr(p)];
    if (![SINH, COSH, TANH].some((name) => isFn(p, name)) || !slope(g, X)) {
      return f;
    }
    const [plus, minus] = [power(e, g), power(e, negate(g))];
    const [sinh, cosh] = [subtract(plus, minus), add(plus, minus)];
    return isFn(p, TANH)
      ? divide(sinh, cosh)
      : divide(isFn(p, SINH) ? sinh : cosh, integer(2));
  };
  const G = Eval(toExp(F));
  const slopes: (U | undefined)[] = [];
  const collect = (p: U) => {
    if (ispower(p) && cadr(p) === e && Find(caddr(p), X)) {
      slopes.push(slope(caddr(p), X));
    } else if (iscons(p)) {
      p.tail().forEach(collect);
    }
  };
  collect(G);
  if (slopes.length === 0 || slopes.includes(undefined)) {
    return undefined;
  }
  const ratios = slopes.map((s) => divide(s, slopes[0]));
  if (!ratios.every(isrational)) {
    return undefined;
  }
  const s = divide(slopes[0], ratios.reduce((n, r) => lcm(n, denominator(r)), Constants.one));
  const u = usr_symbol('integral_u' + depth);
  // exp(s1*X+c) = exp(c)*u^(s1/s)
  const inU = (p: U): U =>
    ispower(p) && cadr(p) === e && Find(caddr(p), X)
      ? multiply(
          power(e, Eval(subst(caddr(p), X, Constants.zero))),
          power(u, divide(slope(caddr(p), X), s))
        )
      : iscons(p)
      ? makeList(car(p), ...p.tail().map(inU))
      : p;
  const H = simplify(divide(Eval(inU(G)), multiply(s, u)));
  return !Find(H, X) && isRationalIn(H, u)
    ? mapDefined(tryIntegral(H, u, depth), (I) => Eval(subst(I, u, power(e, multiply(s, X)))))
    : undefined;
}

// P/Q with Q an irreducible cubic over the rationals and deg P < 3. With r
// a real root, Q = lc*(x-r)*S(x) and P/Q = (A/(x-r) + (B*x+C)/S)/lc, which
// gives a log and the log and arctan of the quadratic S; three real roots
// (casus irreducibilis, trig form from roots) give three logs. A = P(r)/Q'(r)
// and B, C are reduced modulo Q(r) to degree 2 in r before the root, a
// Cardano radical with real cube roots, is put in.
export function cubicDenominator(F: U, X: U): U | undefined {
  const [N, D] = [numerator(F), denominator(F)];
  if (!Find(D, X) || !ispolyexpandedform(D, X) || (Find(N, X) && !ispolyexpandedform(N, X))) {
    return undefined;
  }
  const q = coeff(D, X);
  const p = coeff(N, X);
  if (q.length !== 4 || p.length > 3 || !q.every(isrational)) {
    return undefined;
  }
  // a reducible cubic has a rational root, partial fractions do that one
  const fs = factorsOf(factor(D, X)).filter((f) => Find(f, X));
  if (fs.length !== 1 || ispower(fs[0])) {
    return undefined;
  }
  const lc = q[3];
  const m = q.map((c) => divide(c, lc)); // monic: r^3 = -(m0 + m1*r + m2*r^2)
  while (p.length < 3) {
    p.push(Constants.zero);
  }
  // the part k*D'/D is k*log(abs(D)), the root is needed for the rest only
  const k = divide(p[2], multiply(integer(3), lc));
  const logD = multiply(k, makeList(symbol(LOG), makeList(symbol(ABS), D)));
  [p[0], p[1], p[2]] = [
    subtract(p[0], multiply(k, q[1])),
    subtract(p[1], multiply(k, multiply(integer(2), q[2]))),
    Constants.zero,
  ];
  if (isZeroAtomOrTensor(p[0]) && isZeroAtomOrTensor(p[1])) {
    return Eval(logD);
  }
  const { A, B, h, s1, s0, disc4 } = overCubic(p, m);
  const logAt = (r: U) =>
    multiply(evalAt(A, r), makeList(symbol(LOG), makeList(symbol(ABS), subtract(X, r))));
  const rs = realCubicRoots(m);
  if (!rs) {
    return undefined;
  }
  if (rs.length === 3) {
    return Eval(
      add(
        logD,
        divide(
          rs.map(logAt).reduce((s, t) => add(s, t)),
          lc
        )
      )
    );
  }
  // built with a symbol, the root goes in last without expanding its powers
  const r = usr_symbol('cubic_root');
  const sqrtD = power(evalAt(disc4, r), rational(1, 2));
  const S = add(
    add(power(X, integer(2)), multiply(evalAt(s1, r), X)),
    evalAt(s0, r)
  );
  const atan = makeList(symbol(ARCTAN), divide(add(multiply(integer(2), X), evalAt(s1, r)), sqrtD));
  const result = noexpand(() =>
    add(
      logD,
      divide(
        add(
          add(logAt(r), multiply(divide(evalAt(B, r), integer(2)), makeList(symbol(LOG), S))),
          divide(multiply(multiply(integer(2), evalAt(h, r)), atan), sqrtD)
        ),
        lc
      )
    )
  );
  return finished(noexpand(Eval, subst(result, r, rs[0])));
}

// p/m = A/(x-r) + (B*x+C)/S for the monic irreducible cubic m with the root r
// and S = x^2 + s1*x + s0, everything as a polynomial in r modulo m.
// h = C - B*s1/2, and disc4 = 4*s0 - s1^2 > 0 when r is the only real root
export function overCubic(p: U[], m: U[]) {
  const [, b, a] = m;
  const A = mulMod(p, invMod([b, multiply(integer(2), a), integer(3)], m), m);
  const s1 = [a, Constants.one];
  const B = [subtract(p[2], A[0]), negate(A[1]), negate(A[2])];
  const C = addPoly(
    subPoly([p[1]], mulMod(A, s1, m)),
    mulMod(B, [Constants.zero, Constants.one], m)
  );
  const h = subPoly(
    C,
    mulMod(B, s1, m).map((t) => divide(t, integer(2)))
  );
  const disc4 = [subtract(multiply(integer(4), b), multiply(a, a)), multiply(integer(2), a), integer(3)];
  return { A, B, h, s1, s0: [b, a, Constants.one], disc4 };
}

// The real roots of a monic irreducible cubic: three cosines, or one Cardano
// radical with real cube roots
export function realCubicRoots(m: U[]): U[] | undefined {
  const [c0, b, a] = m;
  // depressed t^3 + P*t + Q with x = t - a/3, discriminant (Q/2)^2 + (P/3)^3
  const third = divide(a, integer(3));
  const P = subtract(b, multiply(a, third));
  const Q = add(subtract(multiply(integer(2), power(third, integer(3))), multiply(b, third)), c0);
  const disc = add(
    power(divide(Q, integer(2)), integer(2)),
    power(divide(P, integer(3)), integer(3))
  );
  if (isnegativenumber(disc)) {
    const x = usr_symbol('cubic_root');
    const rs = rootsList(evalAt([c0, b, a, Constants.one], x), x);
    return rs.length === 3 && rs.every((r) => isdouble(zzfloat(r))) ? rs : undefined;
  }
  const cbrt = (w: U) => {
    const s = constantSign(w);
    return s === undefined ? undefined : multiply(integer(s), power(abs(w), rational(1, 3)));
  };
  const half = negate(divide(Q, integer(2)));
  const root = power(disc, rational(1, 2));
  const [u, v] = [cbrt(add(half, root)), cbrt(subtract(half, root))];
  return u === undefined || v === undefined ? undefined : [subtract(add(u, v), third)];
}

// polynomials in r as coefficient arrays, lowest first, modulo a monic cubic
function addPoly(u: U[], v: U[]): U[] {
  return Array.from({ length: Math.max(u.length, v.length) }, (_, i) =>
    add(u[i] || Constants.zero, v[i] || Constants.zero)
  );
}

function subPoly(u: U[], v: U[]): U[] {
  return addPoly(u, v.map(negate));
}

export function reduceMod(u: U[], m: U[]): U[] {
  const w = u.slice();
  for (let d = w.length - 1; d >= 3; d--) {
    for (let i = 0; i < 3; i++) {
      w[d - 3 + i] = subtract(w[d - 3 + i], multiply(w[d], m[i]));
    }
  }
  while (w.length < 3) {
    w.push(Constants.zero);
  }
  return w.slice(0, 3);
}

export function mulMod(u: U[], v: U[], m: U[]): U[] {
  const w: U[] = Array.from({ length: u.length + v.length - 1 }, () => Constants.zero);
  u.forEach((x, i) => v.forEach((y, j) => (w[i + j] = add(w[i + j], multiply(x, y)))));
  return reduceMod(w, m);
}

function degreeOf(u: U[]): number {
  let d = u.length - 1;
  while (d >= 0 && isZeroAtomOrTensor(u[d])) {
    d--;
  }
  return d;
}

// [quotient, remainder] of u by v
function divmodPoly(u: U[], v: U[]): [U[], U[]] {
  const dv = degreeOf(v);
  const rem = u.slice();
  const quot: U[] = [Constants.zero];
  for (let d = degreeOf(rem); d >= dv; d = degreeOf(rem)) {
    const t = divide(rem[d], v[dv]);
    quot[d - dv] = t;
    for (let i = 0; i <= dv; i++) {
      rem[d - dv + i] = subtract(rem[d - dv + i], multiply(t, v[i]));
    }
  }
  return [Array.from(quot, (t) => t || Constants.zero), rem];
}

// the inverse of g modulo the irreducible monic cubic m, by Euclid
export function invMod(g: U[], m: U[]): U[] {
  let [r0, r1] = [[...m.slice(0, 3), Constants.one], g];
  let [s0, s1]: U[][] = [[Constants.zero], [Constants.one]];
  while (degreeOf(r1) > 0) {
    const [quot, rem] = divmodPoly(r0, r1);
    [r0, r1] = [r1, rem];
    [s0, s1] = [s1, subPoly(s0, mulMod(quot, s1, m))];
  }
  // r1 is the nonzero constant gcd
  return reduceMod(
    s1.map((t) => divide(t, r1[0])),
    m
  );
}

export function evalAt(u: U[], r: U): U {
  return Eval(u.reduce((s, t, i) => add(s, multiply(t, power(r, integer(i)))), Constants.zero));
}

// exp together with sinh or cosh: the hyperbolic functions in exp form
function hyperbolicToExp(F: U, X: U, depth: number): U | undefined {
  const hasExp = findWhere(F, (p) => ispower(p) && cadr(p) === symbol(E) && Find(caddr(p), X));
  const hyp = findWhere(F, (p) => (isFn(p, SINH) || isFn(p, COSH)) && Find(cadr(p), X));
  if (!hasExp || !hyp) {
    return undefined;
  }
  const u = cadr(hyp);
  const plus = power(symbol(E), u);
  const minus = power(symbol(E), negate(u));
  const asExp = divide(isFn(hyp, SINH) ? subtract(plus, minus) : add(plus, minus), integer(2));
  return tryIntegral(doexpand(Eval, subst(F, hyp, asExp)), X, depth);
}

// 1/(a+b*cos(q)) and 1/(a+b*sin(q)), q linear in X, numbers a^2 > b^2:
//   cos: 2/s*arctan(sqrt((a-b)/(a+b))*tan(q/2)), s = sqrt(a^2-b^2)
//   sin: 2/s*arctan((a*tan(q/2)+b)/s)
// With a^2 < b^2 the half-angle substitution gives real logarithms.
// Tried before the table, whose entry for these is a complex logarithm.
export function realTrigReciprocal(F: U, X: U, depth: number): U | undefined {
  if (!ispower(F) || !equal(caddr(F), Constants.negOne)) {
    return undefined;
  }
  const S = cadr(F);
  const t = findWhere(S, (p) => (isFn(p, SIN) || isFn(p, COS)) && Find(cadr(p), X));
  if (!t) {
    return undefined;
  }
  const q = cadr(t);
  const slopeQ = slope(q, X);
  const u = usr_symbol('integral_u');
  const Su = subst(S, t, u);
  const b = derivative(Su, u);
  const a = Eval(subtract(Su, multiply(b, u)));
  const [an, bn] = [zzfloat(a), zzfloat(b)];
  // a = 0 is 1/cos or 1/sin, a^2 = b^2 has a tan without a log: both in the table
  if (!slopeQ || !isdouble(an) || !isdouble(bn) || an.d === 0 || an.d * an.d === bn.d * bn.d) {
    return undefined;
  }
  if (an.d * an.d < bn.d * bn.d) {
    return weierstrass(F, X, depth);
  }
  if (an.d < 0) {
    const flipped = realTrigReciprocal(power(negate(S), Constants.negOne), X, depth);
    return flipped && negate(flipped);
  }
  const s = power(subtract(power(a, integer(2)), power(b, integer(2))), rational(1, 2));
  const tanHalf = makeList(symbol(TAN), divide(q, integer(2)));
  const inner = isFn(t, COS)
    ? multiply(power(divide(subtract(a, b), add(a, b)), rational(1, 2)), tanHalf)
    : divide(add(multiply(a, tanHalf), b), s);
  return Eval(
    divide(multiply(integer(2), makeList(symbol(ARCTAN), inner)), multiply(s, slopeQ))
  );
}

// (c2*X^2+c1*X+c0)^r with c1 != 0, r a root or a negative power: with
// u = X+c1/(2*c2) the quadratic is c2*u^2+c0-c1^2/(4*c2), a table form.
// For an integer r the table picks arctan or log by the sign of
// 4*c0*c2-c1^2 and takes an undecidable sign as met, so it is asked here;
// the entries for the roots ask for the sign of c2 themselves.
function completeSquare(F: U, X: U, depth: number): U | undefined {
  const u = usr_symbol('integral_v');
  if (X === u) {
    return undefined; // two quadratics would be shifted to and fro
  }
  let k: U[] = [];
  const q = findWhere(F, (p) => {
    if (!ispower(p) || !isNumericAtom(caddr(p)) || isposint(caddr(p))) {
      return false;
    }
    if (!ispolyexpandedform(cadr(p), X)) {
      return false;
    }
    k = coeff(cadr(p), X);
    return k.length === 3 && !isZeroAtomOrTensor(k[1]);
  });
  if (!q) {
    return undefined;
  }
  const [c0, c1, c2] = k;
  const D = subtract(multiply(integer(4), multiply(c0, c2)), power(c1, integer(2)));
  if (isinteger(caddr(q)) && isPositive(D) !== true && isNegative(D) !== true) {
    return undefined;
  }
  const h = divide(c1, multiply(integer(2), c2));
  const shifted = add(
    multiply(c2, power(u, integer(2))),
    subtract(c0, divide(power(c1, integer(2)), multiply(integer(4), c2)))
  );
  const G = subst(subst(F, cadr(q), shifted), X, subtract(u, h));
  const I = tryIntegral(doexpand(Eval, G), u, depth);
  // log(w) as it is, abs only in what integral() shows: defint needs log(w)
  // where the root is imaginary, log(abs(w)) has derivative Re(w'/w) there
  return I && Eval(subst(I, u, add(X, h)));
}

// A term c*log(w), c free of X and w with a root in it, becomes
// c*log(abs(w)): X+sqrt(X^2-4) is negative for X < -2, and
// d/dX log|w| = w'/w wherever w is real, so this is the same antiderivative
// for w > 0 and the real one for w < 0. realLogs of integral.ts asks for a
// provably real w, which a root of a quadratic with real roots is not.
// Only for the result integral() shows: where the root is imaginary,
// log(abs(w)) has derivative Re(w'/w), not w'/w, so defint takes the
// antiderivative without this.
export function realRootLogs(F: U, X: U): U {
  // roots of a polynomial only: the logs of sqrt(tan(X)) are positive as they are
  const isRoot = (p: U) =>
    ispower(p) &&
    isrational(caddr(p)) &&
    !isinteger(caddr(p)) &&
    Find(cadr(p), X) &&
    ispolyexpandedform(cadr(p), X);
  const term = (t: U): U => {
    const withX = factorsOf(t).filter((f) => Find(f, X));
    const L = withX[0];
    if (withX.length !== 1 || !isFn(L, LOG) || !findWhere(cadr(L), isRoot)) {
      return t;
    }
    // a provably real w is left to realLogs, which sees the simplified result
    const w = cadr(L);
    // an argument with abs(X) in it has been made real by its table entry
    if (isReal(w) === true || isPositive(w) === true || Find(w, symbol(ABS))) {
      return t;
    }
    // abs takes the numeric content out, 1/5*abs(...), and log(1/5) is a
    // constant of integration. abs is not idempotent (it may first turn the
    // sign and find the content only in that form), so the final Eval of
    // integral() would bring the constant back: repeat until it is stable.
    let v = w;
    for (let i = 0; i < 3; i++) {
      const A = abs(isFn(v, ABS) ? cadr(v) : v);
      v = ismultiply(A) ? partition(A, X)[1] : A;
    }
    return multiply(product(factorsOf(t).filter((f) => f !== L)), logarithm(v));
  };
  return (isadd(F) ? F.tail() : [F]).reduce((acc: U, t: U) => add(acc, term(t)), Constants.zero);
}

// tan(q)^(1/2) and tan(q)^(-1/2), q linear in X: with u = sqrt(tan(q)) the
// integrand is 2*u^2/(1+u^4) or 2/(1+u^4), so with m = sqrt(2)*u the integral is
// +-(log(u^2-m+1)-log(u^2+m+1))/(2*sqrt(2)) + (arctan(m+1)+arctan(m-1))/sqrt(2).
// A positive constant c in (c*tan(q))^r comes out as c^r.
function sqrtTan(F: U, X: U): U | undefined {
  const inverse = ispower(F) && equalq(caddr(F), -1, 2);
  if (!ispower(F) || !(inverse || equalq(caddr(F), 1, 2))) {
    return undefined;
  }
  const [c, tan] = ismultiply(cadr(F)) ? partition(cadr(F), X) : [Constants.one, cadr(F)];
  const a = isFn(tan, TAN) && isPositive(c) === true && slope(cadr(tan), X);
  if (!a) {
    return undefined;
  }
  const r2 = power(integer(2), rational(1, 2));
  const m = multiply(r2, power(tan, rational(1, 2)));
  const t1 = add(tan, Constants.one);
  // both arguments are positive: (u-1/sqrt(2))^2+1/2 and (u+1/sqrt(2))^2+1/2
  const log = subtract(makeList(symbol(LOG), subtract(t1, m)), makeList(symbol(LOG), add(t1, m)));
  const atan = add(
    makeList(symbol(ARCTAN), add(m, Constants.one)),
    makeList(symbol(ARCTAN), subtract(m, Constants.one))
  );
  const sum = add(divide(inverse ? negate(log) : log, multiply(integer(2), r2)), divide(atan, r2));
  return Eval(divide(multiply(power(c, caddr(F)), sum), a));
}

// the argument q of the first sin, cos or tan with X in it, if linear in X
function trigArgument(F: U, X: U): U | undefined {
  const t = findWhere(
    F,
    (p) => (isFn(p, SIN) || isFn(p, COS) || isFn(p, TAN)) && Find(cadr(p), X)
  );
  return t && slope(cadr(t), X) ? cadr(t) : undefined;
}

function substTrig(F: U, q: U, sin: U, cos: U, tan: U): U {
  const at = (name: string) => makeList(symbol(name), q);
  return subst(subst(subst(F, at(SIN), sin), at(COS), cos), at(TAN), tan);
}

// rationalize() leaves the fractions inside a denominator: bottom-up, and
// unexpanded, or Eval distributes each numerator over its denominator again
export function together(p: U): U {
  return iscons(p)
    ? rationalize(noexpand(Eval, makeList(car(p), ...p.tail().map(together))))
    : p;
}

const MAX_DEGREE = 8;

// N/D in lowest terms, undefined unless both are polynomials in u of a
// degree the partial fractions can take
function lowestTerms(N: U, D: U, u: U): U | undefined {
  [N, D] = [N, D].map((p) => doexpand(Eval, p));
  const isPoly = (p: U) =>
    !Find(p, u) || (ispolyexpandedform(p, u) && coeff(p, u).length <= MAX_DEGREE + 1);
  if (!isPoly(N) || !isPoly(D)) {
    return undefined;
  }
  const g = gcd(N, D);
  return Find(g, u) ? divide(divpoly(N, g, u), divpoly(D, g, u)) : divide(N, D);
}

// A rational function of tan(q), sin(q)^2, cos(q)^2 and sin(q)*cos(q) (it
// has the period pi), q linear in X: u = tan(q), sin = u*c, cos = c,
// c^2 = 1/(1+u^2), dX = du/(q'*(1+u^2)). Numerator and denominator are
// either both even or both odd in c; if odd, both are multiplied by c.
// sin(x)*tan(x), tan(x)/cos(x): tan next to sin or cos is written as
// sin/cos, which the table and the substitutions above integrate in short
// form. tan alone stays for the tan substitution.
function tanWithSinCos(F: U, X: U, depth: number): U | undefined {
  const tan = findWhere(F, (p) => isFn(p, TAN) && Find(cadr(p), X));
  if (!tan || !findWhere(F, (p) => isFn(p, SIN) || isFn(p, COS))) {
    return;
  }
  const q = cadr(tan);
  return tryIntegral(
    subst(F, tan, divide(sine(q), cosine(q))),
    X,
    depth
  );
}

function tanSubstitution(F: U, X: U, depth: number): U | undefined {
  const q = trigArgument(F, X);
  if (!q) {
    return undefined;
  }
  const u = usr_symbol('integral_t');
  const c = usr_symbol('integral_c');
  const G = together(substTrig(F, q, multiply(u, c), c, u));
  if (Find(G, X)) {
    return undefined;
  }
  const w = add(Constants.one, power(u, integer(2)));
  const inU = (p: U) =>
    doexpand(Eval, evenPowers(doexpand(Eval, p), c, power(w, Constants.negOne)));
  let [N, D] = [numerator(G), denominator(G)].map(inU);
  if (Find(N, c) || Find(D, c)) {
    [N, D] = [numerator(G), denominator(G)].map((p) => inU(multiply(p, c)));
  }
  if (Find(N, c) || Find(D, c)) {
    return undefined;
  }
  const H = together(divide(N, multiply(D, multiply(slope(q, X), w))));
  const R = lowestTerms(numerator(H), denominator(H), u);
  const I = R && tryIntegral(R, u, depth);
  return I && backSubstitute(I, u, makeList(symbol(TAN), q), q);
}

// sin(2*x)/cos(x): all angles as multiples of one
function multipleAngles(F: U, X: U, depth: number): U | undefined {
  const q = trigArgument(F, X);
  const G = q && trigexpand(F);
  return G && !equal(F, G) ? tryIntegral(G, X, depth) : undefined;
}

// Any rational function of sin(q), cos(q), tan(q), q linear in X:
// t = tan(q/2), sin = 2*t/(1+t^2), cos = (1-t^2)/(1+t^2), dX = 2*dt/(q'*(1+t^2))
function weierstrass(F: U, X: U, depth: number): U | undefined {
  const q = trigArgument(F, X);
  if (!q) {
    return undefined;
  }
  const t = usr_symbol('integral_t');
  const t2 = power(t, integer(2));
  const w = add(Constants.one, t2);
  const sin = divide(multiply(integer(2), t), w);
  const tan = divide(multiply(integer(2), t), subtract(Constants.one, t2));
  const G = substTrig(F, q, sin, divide(subtract(Constants.one, t2), w), tan);
  if (Find(G, X)) {
    return undefined;
  }
  const H = together(divide(multiply(integer(2), G), multiply(slope(q, X), w)));
  const R = lowestTerms(numerator(H), denominator(H), t);
  const I = R && tryIntegral(R, t, depth);
  const half = divide(q, integer(2));
  return I && backSubstitute(I, t, makeList(symbol(TAN), half), half);
}

// u = tan(angle) again: arctan(u) is the angle itself (up to a constant on
// each interval between the poles), and every log gets a readable argument
function backSubstitute(I: U, u: U, tan: U, angle: U): U {
  return Eval(subst(subst(realTerms(I, u), makeList(symbol(ARCTAN), u), angle), u, tan));
}

// every log and arctanh in the sum I as logs of absolute values
export function realTerms(I: U, u: U): U {
  const terms = isadd(I) ? I.tail() : [I];
  return terms
    .filter((term) => Find(term, u))
    .reduce((acc: U, term: U) => add(acc, splitLog(term, u)), Constants.zero);
}

// c*log(N/D) = c*log|N| - c*log|D| up to a constant, where N and D lose
// their numeric content; c*arctanh(w) = c/2*log((1+w)/(1-w)) is only real
// for |w| < 1, the logs of the absolute values everywhere
function splitLog(term: U, u: U): U {
  const fs = factorsOf(term);
  const withU = fs.filter((f) => Find(f, u));
  const L = withU[0];
  if (withU.length !== 1 || !(isFn(L, LOG) || isFn(L, ARCTANH))) {
    return term;
  }
  let c = product(fs.filter((f) => f !== L));
  let w = cadr(L);
  if (isFn(L, ARCTANH)) {
    c = divide(c, integer(2));
    w = divide(add(Constants.one, w), subtract(Constants.one, w));
  }
  w = together(w);
  const part = (p: U): U => {
    p = primitivePart(isFn(p, ABS) ? cadr(p) : p, u);
    return !Find(p, u) ? Constants.zero : logarithm(isPositive(p) === true ? p : abs(p));
  };
  return multiply(c, subtract(part(numerator(w)), part(denominator(w))));
}

// 6*u+2 becomes 3*u+1, sqrt(2)*u-2 becomes u-sqrt(2), -u+2 becomes u-2
function primitivePart(p: U, u: U): U {
  if (!Find(p, u) || !ispolyexpandedform(p, u)) {
    return p;
  }
  const k = coeff(p, u);
  const lead = k[k.length - 1];
  let g = k.every((n) => isrational(n)) ? k.reduce(gcd) : lead;
  if (isnegativeterm(lead) !== isnegativeterm(g)) {
    g = negate(g);
  }
  return doexpand(Eval, divide(p, g));
}

// tan(u)^2 = 1/cos(u)^2 - 1
function tanSquared(F: U, X: U, depth: number): U | undefined {
  const t = findWhere(F, (p) => ispower(p) && isFn(cadr(p), TAN) && equal(caddr(p), integer(2)));
  if (!t) {
    return undefined;
  }
  const u = cadr(cadr(t));
  const G = Eval(subst(F, t, subtract(power(makeList(symbol(COS), u), integer(-2)), Constants.one)));
  return tryIntegral(G, X, depth);
}

export function findWhere(p: U, pred: (q: U) => boolean): U | undefined {
  if (!iscons(p)) {
    return undefined;
  }
  if (pred(p)) {
    return p;
  }
  for (const el of p.tail()) {
    const found = findWhere(el, pred);
    if (found) {
      return found;
    }
  }
  return undefined;
}

// F = h(g(X))*g'(X): integral of h(u) at u = g. g runs over the
// subexpressions of F containing X, plus sin(X) and cos(X) for odd trig
// powers, where the even powers of the other function become 1-u^2.
function bySubstitution(F: U, X: U, depth: number): U | undefined {
  const u = usr_symbol('integral_u');
  const bound = boundVariables(F);
  for (const g of candidates(F, X)) {
    // u = t*x in d(f(t*x),x) would hide that f depends on x
    if (bound.some((v) => v !== X && Find(g, v))) {
      continue;
    }
    const dg = derivative(g, X);
    if (isZeroAtomOrTensor(dg)) {
      continue;
    }
    const ratio = Eval(divide(F, dg));
    let h = subst(ratio, g, u);
    if (ispower(g) && cadr(g) === symbol(E)) {
      // 1/exp(p) is kept as exp(-p)
      h = subst(h, power(symbol(E), negate(caddr(g))), power(u, Constants.negOne));
    }
    if (Find(h, X) && isadd(ratio)) {
      // expanded, arctan(x)/(x^2+1) over 1/(x^2+1) does not cancel
      h = subst(noexpand(divide, F, dg), g, u);
    }
    if (Find(h, X) && isFn(g, SIN)) {
      h = evenPowers(h, makeList(symbol(COS), X), oneMinusSquare(u));
    } else if (Find(h, X) && isFn(g, COS)) {
      h = evenPowers(h, makeList(symbol(SIN), X), oneMinusSquare(u));
    }
    if (Find(h, X)) {
      continue;
    }
    const I = tryIntegral(Eval(h), u, depth);
    if (I !== undefined) {
      return subst(I, u, g);
    }
  }
  return undefined;
}

function boundVariables(p: U): U[] {
  if (!iscons(p)) {
    return [];
  }
  const inner = p.tail().reduce((acc: U[], q) => acc.concat(boundVariables(q)), []);
  if (car(p) === symbol(DEFINT)) {
    return inner.concat(p.tail().filter((_, i) => i % 3 === 1));
  }
  return [AT, DERIVATIVE, INTEGRAL, PRODUCT, SUM].some((n) => isFn(p, n)) ? inner.concat(caddr(p)) : inner;
}

function candidates(F: U, X: U): U[] {
  const acc: U[] = [];
  const walk = (p: U, root: boolean) => {
    if (!iscons(p) || !Find(p, X)) {
      return;
    }
    if (!root && !acc.some((q) => equal(q, p))) {
      acc.push(p);
    }
    p.tail().forEach((el) => walk(el, false));
  };
  walk(F, true);
  if (Find(F, symbol(SIN)) || Find(F, symbol(COS))) {
    for (const fn of [SIN, COS]) {
      const t = makeList(symbol(fn), X);
      if (!acc.some((q) => equal(q, t))) {
        acc.push(t);
      }
    }
  }
  return acc;
}

function oneMinusSquare(u: U): U {
  return subtract(Constants.one, power(u, integer(2)));
}

// fn^(2k) becomes square^k
function evenPowers(p: U, fn: U, square: U): U {
  if (!iscons(p)) {
    return p;
  }
  if (ispower(p) && equal(cadr(p), fn) && iseveninteger(caddr(p))) {
    return power(square, divide(caddr(p), integer(2)));
  }
  return makeList(...p.map((el) => evenPowers(el, fn, square)));
}

// Integration by parts, u chosen by LIATE: a log, inverse trig or erf
// factor, else a power of X against the rest (exp, trig, ...). With u = X^n
// the smallest power that makes the rest integrable is taken, so that
// x^2*exp(-x^2) becomes x times x*exp(-x^2).
function byParts(F: U, X: U, depth: number): U | undefined {
  const fs = factorsOf(F).filter((f) => Find(f, X));
  const isL = (f: U): boolean =>
    [LOG, ARCSIN, ARCCOS, ARCTAN, ARCSINH, ARCCOSH, ARCTANH, ERF].some((n) => isFn(f, n)) ||
    (ispower(f) && isL(cadr(f)) && isposint(caddr(f)));
  const L = fs.filter(isL);
  const rest = fs.filter((f) => !isL(f));
  if (L.length === 1) {
    return parts(L[0], product(rest), X, depth);
  }
  if (L.length > 0) {
    return undefined;
  }
  const P = fs.filter((f) => ispolyexpandedform(f, X));
  const others = fs.filter((f) => !ispolyexpandedform(f, X));
  if (P.length === 0 || others.length === 0) {
    return undefined;
  }
  const n = coeff(product(P), X).length - 1;
  for (let k = 1; k <= n; k++) {
    const r = parts(
      power(X, integer(k)),
      multiply(divide(product(P), power(X, integer(k))), product(others)),
      X,
      depth
    );
    if (r !== undefined) {
      return r;
    }
  }
  return undefined;
}

export function product(fs: U[]): U {
  return fs.reduce(multiply, Constants.one);
}

// u*v - integral(v*u')
function parts(u: U, dv: U, X: U, depth: number): U | undefined {
  const v = tryIntegral(dv, X, depth);
  if (v === undefined) {
    return undefined;
  }
  const rest = Eval(multiply(v, derivative(u, X)));
  // log(X+sqrt(X^2+1)) has the derivative 1/sqrt(X^2+1) only when simplified
  const J = tryIntegral(rest, X, depth) || tryIntegral(simplify(rest), X, depth);
  return J === undefined ? undefined : subtract(multiply(u, v), J);
}
