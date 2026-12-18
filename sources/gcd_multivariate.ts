import bigInt from 'big-integer';
import {
  caddr,
  cadr,
  Constants,
  isadd,
  iscons,
  ismultiply,
  ispower,
  isrational,
  noexpand,
  Num,
  PI,
  U,
} from '../runtime/defs';
import { check_esc_flag } from '../runtime/run';
import { collectUserSymbols, symbol } from '../runtime/symbol';
import { gcd_numbers, nativeInt } from './bignum';
import {
  divides,
  fromMPoly,
  MPoly,
  mpMulTerm,
  mpNormalize,
  mpPrimitive,
  mpSub,
  ORDERS,
  toMPoly,
} from './mpoly';
import { divide, multiply } from './multiply';
import { qdiv } from './qdiv';
import { qmul } from './qmul';

/* gcd of polynomials in several variables with rational coefficients =========

Comparing the factors found in one main variable misses every common factor
that the factorization does not split off, e.g. the 2*y^2+4*z of
(2*y^2+4*z)*(x+1) and (2*y^2+4*z)*(x^2*y-3). Here the polynomials are taken as
polynomials in the first variable whose coefficients are polynomials in the
other ones: gcd = gcd of the contents (recursively, one variable less) times
the gcd of the primitive parts, which the primitive remainder sequence gives
(Euclid with pseudo-division, every remainder divided by its content).

With lex order and the variables before k absent, the terms of a polynomial
are grouped by the exponent of variable k, largest first.

The remainders of coprime polynomials grow quickly, and coprime is what most
internal callers (rationalize, simplify) ask about. So both polynomials are
first evaluated at integers in all variables but one: when the leading
coefficients survive and the images are coprime, so are the primitive parts.
Whatever still gets too big gives up after WORK_LIMIT term products, and gcd()
falls back to comparing terms and factors.
*/
const ord = ORDERS.lex;
// The heuristic gcd below goes first; this budget is for the remainder
// sequence when it fails.
const WORK_LIMIT = 5e4;
const MAX_EXPANDED = 10;
const POINTS = [
  [3, 7, 11, 13, 17, 19, 23],
  [-5, 2, 29, -3, 31, 37, 41],
];
let work = 0;

function spend(n: number) {
  work -= n;
  if (work < 0) {
    throw new Error('gcd: too big');
  }
}

const degree = (p: MPoly, k: number) => (p.length ? p[0].e[k] : -1);

function mpMul(p: MPoly, q: MPoly): MPoly {
  spend(p.length * q.length);
  return mpNormalize(
    q.reduce((acc: MPoly, t) => acc.concat(mpMulTerm(p, t.c, t.e)), []),
    ord
  );
}

// f/g, g divides f
function mpDivExact(f: MPoly, g: MPoly): MPoly {
  const q: MPoly = [];
  let p = f;
  while (p.length) {
    check_esc_flag();
    spend(g.length);
    const t = p[0];
    if (!divides(g[0].e, t.e)) {
      throw new Error('gcd: inexact division');
    }
    const c = qdiv(t.c, g[0].c) as Num;
    const e = t.e.map((x, i) => x - g[0].e[i]);
    q.push({ e, c });
    p = mpSub(p, mpMulTerm(g, c, e), ord);
  }
  return q;
}

// The coefficients of p as a polynomial in variable k, highest power first.
function coefficients(p: MPoly, k: number): MPoly[] {
  const out: MPoly[] = [];
  let d = -1;
  for (const t of p) {
    if (t.e[k] !== d) {
      d = t.e[k];
      out.push([]);
    }
    out[out.length - 1].push({ e: t.e.map((x, i) => (i === k ? 0 : x)), c: t.c });
  }
  return out;
}

const isConstant = (p: MPoly) => p.length === 1 && p[0].e.every((x) => x === 0);

function content(p: MPoly, k: number): MPoly {
  const cs = coefficients(p, k);
  let g = cs[0];
  for (const c of cs.slice(1)) {
    if (isConstant(g)) {
      break;
    }
    g = mpGcd(g, c, k + 1);
  }
  return g;
}

