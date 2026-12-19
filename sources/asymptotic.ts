import {
  BESSELI,
  BESSELK,
  Constants,
  INF,
  LOG,
  PI,
  U,
  caddr,
  cadr,
  car,
  isadd,
  iscons,
  isdouble,
  isfactorial,
  isNumericAtom,
  ismultiply,
  ispower
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { check_esc_flag, stop } from '../runtime/run';
import { symbol, usr_symbol } from '../runtime/symbol';
import { abs } from './abs';
import { add, subtract } from './add';
import { constantSign, hasSymbol, isNegative, isPositive } from './assume';
import { integer, nativeInt, rational } from './bignum';
import { zzfloat } from './float';
import { isinteger, isZeroAtomOrTensor } from './is';
import { factorial } from './factorial';
import { makeList } from './list';
import { logarithm } from './log';
import { exponential, yyexpand } from './misc';
import { divide, multiply, negate } from './multiply';
import { power } from './power';
import { simplify } from './simplify';

// Limits for X -> inf through expansions in terms c*X^i*log(X)^j. A function
// that grows faster (X!, X^X, a^X, exp(X)) is expanded through its logarithm,
// X! with Stirling's formula.

// order of X^i*log(X)^j, compared by i first
type Order = [number, number];
interface Term {
  c: U;
  o: Order;
}
// sorted terms, the largest first, plus an error of the order err
interface Series {
  terms: Term[];
  err?: Order;
}

const EPS = 1e-9;
const compare = (p: Order, q: Order): number =>
  Math.abs(p[0] - q[0]) > EPS ? p[0] - q[0] : Math.abs(p[1] - q[1]) > EPS ? p[1] - q[1] : 0;
const plus = (p: Order, q: Order): Order => [p[0] + q[0], p[1] + q[1]];
const larger = (p?: Order, q?: Order) => (!p ? q : !q ? p : compare(p, q) > 0 ? p : q);

const MAX_TERMS = 40;
const ORDERS = 6; // terms of log(1+u), 1/(1+u), (1+u)^r

const isZero = (c: U): boolean => {
  if (isZeroAtomOrTensor(c)) {
    return true;
  }
  return !hasSymbol(c) && !(Math.abs(toNumber(c)) > 1e-6) && constantSign(c) === 0;
};

function collect(terms: Term[], err?: Order): Series {
  const groups: Term[] = [];
  for (const t of terms) {
    const g = groups.find((h) => compare(h.o, t.o) === 0);
    if (g) {
      g.c = add(g.c, t.c);
    } else {
      groups.push({ ...t });
    }
  }
  let result = groups
    .filter((t) => !err || compare(t.o, err) > 0)
    .map((t) => ({ c: simplify(t.c), o: t.o }))
    .filter((t) => !isZeroAtomOrTensor(t.c))
    .sort((p, q) => compare(q.o, p.o));
  // only the largest term has to be certified
  while (result.length > 0 && isZero(result[0].c)) {
    result.shift();
  }
  if (result.length > MAX_TERMS) {
    err = larger(err, result[MAX_TERMS].o);
    result = result.slice(0, MAX_TERMS);
  }
  return { terms: result, err };
}

const constant = (c: U): Series => collect([{ c, o: [0, 0] }]);
const sum = (p: Series, q: Series): Series =>
  collect([...p.terms, ...q.terms], larger(p.err, q.err));
const scale = (p: Series, c: U): Series => ({
  terms: p.terms.map((t) => ({ c: multiply(t.c, c), o: t.o })),
  err: p.err
});

function product(p: Series, q: Series): Series {
  check_esc_flag();
  const top = (s: Series) => (s.terms.length ? s.terms[0].o : s.err);
  const error = (s: Series, t: Series) => s.err && top(t) && plus(s.err, top(t));
  const terms: Term[] = [];
  p.terms.forEach((s) =>
    q.terms.forEach((t) => terms.push({ c: multiply(s.c, t.c), o: plus(s.o, t.o) }))
  );
  return collect(terms, larger(error(p, q), error(q, p)));
}

// p = T*(1+u) with the largest term T
function split(p: Series): { T: Term; u: Series } | undefined {
  if (p.terms.length === 0) {
    return undefined;
  }
  const T = p.terms[0];
  const inverse = { terms: [{ c: divide(Constants.one, T.c), o: [-T.o[0], -T.o[1]] as Order }] };
  return { T, u: product({ terms: p.terms.slice(1), err: p.err }, inverse) };
}

// sum of a(n)*u^n for n < ORDERS
function powerSeries(u: Series, a: (n: number) => U): Series {
  let result = constant(a(0));
  if (u.terms.length === 0 && !u.err) {
    return result;
  }
  let un = constant(Constants.one);
  for (let n = 1; n < ORDERS; n++) {
    un = product(un, u);
    result = sum(result, scale(un, a(n)));
  }
  const rest = product(un, u);
  return sum(result, { terms: [], err: larger(rest.terms[0]?.o, rest.err) });
}

function powerOf(p: Series, r: U): Series | undefined {
  const s = split(p);
  const e = toNumber(r);
  if (!s || isNaN(e) || (!isinteger(r) && isPositive(s.T.c) !== true)) {
    return undefined;
  }
  const T = { c: power(s.T.c, r), o: [s.T.o[0] * e, s.T.o[1] * e] as Order };
  const binomials: U[] = [Constants.one];
  for (let n = 1; n < ORDERS; n++) {
    binomials.push(divide(multiply(binomials[n - 1], add(r, integer(1 - n))), integer(n)));
  }
  return product({ terms: [T] }, powerSeries(s.u, (n) => binomials[n]));
}

// log(abs(p))
function logOfSeries(p: Series): Series | undefined {
  const s = split(p);
  if (!s || Math.abs(s.T.o[1]) > EPS) {
    return undefined; // log(log(X)) is no term
  }
  return sum(
    collect([
      { c: logarithm(abs(s.T.c)), o: [0, 0] },
      { c: toRational(s.T.o[0]), o: [0, 1] }
    ]),
    powerSeries(s.u, (n) => (n ? rational(n % 2 ? 1 : -1, n) : Constants.zero))
  );
}

// an order is a sum of fractions with small denominators
function toRational(x: number): U {
  for (let q = 1; q <= 60; q++) {
    if (Math.abs(x * q - Math.round(x * q)) < EPS * q) {
      return divide(integer(Math.round(x * q)), integer(q));
    }
  }
  return stop('limit: exponent');
}

const toNumber = (p: U): number => {
  const v = zzfloat(p);
  return isdouble(v) ? v.d : NaN;
};

const isFn = (p: U, name: string) => iscons(p) && car(p) === usr_symbol(name);

// p itself as a series
function valueOf(p: U, X: U): Series | undefined {
  if (!Find(p, X)) {
    return constant(p);
  }
  if (p === X) {
    return { terms: [{ c: Constants.one, o: [1, 0] }] };
  }
  if (isadd(p) || ismultiply(p)) {
    const parts = p.tail().map((q) => valueOf(q, X));
    return parts.every((s) => s)
      ? parts.reduce(isadd(p) ? sum : product)
      : ismultiply(p)
      ? expOfLog(p, X)
      : undefined;
  }
  if (ispower(p)) {
    const s = Find(caddr(p), X) ? undefined : valueOf(cadr(p), X);
    return (s && powerOf(s, caddr(p))) || expOfLog(p, X);
  }
  if (car(p) === symbol(LOG)) {
    const g = logOf(cadr(p), X);
    return g && g.sign === 1 ? g.log : undefined;
  }
  if (isFn(p, 'harmonic')) {
    // digamma(g+1) plus Euler's constant -digamma(1)
    const digamma = (q: U) => makeList(usr_symbol('digamma'), q);
    return valueOf(subtract(digamma(add(cadr(p), Constants.one)), digamma(Constants.one)), X);
  }
  if (isFn(p, 'digamma')) {
    // log(g) - 1/(2g) - 1/(12g^2) + O(1/g^4)
    const g = valueOf(cadr(p), X);
    const L = g && growsToInfinity(g) && logOfSeries(g);
    const inverse = g && powerOf(g, Constants.negOne);
    if (!L || !inverse) {
      return undefined;
    }
    const square = product(inverse, inverse);
    const rest = product(square, square);
    return [
      scale(inverse, rational(-1, 2)),
      scale(square, rational(-1, 12)),
      { terms: [], err: rest.terms[0].o }
    ].reduce(sum, L);
  }
  if (isFn(p, 'polygamma')) {
    // +-((n-1)!/g^n + n!/(2*g^(n+1)) + (n+1)!/(12*g^(n+2)) + O(1/g^(n+4)))
    const n = nativeInt(cadr(p));
    const g = n > 0 && n <= 20 ? valueOf(caddr(p), X) : undefined;
    if (!g || !growsToInfinity(g)) {
      return undefined;
    }
    const powers = [n, n + 1, n + 2, n + 4].map((k) => powerOf(g, integer(-k)));
    if (powers.some((s) => !s)) {
      return undefined;
    }
    const [a, b, c, rest] = powers as Series[];
    const front = multiply(integer((-1) ** (n + 1)), factorial(integer(n - 1)));
    return [
      scale(b, multiply(front, rational(n, 2))),
      scale(c, multiply(front, rational(n * (n + 1), 12))),
      { terms: [], err: rest.terms[0].o }
    ].reduce(sum, scale(a, front));
  }
  return undefined;
}

// (X+1)!/X!, Gamma(X+1/2)/Gamma(X): what grows faster than X^n cancels in
// the logarithm c + r*log(X) + u with u -> 0, the value is exp(c)*X^r*exp(u)
function expOfLog(p: U, X: U): Series | undefined {
  const g = logOf(p, X);
  if (!g || !g.sign) {
    return undefined;
  }
  const front: Term = { c: integer(g.sign), o: [0, 0] };
  const small: Term[] = [];
  for (const t of g.log.terms) {
    const order = compare(t.o, [0, 0]);
    if (order < 0) {
      small.push(t);
    } else if (order === 0) {
      front.c = multiply(front.c, expOfSum(t.c));
    } else if (compare(t.o, [0, 1]) === 0 && isNumericAtom(t.c)) {
      front.o = [toNumber(t.c), 0];
    } else {
      return undefined;
    }
  }
  if (g.log.err && compare(g.log.err, [0, 0]) >= 0) {
    return undefined;
  }
  let factorial = Constants.one as U;
  const exp = powerSeries({ terms: small, err: g.log.err }, (n) => {
    factorial = n ? multiply(factorial, integer(n)) : factorial;
    return divide(Constants.one, factorial);
  });
  return product({ terms: [front] }, exp);
}

// exp(log(2)/2 + log(pi)/2) as 2^(1/2)*pi^(1/2)
function expOfSum(c: U): U {
  const p = yyexpand(c);
  return (isadd(p) ? p.tail() : [p]).map(exponential).reduce(multiply);
}

const growsToInfinity = (g: Series) =>
  g.terms.length > 0 && compare(g.terms[0].o, [0, 0]) > 0 && isPositive(g.terms[0].c) === true;

// log(abs(p)) and the sign of p: 1, -1, 0 when it is not known, and the base
// of a power that keeps changing its sign
interface Log {
  log: Series;
  sign: 1 | -1 | 0;
  alternating?: U;
  main?: U; // the term that decides about a sum
}

function logOf(p: U, X: U): Log | undefined {
  if (!Find(p, X)) {
    const sign = isPositive(p) === true ? 1 : isNegative(p) === true ? -1 : 0;
    return isZeroAtomOrTensor(p) ? undefined : { log: constant(logarithm(abs(p))), sign };
  }
  if (ismultiply(p)) {
    let result: Log = { log: { terms: [] }, sign: 1 };
    for (const q of p.tail()) {
      const s = logOf(q, X);
      if (!s) {
        return undefined;
      }
      result = {
        log: sum(result.log, s.log),
        sign: (result.sign * s.sign) as Log['sign'],
        alternating: result.alternating || s.alternating
      };
    }
    return result;
  }
  if (isfactorial(p) || isFn(p, 'gamma') || isFn(p, 'Gamma')) {
    return stirling(p, X);
  }
  if ((isFn(p, BESSELI) || isFn(p, BESSELK)) && !Find(cadr(p), X)) {
    return bessel(p, X);
  }
  if (ispower(p)) {
    const [b, e] = [cadr(p), caddr(p)];
    const g = logOf(b, X);
    const exponent = valueOf(e, X);
    if (!g || !exponent) {
      return undefined;
    }
    const log = product(exponent, g.log);
    if (g.sign === 1) {
      return { log, sign: 1 };
    }
    const n = isinteger(e) ? toNumber(e) : NaN;
    return isNaN(n)
      ? { log, sign: 0, alternating: g.sign < 0 && Find(e, X) ? p : g.alternating }
      : { log, sign: n % 2 === 0 ? 1 : g.sign, alternating: n % 2 === 0 ? undefined : g.alternating };
  }
  const value = valueOf(p, X);
  if (value) {
    const log = logOfSeries(value);
    const c = value.terms[0]?.c;
    return log && { log, sign: isPositive(c) === true ? 1 : isNegative(c) === true ? -1 : 0 };
  }
  // the term that outgrows all others exponentially
  if (isadd(p)) {
    const terms = p.tail();
    const logs = terms.map((q) => logOf(q, X));
    const i = logs.every((g) => g)
      ? logs.findIndex((g) =>
          logs.every((h) => {
            const d = h === g ? undefined : sum(g.log, scale(h.log, Constants.negOne));
            return !d || (growsToInfinity(d) && d.terms[0].o[0] > EPS);
          })
        )
      : -1;
    return i < 0 ? undefined : { ...logs[i], main: terms[i] };
  }
  return undefined;
}

// log(g!) = (g+1/2)*log(g) - g + log(2*pi)/2 + 1/(12g) - 1/(360g^3) + O(1/g^5),
// log(Gamma(g)) is less by log(g)
function stirling(p: U, X: U): Log | undefined {
  const g = valueOf(cadr(p), X);
  if (!g || !growsToInfinity(g)) {
    return undefined;
  }
  const L = logOfSeries(g);
  const inverse = powerOf(g, Constants.negOne);
  if (!L || !inverse) {
    return undefined;
  }
  const cube = product(inverse, product(inverse, inverse));
  const rest = product(cube, product(inverse, inverse));
  const front = sum(g, constant(rational(isfactorial(p) ? 1 : -1, 2)));
  const log = [
    scale(g, Constants.negOne),
    constant(divide(logarithm(multiply(integer(2), symbol(PI))), integer(2))),
    scale(inverse, rational(1, 12)),
    scale(cube, rational(-1, 360)),
    { terms: [], err: rest.terms[0].o }
  ].reduce(sum, product(front, L));
  return { log, sign: 1 };
}

// I_n(g) = exp(g)/sqrt(2*pi*g)*(1 - a1 + a2 - a3 + O(1/g^4)),
// a_k = a_(k-1)*(4n^2-(2k-1)^2)/(8k*g), and
// K_n(g) = sqrt(pi/(2*g))*exp(-g)*(1 + a1 + a2 + a3 + O(1/g^4))
function bessel(p: U, X: U): Log | undefined {
  const g = valueOf(caddr(p), X);
  const L = g && growsToInfinity(g) && logOfSeries(g);
  const inverse = g && powerOf(g, Constants.negOne);
  if (!L || !inverse) {
    return undefined;
  }
  const isK = isFn(p, BESSELK);
  const mu = multiply(integer(4), power(cadr(p), integer(2)));
  let a = constant(Constants.one);
  let S = a;
  for (let k = 1; k <= 3; k++) {
    const c = divide(subtract(integer((2 * k - 1) ** 2), mu), integer(8 * k));
    a = scale(product(a, inverse), isK ? negate(c) : c);
    S = sum(S, a);
  }
  const square = product(inverse, inverse);
  const correction = logOfSeries(sum(S, { terms: [], err: product(square, square).terms[0].o }));
  const pi = logarithm(symbol(PI));
  const front = divide(add(logarithm(integer(2)), isK ? negate(pi) : pi), integer(-2));
  return correction && {
    log: [scale(L, rational(-1, 2)), constant(front), correction].reduce(sum, isK ? scale(g, Constants.negOne) : g),
    sign: 1
  };
}

// the limit of a series: a value, +-inf, or undefined
function limitOf(s: Series): U | undefined {
  const zero: Order = [0, 0];
  const T = s.terms[0];
  if (!T || compare(T.o, zero) < 0) {
    return !s.err || compare(s.err, zero) < 0 ? Constants.zero : undefined;
  }
  if (compare(T.o, zero) === 0) {
    return !s.err || compare(s.err, zero) < 0 ? T.c : undefined;
  }
  const sign = isPositive(T.c) === true ? 1 : isNegative(T.c) === true ? -1 : 0;
  if (!sign) {
    stop(`limit: the result depends on the sign of ${T.c}, use assume`);
  }
  return multiply(integer(sign), symbol(INF));
}

// lim F for X -> inf, undefined when F has no such expansion
export function asymptoticLimit(F: U, X: U): U | undefined {
  // a constant factor of unknown sign, 1/k!
  const constants = ismultiply(F) ? F.tail().filter((p) => !Find(p, X)) : [];
  if (constants.length > 0) {
    const c = constants.reduce(multiply);
    const r = asymptoticLimit(divide(F, c), X);
    return r === undefined || isZeroAtomOrTensor(r)
      ? r
      : !Find(r, symbol(INF))
      ? multiply(c, r)
      : isPositive(c) === true
      ? r
      : isNegative(c) === true
      ? negate(r)
      : stop(`limit: the result depends on the sign of ${c}, use assume`);
  }
  const value = valueOf(F, X);
  if (value) {
    return limitOf(value);
  }
  const g = logOf(F, X);
  if (!g) {
    return undefined;
  }
  const L = limitOf(g.log);
  if (L === undefined) {
    return undefined;
  }
  if (g.main && L === symbol(INF)) {
    return asymptoticLimit(g.main, X); // says whose sign is not known
  }
  if (equalsMinusInf(L)) {
    return Constants.zero; // whatever the sign
  }
  if (g.alternating) {
    stop(`limit: the limit does not exist: ${g.alternating} keeps changing its sign`);
  }
  return g.sign ? multiply(integer(g.sign), L === symbol(INF) ? L : expOfSum(L)) : undefined;
}

const equalsMinusInf = (p: U) => ismultiply(p) && negate(p) === symbol(INF);

// X inside a factorial, gamma, digamma, besseli or besselk, where the general methods of limit()
// cannot differentiate or substitute, or in an exponent: L'Hopital takes long
// on 27^X*exp(2*X)/X^X
export function growsFast(p: U, X: U): boolean {
  return (
    iscons(p) &&
    Find(p, X) &&
    (isfactorial(p) ||
      (ispower(p) && Find(caddr(p), X)) ||
      ['gamma', 'Gamma', 'digamma', 'harmonic', 'polygamma', BESSELI, BESSELK].some((name) => isFn(p, name)) ||
      p.tail().some((q) => growsFast(q, X)))
  );
}
