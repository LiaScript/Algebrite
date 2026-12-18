import {
  Constants,
  isadd,
  ismultiply,
  isNumericAtom,
  ispower,
  isrational,
  noexpand,
  PI,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { isNegative, isPositive } from './assume';
import { integer, nativeInt, rational } from './bignum';
import { coeff } from './coeff';
import { cosine } from './cos';
import { ycosh } from './cosh';
import { denominator } from './denominator';
import { derivative } from './derivative';
import { Eval } from './eval';
import { apart } from './expand';
import { isnegativeterm, isposint, ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { logarithm } from './log';
import { makeList } from './list';
import { yyexpand } from './misc';
import { divide, multiply, negate } from './multiply';
import { numerator } from './numerator';
import { power } from './power';
import { rationalize } from './rationalize';
import { simplify } from './simplify';
import { sine } from './sin';
import { ysinh } from './sinh';
import { subst } from './subst';
import { zeta } from './zeta';

/* Sums of a rational function R over x = a, a+1, ..., with or without the sign
(-1)^x, when R is symmetric about an integer or half-integer c. With j = x-c
the sum over j > 0 is half the sum over all integers (half-integers) j, which
the residues of pi*cot(pi*z), pi/sin(pi*z), ... give:

  j = 1, 2, ...     sum 1/(j^2-t)                = 1/(2t) - pi*cot(pi*w)/(2w)
                    sum (-1)^j/(j^2-t)           = 1/(2t) - pi/(2w*sin(pi*w))
  j = 1/2, 3/2, ... sum 1/(j^2-t)                = pi*tan(pi*w)/(2w)
                    sum (-1)^(j-1/2)*j/(j^2-t)   = pi/(2*cos(pi*w))

with w^2 = t, and the hyperbolic functions for t < 0. Higher powers of
1/(j^2-t) are derivatives with respect to t.

*/

interface Grid {
  half: boolean;
  alternating: boolean;
}

// more terms than this are not added to or taken from a known series
const MAX_HEAD = 50;

// r = s*y^2 with s = -1 for a term with a minus sign. y is any square root,
// x for x^2: it goes into even functions only.
export function squareRoot(r: U): { y: U; negative: boolean } {
  const negative = isnegativeterm(r) || isNegative(r) === true;
  const p = negative ? negate(r) : r;
  const half = rational(1, 2);
  const y = (ismultiply(p) ? p.tail() : [p])
    .map((f) =>
      ispower(f) && isNumericAtom(caddrOf(f))
        ? power(f.tail()[0], multiply(caddrOf(f), half))
        : power(f, half)
    )
    .reduce(multiply, Constants.one);
  return { y, negative };
}

const caddrOf = (p: U): U => (ispower(p) ? p.tail()[1] : Constants.one);

// sum_{j>0} (+-1)^j/j^s on the grid, null without a closed form
export function powerSum(s: U, { half, alternating }: Grid): U | null {
  const two = (e: U) => power(integer(2), e);
  if (!half) {
    return !alternating
      ? zeta(s)
      : nativeInt(s) === 1
      ? negate(logarithm(integer(2)))
      : negate(multiply(subtract(Constants.one, two(subtract(Constants.one, s))), zeta(s)));
  }
  if (!alternating) {
    return multiply(subtract(two(s), Constants.one), zeta(s));
  }
  // sum (-1)^n/(n+1/2)^(2m+1) = pi^(2m+1)/2*c(m), 1/cos(y) = sum c(m)*y^(2m)
  const n = nativeInt(s);
  if (isNaN(n) || n % 2 === 0 || n > 2 * MAX_HEAD) {
    return null;
  }
  const c: U[] = [Constants.one];
  for (let m = 1; m <= (n - 1) / 2; m++) {
    let next: U = Constants.zero;
    let f: U = Constants.one; // (-1)^(k+1)/(2k)!
    for (let k = 1; k <= m; k++) {
      f = divide(f, integer((k === 1 ? 1 : -1) * 2 * k * (2 * k - 1)));
      next = add(next, multiply(f, c[m - k]));
    }
    c.push(next);
  }
  return multiply(divide(power(symbol(PI), s), integer(2)), c[(n - 1) / 2]);
}

// the sum over j > 0 (with the factor j on the alternating half-integers) of
// 1/(j^2-t) at t = w^2, or t = -w^2 when negative
function simplePole(w: U, negative: boolean, { half, alternating }: Grid): U {
  const pi = symbol(PI);
  const z = multiply(pi, w);
  const [sin, cos] = negative ? [ysinh, ycosh] : [sine, cosine];
  const front = divide(pi, multiply(integer(2), w));
  if (half) {
    return alternating
      ? divide(pi, multiply(integer(2), cos(z)))
      : multiply(front, tangent(z, negative));
  }
  const edge = divide(Constants.one, multiply(integer(2), power(w, integer(2))));
  const r = subtract(edge, divide(front, alternating ? sin(z) : tangent(z, negative)));
  return negative ? negate(r) : r;
}

const tangent = (z: U, hyperbolic: boolean): U =>
  Eval(makeList(symbol(hyperbolic ? 'tanh' : 'tan'), z));

// the same for (e*t+f)/(t^2+b*t+c) at t = j^2, whose zeros are the conjugate
// numbers (p+i*q)^2 and (p-i*q)^2
function conjugatePoles(e: U, f: U, b: U, c: U, { half, alternating }: Grid): U {
  const pi = symbol(PI);
  const M = power(c, rational(1, 2));
  const u = divide(b, integer(-2));
  const v = power(subtract(c, multiply(u, u)), rational(1, 2));
  const part = (s: U) => simplify(power(divide(s, integer(2)), rational(1, 2)));
  const [p, q] = [part(add(M, u)), part(subtract(M, u))];
  const [P, Q] = [multiply(pi, p), multiply(pi, q)];
  const double = (t: U) => multiply(integer(2), t);
  const pair = (s: U, t: U) => multiply(double(s), t);
  const cosh2Q = ycosh(double(Q));
  const cos2P = cosine(double(P));
  // C = cr+i*ci is cot, 1/sin, tan or 1/cos of pi*(p+i*q)
  const [cr, ci] = half
    ? alternating
      ? [pair(cosine(P), ycosh(Q)), pair(sine(P), ysinh(Q))]
      : [sine(double(P)), ysinh(double(Q))]
    : alternating
    ? [pair(sine(P), ycosh(Q)), negate(pair(cosine(P), ysinh(Q)))]
    : [sine(double(P)), negate(ysinh(double(Q)))];
  const size = half ? add(cosh2Q, cos2P) : subtract(cosh2Q, cos2P);
  // A = (e*t+f)/(p+i*q), without the division on the alternating half-integers
  const g = divide(f, M);
  const [ar, ai] =
    half && alternating
      ? [add(multiply(e, u), f), multiply(e, v)]
      : [multiply(add(e, g), p), multiply(subtract(e, g), q)];
  const im = divide(
    multiply(pi, add(multiply(ar, ci), multiply(ai, cr))),
    multiply(double(v), size)
  );
  return half ? im : negate(add(divide(f, double(c)), im));
}

// the factors of the denominator with x in them, (x^2+1)^2 as it is
export const denominatorFactors = (F: U, x: U): U[] => {
  const D = noexpand(denominator, F);
  return (ismultiply(D) ? D.tail() : [D]).filter((p) => Find(p, x));
};

// one partial fraction in t = j^2
function fraction(F: U, t: U, grid: Grid): U | null {
  const factors = denominatorFactors(F, t);
  if (factors.length !== 1) {
    return null;
  }
  const [base, n] = ispower(factors[0])
    ? [factors[0].tail()[0], nativeInt(factors[0].tail()[1])]
    : [factors[0], 1];
  const k = coeff(yyexpand(base), t);
  const front = simplify(multiply(F, power(base, integer(n))));
  if (k.length === 2 && n >= 1 && !Find(front, t)) {
    const c = divide(front, power(k[1], integer(n)));
    const t0 = simplify(negate(divide(k[0], k[1])));
    if (isZeroAtomOrTensor(t0)) {
      const value = powerSum(integer(2 * n - (grid.half && grid.alternating ? 1 : 0)), grid);
      return value && multiply(c, value);
    }
    return multiply(c, higherPole(t0, n, grid));
  }
  if (k.length !== 3 || n !== 1) {
    return null; // shortcut: no repeated pair of complex zeros in j^2
  }
  const num = coeff(yyexpand(front), t);
  const [c, b] = [divide(k[0], k[2]), divide(k[1], k[2])];
  const [f, e] = [num[0], num[1] ?? Constants.zero].map((q) => divide(q, k[2]));
  const square = simplify(subtract(multiply(b, b), multiply(integer(4), c)));
  if (isNegative(square) === true) {
    return conjugatePoles(e, f, b, c, grid);
  }
  if (isPositive(square) !== true) {
    return null;
  }
  const root = power(square, rational(1, 2));
  const [t1, t2] = [root, negate(root)].map((r) => divide(subtract(r, b), integer(2)));
  const residue = (p: U, q: U) => divide(add(multiply(e, p), f), subtract(p, q));
  return add(
    multiply(residue(t1, t2), higherPole(t1, 1, grid)),
    multiply(residue(t2, t1), higherPole(t2, 1, grid))
  );
}

// 1/(j^2-t)^n through (d/dt)^(n-1)/(n-1)!, d/dt = +-1/(2w)*d/dw
function higherPole(t0: U, n: number, grid: Grid): U {
  const { y, negative } = squareRoot(t0);
  if (n === 1) {
    return simplePole(y, negative, grid);
  }
  const w = usr_symbol('$w');
  let g = simplePole(w, negative, grid);
  for (let k = 1; k < n; k++) {
    g = divide(derivative(g, w), multiply(integer((negative ? -2 : 2) * k), w));
  }
  return Eval(subst(g, w, y));
}

// sum_{x>=a} R(x), or (-1)^x*R(x), null when R is not symmetric
export function symmetricSum(R: U, x: U, a: U, alternating: boolean): U | null {
  const from = nativeInt(a);
  const D = yyexpand(denominator(rationalize(R)));
  const d = Find(D, x) && ispolyexpandedform(D, x) ? coeff(D, x) : [];
  const n = d.length - 1;
  if (isNaN(from) || n < 1) {
    return null;
  }
  const center = simplify(divide(d[n - 1], multiply(integer(-n), d[n])));
  const twice = nativeInt(multiply(integer(2), center));
  if (isNaN(twice)) {
    return null;
  }
  const grid: Grid = { half: twice % 2 !== 0, alternating };

  // R as a function of t = j^2, divided by j on the alternating half-integers
  const j = usr_symbol('$j');
  const t = usr_symbol('$t');
  const shifted = rationalize(Eval(subst(R, x, add(j, center))));
  const [num, den] = [numerator(shifted), denominator(shifted)].map((p) => coeff(yyexpand(p), j));
  if (grid.half && alternating) {
    den.unshift(Constants.zero);
  }
  const only = (c: U[], parity: number) =>
    c.every((v, i) => i % 2 === parity || isZeroAtomOrTensor(simplify(v)));
  const parity = [0, 1].find((r) => only(num, r) && only(den, r));
  if (parity === undefined) {
    return null;
  }
  const inSquare = (c: U[]): U =>
    c
      .filter((_, i) => i % 2 === parity)
      .reduce((s: U, v, i) => add(s, multiply(v, power(t, integer(i)))), Constants.zero);
  const P = apart(divide(inSquare(num), inSquare(den)), t);
  let sum: U = Constants.zero;
  for (const F of isadd(P) ? P.tail() : [P]) {
    const value = fraction(F, t, grid);
    if (!value) {
      return null;
    }
    sum = add(sum, value);
  }

  // (-1)^x = (-1)^shift*(-1)^j, or (-1)^(j-1/2)
  const shift = Math.floor((twice + 1) / 2);
  if (alternating && shift % 2 !== 0) {
    sum = negate(sum);
  }
  return fromFirst(sum, Math.floor(twice / 2) + 1, from, (k) => {
    const value = Eval(subst(R, x, integer(k)));
    return alternating && k % 2 !== 0 ? negate(value) : value;
  });
}

// the sum over x >= from, when it is known over x >= first
export function fromFirst(
  sum: U,
  first: number,
  from: number,
  term: (k: number) => U
): U | null {
  if (Math.abs(first - from) > MAX_HEAD) {
    return null;
  }
  for (let k = first; k < from; k++) {
    sum = subtract(sum, term(k));
  }
  for (let k = from; k < first; k++) {
    sum = add(sum, term(k));
  }
  return sum;
}

// sum_{x>=a} c/(q*x+p)^s, or with the sign (-1)^x, for 2*p/q an integer and
// a number s
export function shiftedPower(u: U, x: U, a: U, alternating: boolean): U | null {
  const f = denominatorFactors(u, x);
  const from = nativeInt(a);
  if (f.length !== 1 || isNaN(from) || Find(numerator(u), x)) {
    return null;
  }
  const [base, s] = ispower(f[0]) ? f[0].tail() : [f[0], Constants.one];
  const k = ispolyexpandedform(base, x) ? coeff(base, x) : [];
  const twice = k.length === 2 ? nativeInt(divide(multiply(integer(2), k[0]), k[1])) : NaN;
  if (isNaN(twice) || !isrational(s) || isPositive(s) !== true || (!isposint(s) && isPositive(k[1]) !== true)) {
    return null;
  }
  const half = twice % 2 !== 0;
  const m = Math.floor(twice / 2); // j = x+m, or x+m+1/2
  const value = powerSum(s, { half, alternating });
  if (!value) {
    return null;
  }
  const c = (ismultiply(u) ? u.tail() : [u])
    .filter((p) => !Find(p, x))
    .reduce(multiply, power(k[1], negate(s)));
  const sum = noexpand(multiply, alternating && m % 2 !== 0 ? negate(c) : c, value);
  return fromFirst(sum, half ? -m : 1 - m, from, (i) => {
    const term = Eval(subst(u, x, integer(i)));
    return alternating && i % 2 !== 0 ? negate(term) : term;
  });
}