const primitivePart = (p: MPoly, k: number): MPoly =>
  mpPrimitive(mpDivExact(p, content(p, k)));

// Pseudo-remainder of a by b in variable k, up to a rational factor
function pseudoRemainder(a: MPoly, b: MPoly, k: number): MPoly {
  const lb = coefficients(b, k)[0];
  while (degree(a, k) >= degree(b, k)) {
    check_esc_flag();
    const shift = a[0].e.map((_, i) => (i === k ? degree(a, k) - degree(b, k) : 0));
    const la = coefficients(a, k)[0];
    a = mpSub(mpMul(a, lb), mpMulTerm(mpMul(b, la), Constants.one, shift), ord);
    // any rational multiple will do, and the numbers stay small
    a = a.length ? mpPrimitive(a) : a;
  }
  return a;
}

// p as a polynomial in variable k alone, the variables after it set to the
// integers of point; undefined when that lowers the degree
function image(p: MPoly, k: number, point: number[]): MPoly | undefined {
  const at = (t: MPoly[0]): MPoly[0] => ({
    e: t.e.map((x, i) => (i === k ? x : 0)),
    c: t.e.reduce(
      (c, x, i) => (i > k ? (qmul(c, new Num(bigInt(point[i % point.length]).pow(x))) as Num) : c),
      t.c
    ),
  });
  const q = mpNormalize(p.map(at), ord);
  return degree(q, k) === degree(p, k) ? q : undefined;
}

function coprimeImages(a: MPoly, b: MPoly, k: number): boolean {
  if (![...a, ...b].some((t) => t.e.some((x, i) => i > k && x > 0))) {
    return false; // one variable: the remainder sequence is the test
  }
  return POINTS.some((point) => {
    const [ia, ib] = [image(a, k, point), image(b, k, point)];
    return ia && ib && degree(mpGcd(ia, ib, k), k) === 0;
  });
}

// gcd of f and g, polynomials in the variables k, k+1, ...; up to a rational
// factor, which the caller fixes
function mpGcd(f: MPoly, g: MPoly, k: number): MPoly {
  if (!f.length || !g.length) {
    return f.length ? f : g;
  }
  if (k === f[0].e.length || isConstant(f) || isConstant(g)) {
    return [{ e: f[0].e.map(() => 0), c: Constants.one }];
  }
  const c = mpGcd(content(f, k), content(g, k), k + 1);
  let a = primitivePart(f, k);
  let b = primitivePart(g, k);
  if (degree(a, k) < degree(b, k)) {
    [a, b] = [b, a];
  }
  if (coprimeImages(a, b, k)) {
    return c;
  }
  while (b.length && degree(b, k) > 0) {
    const r = pseudoRemainder(a, b, k);
    a = b;
    b = r.length ? primitivePart(r, k) : r;
  }
  // a remainder free of variable k that is not zero: coprime primitive parts
  return b.length ? c : mpMul(c, a);
}

// ---------------------------------------------------------- heuristic gcd

