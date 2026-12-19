import { caddr, cadr, Constants, isadd, ismultiply, ispower, isrational, U } from '../runtime/defs';
import { Find } from '../runtime/find';
import { usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { isInteger, isNegative, isPositive, isReal, withSign } from './assume';
import { integer, rational } from './bignum';
import { besseli } from './besseli';
import { besselj } from './besselj';
import { bessely } from './bessely';
import { coeff } from './coeff';
import { denominator } from './denominator';
import { derivative } from './derivative';
import { stripAbs } from './dsolve';
import { Eval } from './eval';
import { integral, realLogs } from './integral';
import { ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { lcm } from './lcm';
import { exponential } from './misc';
import { divide, multiply, negate } from './multiply';
import { power } from './power';
import { rationalize } from './rationalize';
import { rootsList } from './roots';
import { matrix, nullBasis } from './rref';
import { simplify } from './simplify';
import { subst } from './subst';

// Solutions of a0 y + a1 y' + a2 y'' = 0 with coefficients that depend on x

// shortcut: no polynomial of a higher degree is looked for, raise it when a
// course needs the Legendre polynomial of degree 21
const HIGHEST_DEGREE = 20;

const isZero = (p: U) => isZeroAtomOrTensor(simplify(p));
const half = (p: U) => multiply(rational(1, 2), p);

// the coefficients of x^0, x^1, ..., none for 0, null when p is no polynomial
function coefficients(p: U, x: U): U[] | null {
  p = Eval(simplify(p)); // expanded
  if (!Find(p, x)) {
    return isZeroAtomOrTensor(p) ? [] : [p];
  }
  return ispolyexpandedform(p, x) ? coeff(p, x) : null;
}

const at = (cs: U[], i: number): U => cs[i] || Constants.zero;

// Solutions exp(k x) v(x) or exp(k x^2/2) v(x) with a polynomial v, one for
// each k and the second one that belongs to a single v; none, one or two.
// Exponent and degree come from the highest powers of x: k is a zero of their
// coefficient, the degree d of v one of the coefficient after v = x^d.
export function exponentialPolynomials(a: U[], x: U): U[] {
  for (let i = 0; i < 3; i++) {
    const D = denominator(rationalize(a[i]));
    a = a.map((p) => multiply(p, D));
  }
  if (a.some((p) => coefficients(p, x) === null)) {
    return [];
  }
  const [a0, a1, a2] = a;
  const r = usr_symbol('$k');
  const sols: U[] = [];
  let second: U | null = null;
  for (const slope of [Constants.one, x]) {
    const cs = a.map((p, j) => coefficients(multiply(p, power(slope, integer(j))), x));
    const top = Math.max(...cs.map((c) => c.length)) - 1;
    const L = polynomial(cs.map((c) => at(c, top)), r);
    for (const k of Find(L, r) ? rootsList(L, r) : []) {
      if (isReal(k) !== true || (slope === x && isZeroAtomOrTensor(k))) {
        continue;
      }
      const g1 = multiply(k, slope);
      const g2 = add(derivative(g1, x), multiply(g1, g1));
      // the equation of v in y = exp(g) v
      const b = [
        add(a0, add(multiply(a1, g1), multiply(a2, g2))),
        add(a1, multiply(integer(2), multiply(a2, g1))),
        a2,
      ];
      const v = polynomialSolution(b.map((p) => coefficients(p, x)), x);
      if (v) {
        const e = exponential(slope === x ? half(multiply(g1, x)) : multiply(g1, x));
        const w = secondSolution(b, v, x);
        sols.push(multiply(e, v));
        second = w && multiply(e, w);
      }
    }
  }
  return (second ? [...sols.slice(0, 1), sols[1] ?? second] : sols).slice(0, 2);
}

const upTo = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
const polynomial = (cs: U[], x: U): U =>
  cs.reduce((sum, c, j) => add(sum, multiply(c, power(x, integer(j)))), Constants.zero);

function polynomialSolution(b: U[][], x: U): U | null {
  // x^j becomes the sum of image(i, j) x^i, i <= j + rise
  const image = (i: number, j: number) =>
    [1, j, j * (j - 1)].reduce(
      (sum: U, c, k) => add(sum, multiply(integer(c), at(b[k], i - j + k))), Constants.zero
    );
  const rise = Math.max(...b.map((c, k) => c.length - 1 - k));
  for (const d of upTo(HIGHEST_DEGREE).filter((d) => isZero(image(d + rise, d)))) {
    const rows = upTo(d + rise).map((i) => upTo(d).map((j) => image(i, j)));
    const [v] = rows.length ? nullBasis(matrix(rows)) : [[Constants.one]];
    if (v) {
      const D = v.filter(isrational).map(denominator).reduce(lcm, Constants.one); // 3*x^2-1
      return polynomial(v.map((c) => multiply(D, c)), x);
    }
  }
  return null;
}

// (1-x^2)^(-1/2) instead of (x^2-1)^(-1/2), which is the same up to a constant
const positiveAt0 = (W: U, x: U): U =>
  (ismultiply(W) ? W.tail() : [W]).reduce((acc, q) => {
    const [base, n] = ispower(q) ? [cadr(q), caddr(q)] : [q, Constants.one];
    const isBelow = isadd(base) && isNegative(Eval(subst(base, x, Constants.zero)));
    return multiply(acc, isBelow ? power(negate(base), n) : q);
  }, Constants.one);

// The solution W T + c v integral(W) beside the polynomial v, with the
// Wronskian W = exp(-integral(a1/a2)) and a polynomial T:
// a2 T'' - a1 T' + (a0 - a2 (a1/a2)') T + 2 c a2 v' = 0.
// log((1+x)/(1-x)) and Ei(x) are in the integral, where the one of W/v^2 has
// every zero of v in a log of its own.
function secondSolution([a0, a1, a2]: U[], v: U, x: U): U | null {
  let W: U;
  try {
    W = positiveAt0(stripAbs(simplify(exponential(negate(integral(simplify(divide(a1, a2)), x))))), x);
  } catch (e) {
    return null; // no integral
  }
  const image = (T: U, c: U) => {
    const [T1, v1] = [derivative(T, x), derivative(v, x)];
    const inner = subtract(multiply(a0, a2), subtract(multiply(a2, derivative(a1, x)), multiply(a1, derivative(a2, x))));
    const sum = add(multiply(a2, derivative(T1, x)), subtract(multiply(integer(2), multiply(c, multiply(a2, v1))), multiply(a1, T1)));
    return coefficients(add(multiply(a2, sum), multiply(inner, T)), x);
  };
  const size = coeff(v, x).length + 2;
  const columns = [
    ...upTo(size).map((j) => image(power(x, integer(j)), Constants.zero)),
    image(Constants.zero, Constants.one),
  ];
  const rows = upTo(Math.max(...columns.map((c) => c.length))).map((i) => columns.map((c) => at(c, i)));
  for (const w of nullBasis(matrix(rows))) {
    const c = w.pop();
    let y = simplify(multiply(W, polynomial(w, x)));
    if (!isZeroAtomOrTensor(c)) {
      try {
        y = add(y, multiply(c, multiply(v, realLogs(integral(W, x), x))));
      } catch (e) {
        continue; // exp(x^2)
      }
    }
    if (!isZero(derivative(divide(y, v), x))) {
      return y;
    }
  }
  return null;
}

// A polynomial y with a0 y + a1 y' + a2 y'' = q, or null
export function polynomialParticular(a: U[], q: U, x: U): U | null {
  const image = (y: U, right: U) => {
    const d = derivative(y, x);
    const left = [y, d, derivative(d, x)].reduce((sum: U, dy, k) => add(sum, multiply(a[k], dy)), Constants.zero);
    return coefficients(subtract(left, right), x);
  };
  const right = image(Constants.zero, q);
  const columns = right && upTo(right.length + 1).map((j) => image(power(x, integer(j)), Constants.zero));
  if (!columns || columns.includes(null)) {
    return null;
  }
  columns.push(right);
  const rows = upTo(Math.max(...columns.map((c) => c.length))).map((i) => columns.map((c) => at(c, i)));
  const w = nullBasis(matrix(rows)).find((v) => !isZeroAtomOrTensor(v[v.length - 1]));
  return w ? polynomial(w.slice(0, -1), x) : null; // the last entry is 1
}

// y = s u with s = exp(-integral(a1/(2 a2))) leaves u'' + I u = 0
export function normalForm([a0, a1, a2]: U[], x: U): { s: U; I: U } | null {
  const P = simplify(divide(a1, a2));
  const square = multiply(rational(1, 4), power(P, integer(2)));
  const I = subtract(divide(a0, a2), add(square, half(derivative(P, x))));
  try {
    return { s: stripAbs(simplify(exponential(negate(half(integral(P, x)))))), I: simplify(I) };
  } catch (e) {
    return null; // no integral
  }
}

// u'' + (A x^(m-2) + B/x^2) u = 0: x^(1/2) times the Bessel functions of order
// n = (1-4B)^(1/2)/abs(m) at 2 A^(1/2)/abs(m) x^(m/2), the modified ones for
// A < 0. null for these when n may be an integer: there is no besselk. Real
// for x > 0; constant factors are left out.
export function besselBasis(I: U, x: U): U[] | null {
  const all = simplify(multiply(I, power(x, integer(2)))); // A x^m + B
  const slope = simplify(multiply(x, derivative(all, x)));
  if (isZeroAtomOrTensor(slope)) {
    return null;
  }
  const m = simplify(divide(multiply(x, derivative(slope, x)), slope));
  if (!isrational(m)) {
    return null;
  }
  const rest = divide(slope, m);
  const A = simplify(divide(rest, power(x, m)));
  const B = simplify(subtract(all, rest));
  const size = isNegative(m) ? negate(m) : m;
  const isModified = isNegative(A) === true;
  const D = power(simplify(subtract(Constants.one, multiply(integer(4), B))), rational(1, 2));
  if (!(isModified || isPositive(A)) || isReal(D) !== true) {
    return null;
  }
  const n = stripAbs(simplify(divide(D, size))); // n and -n are the same equation
  if (isModified && isInteger(n) !== false) {
    return null;
  }
  const root = power(isModified ? negate(A) : A, rational(1, 2));
  const z = multiply(divide(multiply(integer(2), root), size), power(x, half(m)));
  const f = isModified ? besseli : besselj;
  return withSign(x, 'positive', () =>
    [n, negate(n)].map((order, i) => {
      const u = i === 1 && isInteger(n) !== false ? bessely(z, n) : f(z, order);
      const y = simplify(multiply(power(x, rational(1, 2)), u));
      return ismultiply(y) ? y.tail().filter((q) => Find(q, x)).reduce(multiply) : y;
    })
  );
}
