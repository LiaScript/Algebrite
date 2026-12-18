import {
  ARCCOS,
  ARCSIN,
  cadr,
  caddr,
  Constants,
  COS,
  isadd,
  isfactorial,
  ispower,
  PI,
  SIN,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { arctan } from './arctan';
import { hasSymbol } from './assume';
import { integer, nativeInt, rational } from './bignum';
import { coeff } from './coeff';
import { cosine } from './cos';
import { denominator } from './denominator';
import { derivative } from './derivative';
import { Eval } from './eval';
import { apart } from './expand';
import { zzfloat } from './float';
import { isFn, factorsOf, slope, trigProductToSum } from './integral_heuristic';
import {
  equaln,
  isnegativeterm,
  ispolyexpandedform,
  isZeroAtomOrTensor
} from './is';
import { makeList } from './list';
import { logarithm } from './log';
import { exponential, yyexpand } from './misc';
import { divide, multiply, negate } from './multiply';
import { numerator } from './numerator';
import { power } from './power';
import { sgn } from './sgn';
import { simplify } from './simplify';
import { sine } from './sin';
import { subst } from './subst';
import { isRationalFunction, splitPower } from './sum';
import { denominatorFactors, fromFirst } from './sum_symmetric';
import { bernoulliNumber } from './zeta';

// Sums of c(x)*cos(alpha*x+beta) and c(x)*sin(alpha*x+beta) over integers x.

interface Trig {
  c: U;
  trig: (p: U) => U; // sine or cosine
  isSine: boolean;
  alpha: U;
  beta: U;
}

// sin(k*x)^2 and other products as a sum of single sines and cosines
export function linearTrig(f: U, x: U): U {
  return (isadd(f) ? f.tail() : [f]).reduce((sum: U, t) => {
    const s = trigProductToSum(t, x);
    return s
      ? s.terms.reduce((acc, p) => add(acc, s.others.reduce(multiply, p)), sum)
      : add(sum, t);
  }, Constants.zero);
}

function trigOf(t: U, x: U): Trig | null {
  const found = factorsOf(t).filter((p) => (isFn(p, SIN) || isFn(p, COS)) && Find(p, x));
  if (found.length !== 1) {
    return null;
  }
  const arg = cadr(found[0]);
  const alpha = slope(arg, x);
  if (!alpha) {
    return null;
  }
  const c = divide(t, found[0]);
  const isSine = isFn(found[0], SIN);
  return hasTrig(c, x)
    ? null
    : { c, isSine, trig: isSine ? sine : cosine, alpha, beta: Eval(subst(arg, x, Constants.zero)) };
}

const hasTrig = (p: U, x: U): boolean =>
  factorsOf(p).some((q) => (isFn(q, SIN) || isFn(q, COS)) && Find(q, x));

const polynomial = (x: U) => (p: U) => !Find(p, x) || ispolyexpandedform(p, x);

// sum of p(x)*g(x) for a polynomial p from the sum S(alpha, beta) of g(x):
// d/dalpha of cos(alpha*x+beta-pi/2) is x*cos(alpha*x+beta)
function withPolynomial(p: U, x: U, { alpha, beta }: Trig, S: (alpha: U, beta: U) => U): U {
  const c = coeff(p, x);
  if (c.length <= 1) {
    return multiply(p, S(alpha, beta));
  }
  const y = usr_symbol('$a');
  return c.reduce((sum: U, cj, j) => {
    if (isZeroAtomOrTensor(cj)) {
      return sum;
    }
    let g = S(j ? y : alpha, subtract(beta, multiply(rational(j, 2), symbol(PI))));
    for (let i = 0; i < j; i++) {
      g = derivative(g, y);
    }
    return add(sum, multiply(cj, Eval(subst(g, y, alpha))));
  }, Constants.zero);
}

// sum_{x=a}^{b} p(x)*r^x*cos(alpha*x+beta), or sin
export function trigSum(t: U, x: U, a: U, b: U): U | null {
  const f = trigOf(t, x);
  const split = f && splitPower(f.c, x, polynomial(x));
  if (!split) {
    return null;
  }
  const { p, r } = split;
  const n = add(subtract(b, a), Constants.one);
  const half = rational(1, 2);
  if (!equaln(r, 1)) {
    const end = add(b, Constants.one);
    const sum = withPolynomial(p, x, f, (al, be) =>
      subtract(geometric(r, f, al, be, a), geometric(r, f, al, be, end))
    );
    return simplify(sum);
  }
  // alpha a multiple of 2*pi: the same term n times
  if (isZeroAtomOrTensor(sine(multiply(f.alpha, half)))) {
    return Find(p, x) ? null : multiply(multiply(p, n), f.trig(add(multiply(f.alpha, a), f.beta)));
  }
  const sum = withPolynomial(p, x, f, (al, be) =>
    multiply(
      divide(sine(multiply(multiply(al, n), half)), sine(multiply(al, half))),
      f.trig(yyexpand(add(multiply(multiply(al, add(a, b)), half), be)))
    )
  );
  return Find(p, x) ? simplify(sum) : sum;
}

// sum_{x>=a} r^x*cos(al*x+be), the real part of z^a/(1-z) for z = r*exp(i*al)
function geometric(r: U, f: Trig, al: U, be: U, a: U): U {
  const at = (v: U) => f.trig(yyexpand(add(multiply(al, v), be)));
  return divide(
    multiply(
      power(r, a),
      subtract(at(a), multiply(r, at(subtract(a, Constants.one))))
    ),
    distance(r, al)
  );
}

// abs(1-r*exp(i*al))^2
const distance = (r: U, al: U): U =>
  subtract(add(Constants.one, power(r, integer(2))), multiply(multiply(integer(2), r), cosine(al)));

// abs(r), 0 for a symbolic r: the formula holds where the series converges
const size = (r: U): number => {
  const v = zzfloat(r);
  return hasSymbol(r) ? 0 : 'd' in v ? Math.abs(v.d) : NaN;
};

// the series up to infinity
export function trigSeries(t: U, x: U, a: U): U | null {
  const f = trigOf(t, x);
  const from = nativeInt(a);
  if (!f || isNaN(from)) {
    return null;
  }
  const split = splitPower(f.c, x, polynomial(x));
  if (split) {
    const { p, r } = split;
    return size(r) < 1
      ? simplify(withPolynomial(p, x, f, (al, be) => geometric(r, f, al, be, a)))
      : null;
  }
  const term = (k: number) => Eval(subst(t, x, integer(k)));
  return overFactorial(f, x, from, term) || overPower(f, x, from);
}

// sum_{x>=0} r^x*cos(al*x+be)/x! = exp(r*cos(al))*cos(r*sin(al)+be)
function overFactorial(f: Trig, x: U, from: number, term: (k: number) => U): U | null {
  const F = factorsOf(denominator(f.c)).find((p) => isfactorial(p) && cadr(p) === x);
  const split = F && splitPower(simplify(multiply(f.c, F)), x, (p) => !Find(p, x));
  if (!split) {
    return null;
  }
  const { p, r } = split;
  const sum = multiply(
    multiply(p, exponential(multiply(r, cosine(f.alpha)))),
    f.trig(add(multiply(r, sine(f.alpha)), f.beta))
  );
  return fromFirst(sum, 0, from, term);
}

// partial fractions p/(q*x+m)^s times r^x: with n = q*x+m the angle is
// al/q*n + be-al*m/q, over all n (q = 1) or the odd n (q = 2)
function overPower(f: Trig, x: U, from: number): U | null {
  const split = splitPower(f.c, x, isRationalFunction(x));
  if (!split || !(size(split.r) <= 1)) {
    return null;
  }
  let { alpha } = f;
  let { r } = split;
  // (-1)^x*cos(al*x+be) = cos((al+pi)*x+be)
  if (!hasSymbol(r) && equaln(r, -1)) {
    alpha = add(alpha, symbol(PI));
    r = Constants.one;
  }
  const P = apart(split.p, x);
  let sum: U = Constants.zero;
  for (const part of isadd(P) ? P.tail() : [P]) {
    const g = onePower(part, r, { ...f, alpha }, x, from);
    if (!g) {
      return null;
    }
    sum = add(sum, g);
  }
  return sum;
}

function onePower(part: U, r: U, f: Trig, x: U, from: number): U | null {
  const D = denominatorFactors(part, x);
  if (D.length !== 1 || Find(numerator(part), x)) {
    return null;
  }
  const [base, s] = ispower(D[0]) ? [cadr(D[0]), nativeInt(caddr(D[0]))] : [D[0], 1];
  const k = ispolyexpandedform(base, x) ? coeff(base, x) : [];
  const c = simplify(multiply(part, power(base, integer(s))));
  // the base as a multiple of q*x+m
  const quotient = k.length === 2 ? divide(k[0], k[1]) : Constants.zero;
  const q = nativeInt(quotient) === nativeInt(quotient) ? 1 : 2;
  const m = nativeInt(multiply(quotient, integer(q)));
  if (k.length !== 2 || !(s >= 1) || isNaN(m)) {
    return null;
  }
  const front = divide(c, power(divide(k[1], integer(q)), integer(s)));
  const theta = divide(f.alpha, integer(q));
  const phase = subtract(f.beta, multiply(theta, integer(m)));
  const odd = q === 2;

  const isOne = equaln(r, 1);
  if (!isOne && (s !== 1 || odd)) {
    return null; // shortcut: polylogarithms
  }
  // cos(theta*n+phase) = cos(phase)*cos(theta*n) - sin(phase)*sin(theta*n)
  const [C, S] = [cosine(phase), sine(phase)];
  const weights = f.isSine ? [S, C] : [C, negate(S)];
  let sum: U = Constants.zero;
  for (const [i, w] of weights.entries()) {
    if (isZeroAtomOrTensor(w)) {
      continue;
    }
    const value = isOne ? fourierSum(theta, s, i === 1, odd) : logSum(r, theta, i === 1);
    if (!value) {
      return null;
    }
    sum = add(sum, multiply(w, value));
  }
  // sum over n of r^(n-m)/n^s
  const start = q * from + m;
  const total = fromFirst(sum, odd ? 0 : 1, odd ? (start - 1) / 2 : start, (j) => {
    const n = odd ? 2 * j + 1 : j;
    return divide(
      multiply(power(r, integer(n)), f.trig(add(multiply(theta, integer(n)), phase))),
      power(integer(n), integer(s))
    );
  });
  return start > 0 && total ? multiply(multiply(front, power(r, integer(-m))), total) : null;
}

// sum_{n>=1} r^n*cos(n*y)/n and r^n*sin(n*y)/n for abs(r) < 1
function logSum(r: U, y: U, isSine: boolean): U {
  return isSine
    ? arctan(divide(multiply(r, sine(y)), subtract(Constants.one, multiply(r, cosine(y)))))
    : multiply(rational(-1, 2), logarithm(distance(r, y)));
}

// sum cos(n*y)/n^s or sin(n*y)/n^s over n = 1, 2, ... or n = 1, 3, ...: on
// 0 <= y <= 2*pi a Bernoulli polynomial,
//   (-1)^(floor(s/2)+1)*(2*pi)^s/(2*s!)*B_s(y/(2*pi)),
// for even s with cos and odd s with sin. With v = arccos(cos(y)), the
// distance from y to the next multiple of 2*pi, the formula holds for every
// y. cos(n*y)/n is a logarithm, the others have no elementary value.
function fourierSum(y: U, s: number, isSine: boolean, odd: boolean): U | null {
  const cos = cosine(y);
  if (s === 1 && !isSine) {
    return odd
      ? multiply(
          rational(1, 4),
          logarithm(divide(add(Constants.one, cos), subtract(Constants.one, cos)))
        )
      : multiply(rational(-1, 2), logarithm(subtract(integer(2), multiply(integer(2), cos))));
  }
  if ((s % 2 === 1) !== isSine || s > 20) {
    return null;
  }
  const pi = symbol(PI);
  const arccos = (p: U) =>
    isFn(p, SIN)
      ? subtract(divide(pi, integer(2)), Eval(makeList(symbol(ARCSIN), p)))
      : Eval(makeList(symbol(ARCCOS), p));
  const v = isnegativeterm(cos) ? subtract(pi, arccos(negate(cos))) : arccos(cos);
  const twoPi = multiply(integer(2), pi);
  const B = (w: U): U => {
    let binomial: U = Constants.one;
    let sum: U = Constants.zero;
    for (let j = 0; j <= s; j++) {
      // B_j*(2*pi)^j*w^(s-j)
      const part = multiply(multiply(bernoulliNumber(j), power(twoPi, integer(j))), power(w, integer(s - j)));
      sum = add(sum, multiply(binomial, part));
      binomial = divide(multiply(binomial, integer(s - j)), integer(j + 1));
    }
    return sum;
  };
  let front: U = rational(Math.floor(s / 2) % 2 === 0 ? -1 : 1, 2);
  for (let j = 2; j <= s; j++) {
    front = divide(front, integer(j));
  }
  // the even n are cos(m*2*y)/(2*m)^s, with 2*v in [0, 2*pi]
  const value = odd
    ? subtract(B(v), divide(B(multiply(integer(2), v)), power(integer(2), integer(s))))
    : B(v);
  const r = multiply(front, yyexpand(value));
  return isSine ? multiply(r, sgn(sine(y))) : r;
}