// Heuristic gcd (Char, Geddes, Gonnet; SymPy's default): the last variable is
// set to an integer xi, the gcd of the images (recursively, down to integers)
// is read back as a polynomial in that variable by its symmetric xi-adic
// digits, and with xi > 2 min(|f|,|g|) + 2 a primitive candidate dividing
// both is the gcd. Six values of xi, then undefined and the remainder
// sequence below. Fast for dense polynomials, whose remainders swell.
// f, g: integer coefficients, the variables from n on absent.
function heuGcd(f: MPoly, g: MPoly, n: number): MPoly | undefined {
  if (!f.length || !g.length) {
    return f.length ? f : g;
  }
  const zeros = f[0].e.map(() => 0);
  const c = igcd(intContent(f), intContent(g));
  if (n === 0) {
    return [{ e: zeros, c: new Num(c) }];
  }
  [f, g] = [f, g].map((p) => p.map((t) => ({ e: t.e, c: new Num(t.c.a.divide(c)) })));
  const norm = (p: MPoly) => p.reduce((m, t) => bigInt.max(m, t.c.a.abs()), bigInt.zero);
  const [fn, gn] = [norm(f), norm(g)];
  const B = bigInt.min(fn, gn).multiply(2).add(29);
  let xi = bigInt.max(
    bigInt.min(B, isqrt(B).multiply(99)),
    bigInt.min(fn.divide(f[0].c.a.abs()), gn.divide(g[0].c.a.abs())).multiply(2).add(2)
  );
  const k = n - 1;
  for (let attempt = 0; attempt < 6; attempt++) {
    check_esc_flag();
    const [ff, gg] = [evalAt(f, k, xi), evalAt(g, k, xi)];
    const h = ff.length && gg.length ? heuGcd(ff, gg, k) : undefined;
    if (h) {
      const H = intPrimitive(interpolate(h, k, xi));
      if (H.every((t) => t.e.every((x) => x === 0))) {
        return [{ e: zeros, c: new Num(c) }];
      }
      if (divides0(H, f) && divides0(H, g)) {
        return H.map((t) => ({ e: t.e, c: new Num(t.c.a.multiply(c)) }));
      }
    }
    xi = xi.multiply(isqrt(isqrt(xi))).multiply(73794).divide(27011);
  }
  return undefined;
}

function igcd(a: bigInt.BigInteger, b: bigInt.BigInteger): bigInt.BigInteger {
  a = a.abs();
  b = b.abs();
  while (!b.isZero()) {
    [a, b] = [b, a.mod(b)];
  }
  return a;
}

const intContent = (p: MPoly) => p.reduce((g, t) => (g.isUnit() ? g : igcd(g, t.c.a)), bigInt.zero);

function intPrimitive(p: MPoly): MPoly {
  const c = intContent(p);
  const s = p[0].c.a.isNegative() ? c.negate() : c;
  return p.map((t) => ({ e: t.e, c: new Num(t.c.a.divide(s)) }));
}

function isqrt(n: bigInt.BigInteger): bigInt.BigInteger {
  if (n.lesser(2)) {
    return n;
  }
  let x = n;
  let y = x.add(1).divide(2);
  while (y.lesser(x)) {
    x = y;
    y = x.add(n.divide(x)).divide(2);
  }
  return x;
}

// integer polynomials sorted in lex, equal monomials summed
function intNormalize(p: MPoly): MPoly {
  const out: MPoly = [];
  for (const t of [...p].sort((s, t) => ord(t.e, s.e))) {
    const last = out[out.length - 1];
    if (last && ord(last.e, t.e) === 0) {
      out[out.length - 1] = { e: last.e, c: new Num(last.c.a.add(t.c.a)) };
    } else {
      out.push(t);
    }
  }
  return out.filter((t) => !t.c.a.isZero());
}

// p with variable k set to xi
const evalAt = (p: MPoly, k: number, xi: bigInt.BigInteger): MPoly =>
  intNormalize(
    p.map((t) => ({ e: t.e.map((x, i) => (i === k ? 0 : x)), c: new Num(t.c.a.multiply(xi.pow(t.e[k]))) }))
  );

// the polynomial in variable k whose value at xi is h, by the symmetric
// remainders of the coefficients of h
function interpolate(h: MPoly, k: number, xi: bigInt.BigInteger): MPoly {
  const out: MPoly = [];
  const half = xi.divide(2);
  for (let i = 0; h.length; i++) {
    check_esc_flag();
    const next: MPoly = [];
    for (const t of h) {
      let r = t.c.a.mod(xi);
      if (r.isNegative()) {
        r = r.add(xi);
      }
      if (r.greater(half)) {
        r = r.subtract(xi);
      }
      if (!r.isZero()) {
        out.push({ e: t.e.map((x, j) => (j === k ? i : x)), c: new Num(r) });
      }
      const q = t.c.a.subtract(r).divide(xi);
      if (!q.isZero()) {
        next.push({ e: t.e, c: new Num(q) });
      }
    }
    h = next;
  }
  return intNormalize(out);
}

// d divides p (exact division over Q, d primitive so over Z as well)
function divides0(d: MPoly, p: MPoly): boolean {
  if (d[0].e.some((x, i) => x > Math.max(...p.map((t) => t.e[i])))) {
    return false;
  }
  try {
    mpDivExact(p, d);
    return true;
  } catch (error) {
    check_esc_flag();
    return false;
  }
}

// Symbols in the order x, y, z, t, s, then by name, so that the result does
// not depend on the order of the arguments and gcd(a^2-x^2,x-a) is x-a.
function sortKey(v: U): string {
  const i = ['x', 'y', 'z', 't', 's'].indexOf(v.toString());
  return i < 0 ? '1' + v : '0' + i;
}

// The gcd of two polynomials with rational coefficients in two or more
// symbols, at least one of them a sum and the other one a sum or a monomial:
// primitive with a positive leading coefficient, times the gcd of the numeric
// contents. undefined for anything else (functions, symbolic or fractional
// exponents, floats, factored arguments, which keep their factors).
export function gcdMultivariate(p1: U, p2: U): U | undefined {
  // no sum inside a product or power: toMPoly would expand it
  const monomial = (p: U) =>
    (ismultiply(p) ? p.tail() : [p]).every(
      (f) => !iscons(f) || (ispower(f) && !iscons(cadr(f)))
    );
  if (
    (!isadd(p1) && !isadd(p2)) ||
    ![p1, p2].every((p) => isadd(p) || monomial(p))
  ) {
    return;
  }
  const vars: U[] = [];
  collectUserSymbols(p1, vars);
  collectUserSymbols(p2, vars);
  if (vars.length < 2) {
    return;
  }
  vars.sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
  let P: MPoly[];
  let G: MPoly;
  try {
    P = [p1, p2].map((p) => toMPoly(p, vars, ord));
    G = primitiveGcd(P[0], P[1], vars.length);
  } catch (error) {
    // not polynomials, or too big; a time limit that has passed stops again
    check_esc_flag();
    return;
  }
  const numeric = P.map((p) => p.map((t) => t.c).reduce(gcd_numbers));
  return multiply(gcd_numbers(numeric[0], numeric[1]), fromMPoly(G, vars));
}

// primitive with a positive leading coefficient; throws when it gets too big
function primitiveGcd(p: MPoly, q: MPoly, n: number): MPoly {
  const [F0, F1] = [p, q].map(mpPrimitive);
  work = Infinity; // the trial divisions of heuGcd
  const H = heuGcd(F0, F1, n);
  work = WORK_LIMIT;
  const G = mpPrimitive(H ?? mpGcd(F0, F1, 0));
  return G[0].c.a.isNegative() ? mpMulTerm(G, Constants.negOne, G[0].e.map(() => 0)) : G;
}

// num/denom without its common factor, for polynomials in several symbols
// with rational coefficients (pi counts as a symbol); undefined when there is
// none. Factored arguments are expanded.
// shortcut: no power of a sum above MAX_EXPANDED is, cancel factor by factor
// if such quotients matter.
export function cancelMultivariate(num: U, denom: U): U | undefined {
  const hugePower = (p: U): boolean =>
    iscons(p) &&
    ((ispower(p) && isadd(cadr(p)) && !(nativeInt(caddr(p)) <= MAX_EXPANDED)) ||
      p.tail().some(hugePower));
  if (hugePower(num) || hugePower(denom)) {
    return;
  }
  const vars: U[] = [];
  collectUserSymbols(num, vars);
  collectUserSymbols(denom, vars);
  vars.sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
  vars.push(symbol(PI));
  try {
    const P = [num, denom].map((p) => toMPoly(p, vars, ord));
    const G = primitiveGcd(P[0], P[1], vars.length);
    if (G[0].e.every((x) => x === 0)) {
      return;
    }
    work = Infinity; // G divides both
    const [n, d] = P.map((p) => fromMPoly(mpDivExact(p, G), vars));
    // one fraction, not one per term of n
    return isrational(d) ? divide(n, d) : noexpand(divide, n, d);
  } catch (error) {
    check_esc_flag();
    return;
  }
}
