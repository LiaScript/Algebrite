import {
  ARCTAN,
  BESSELI,
  BESSELJ,
  cadr,
  caddr,
  car,
  Constants,
  COS,
  DEFINT,
  DIRAC,
  E,
  ERFC,
  INF,
  INTEGRAL,
  INVLAPLACE,
  iscons,
  ismultiply,
  LIMIT,
  LOG,
  PI,
  POWER,
  SIN,
  SINH,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from '../runtime/symbol';
import { abs } from './abs';
import { add, subtract } from './add';
import { isNegative, isPositive, withSign } from './assume';
import { integer, nativeInt, rational } from './bignum';
import { coeff } from './coeff';
import { definite } from './defint';
import { derivative } from './derivative';
import { inverseOverCubic, irreducibleCubic } from './dsolve_ansatz';
import { Eval } from './eval';
import { factorial } from './factorial';
import { binomialParts } from './integral_algebraic';
import { together } from './integral_heuristic';
import { ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { invlaplace, linear, overQuadratic } from './laplace';
import { limit } from './limit';
import { makeList } from './list';
import { logarithm } from './log';
import { equal, exponential, yyexpand } from './misc';
import { divide, multiply, negate } from './multiply';
import { power } from './power';
import { quarticPower } from './quartic_power';
import { simplify } from './simplify';
import { subst } from './subst';

// invlaplace beyond partial fractions with linear and quadratic denominators.
// Every function returns null when it does not apply.

const factors = (p: U): U[] => (ismultiply(p) ? p.tail() : [p]);
const product = (ps: U[]): U => ps.reduce(multiply, Constants.one);
const sum = (ps: U[]): U => ps.reduce(add, Constants.zero);
const call = (name: string, ...xs: U[]): U => Eval(makeList(usr_symbol(name), ...xs));
const isFn = (p: U, name: string) => iscons(p) && car(p) === symbol(name);
const isexp = (p: U) => isFn(p, POWER) && cadr(p) === symbol(E);
const sqrt = (p: U) => power(p, rational(1, 2));
const openIn = (p: U) => [INVLAPLACE, DEFINT, INTEGRAL, LIMIT, INF].some((name) => Find(p, symbol(name)));

// ------------------------------------------- denominators of degree > 2

// N/D with an irreducible D of degree 3, D a divisor of s^n-q (s^4+1), or
// D = d4*s^4+d2*s^2+d0
export function higherDegree(N: U, D: U, s: U, t: U): U | null {
  const [constant, rest] = [false, true].map((b) => product(factors(N).filter((g) => !!Find(g, s) === b)));
  const f = overHigherDegree(rest, D, s, t);
  return f && multiply(constant, f);
}

function overHigherDegree(N: U, D: U, s: U, t: U): U | null {
  const n = Find(N, s) ? (ispolyexpandedform(N, s) ? coeff(N, s) : null) : [N];
  const d = ispolyexpandedform(D, s) ? coeff(D, s) : [];
  if (!n || n.length >= d.length) {
    return null;
  }
  const e = (c: U, omega: U | undefined, C: U, S: U) =>
    multiply(
      exponential(multiply(c, t)),
      omega
        ? add(multiply(C, call(COS, multiply(omega, t))), multiply(S, call(SIN, multiply(omega, t))))
        : C
    );
  const parts = binomialParts(divide(N, D), s);
  if (parts) {
    const two = integer(2);
    return sum(
      parts.map(({ C, S, c, e: omega }) =>
        omega ? e(c, omega, multiply(two, C), multiply(integer(-2), S)) : e(c, undefined, C, S)
      )
    );
  }
  if (d.length === 4) {
    return irreducibleCubic(D, s) && inverseOverCubic(n, D, s, Constants.zero, t);
  }
  return d.length === 5 && [d[1], d[3]].every(isZeroAtomOrTensor) ? biquadratic(n, d, t) : null;
}

// N/D^n for D = d4*s^4+d2*s^2+d0: 1/D^n and its first 4*n-2 derivatives are 0
// at t = 0, so that s stands for d/dt
export function overQuarticPower(N: U, D: U, n: number, s: U, t: U): U | null {
  const d = ispolyexpandedform(D, s) ? coeff(D, s) : [];
  const c = Find(N, s) ? (ispolyexpandedform(N, s) ? coeff(N, s) : null) : [N];
  if (d.length !== 5 || ![d[1], d[3]].every(isZeroAtomOrTensor) || !c || c.length > 4 * n) {
    return null;
  }
  const half = (u: U) => divide(u, integer(2));
  // 1/(s^2+r)
  const over = (r: U, value: U) => {
    const sign = isPositive(value) === true ? 1 : isPositive(negate(value)) === true ? -1 : 0;
    const w = sqrt(sign < 0 ? negate(r) : r);
    return sign ? divide(call(sign < 0 ? SINH : SIN, multiply(w, t)), w) : null;
  };
  // ((s+m)/(s^2+m*s+q)-(s-m)/(s^2-m*s+q))/(2*m*q)
  const joined = (q: U, m: U, v: U) => {
    const at = (b: U) =>
      multiply(
        exponential(negate(multiply(b, t))),
        add(call(COS, multiply(v, t)), multiply(divide(b, v), call(SIN, multiply(v, t))))
      );
    return divide(subtract(at(half(m)), at(negate(half(m)))), multiply(integer(2), multiply(m, q)));
  };
  let f = quarticPower(divide(d[2], d[4]), divide(d[0], d[4]), n, over, joined);
  if (!f) {
    return null;
  }
  let total: U = Constants.zero;
  for (const ck of c) {
    total = add(total, multiply(ck, f));
    f = derivative(f, t);
  }
  return divide(total, power(d[4], integer(n)));
}

// with p = d2/d4, q2 = d0/d4: for p^2 > 4*q2 over (s^2+r1)*(s^2+r2), else over
// (s^2+m*s+q)*(s^2-m*s+q) with q^2 = q2, m^2 = 2*q-p
function biquadratic(n: U[], d: U[], t: U): U | null {
  const [p0, p1, p2, p3] = [0, 1, 2, 3].map((k) => (n[k] ? divide(n[k], d[4]) : Constants.zero));
  const [p, q2] = [divide(d[2], d[4]), divide(d[0], d[4])];
  // (A*s+B)/(s^2+b*s+c)
  const over = (A: U, B: U, b: U, c: U) => overQuadratic(A, B, [c, b, Constants.one], 1, t);
  const disc = subtract(power(p, integer(2)), multiply(integer(4), q2));
  if (isPositive(disc) === true) {
    const w = simplify(sqrt(disc));
    const [r1, r2] = [subtract(p, w), add(p, w)].map((r) => divide(r, integer(2)));
    const at = (r: U, sign: number) => {
      const c = integer(sign);
      const part = (u: U, v: U) => multiply(c, divide(subtract(u, multiply(v, r)), w));
      return over(part(p1, p3), part(p0, p2), Constants.zero, r);
    };
    return add(at(r1, 1), at(r2, -1));
  }
  if (isPositive(q2) !== true) {
    return null;
  }
  const q = sqrt(q2);
  const m2 = subtract(multiply(integer(2), q), p);
  if (isPositive(m2) !== true) {
    return null;
  }
  const m = simplify(sqrt(m2));
  // A*s+B over the first, C*s+D over the second factor
  const [AC, BD] = [p3, divide(p0, q)]; // A+C, B+D
  const [CA, DB] = [divide(subtract(p2, BD), m), divide(subtract(p1, multiply(q, p3)), m)]; // C-A, D-B
  const half = (u: U) => divide(u, integer(2));
  return add(
    over(half(subtract(AC, CA)), half(subtract(BD, DB)), m, q),
    over(half(add(AC, CA)), half(add(BD, DB)), negate(m), q)
  );
}

// ------------------------------------------------- roots, logs, exp(-1/s)

let depth = 0;

export function byRules(F: U, s: U, t: U): U | null {
  // ponytail: every rule takes a factor away, more levels only cost time
  if (depth > 4) {
    return null;
  }
  depth++;
  try {
    const c = product(factors(F).filter((g) => !Find(g, s)));
    const dep = factors(F).filter((g) => Find(g, s));
    for (const rule of [table, byDerivative, timesS, overLinear]) {
      const f = rule(dep, s, t);
      if (f && !openIn(f)) {
        return multiply(c, f);
      }
    }
    return null;
  } catch (error) {
    return null; // a limit or an integral that is not found
  } finally {
    depth--;
  }
}

const others = (dep: U[], g: U) => product(dep.filter((h) => h !== g));

// k for s^k, k = 0 without s
function exponentOfS(p: U, s: U): U | null {
  return !Find(p, s) ? Constants.zero : p === s ? Constants.one : isFn(p, POWER) && cadr(p) === s && !Find(caddr(p), s) ? caddr(p) : null;
}

function table(dep: U[], s: U, t: U): U | null {
  const e = dep.find(isexp);
  if (e) {
    return overExp(caddr(e), others(dep, e), s, t);
  }
  const l = dep.find((g) => isFn(g, LOG));
  if (l) {
    return dep.length === 2 ? logOverPower(cadr(l), others(dep, l), s, t) : null;
  }
  // 1/(b2*((s-h)^2+a^2))^(n+1/2) ->
  // exp(h*t)*(t/a)^n*besselj(n,a*t)/(1*3*...*(2*n-1)*b2^(n+1/2)), -a^2: besseli
  // 1/(sqrt(s)*sqrt(s+1)) is 1/sqrt(s^2+s)
  const rising = (p: U) => {
    const lin = isFn(p, POWER) ? linear(cadr(p), s) : null;
    return !!lin && isPositive(lin[0]) === true;
  };
  const joined = dep.length === 2 && dep.every(rising) && equal(caddr(dep[0]), caddr(dep[1]));
  const g = joined ? power(yyexpand(multiply(cadr(dep[0]), cadr(dep[1]))), caddr(dep[0])) : dep[0];
  const n = isFn(g, POWER) ? nativeInt(subtract(rational(-1, 2), caddr(g))) : NaN;
  if ((dep.length !== 1 && !joined) || !(n >= 0 && n <= 20) || !ispolyexpandedform(cadr(g), s)) {
    return null;
  }
  const b = coeff(cadr(g), s);
  if (b.length !== 3 || isPositive(b[2]) !== true) {
    return null;
  }
  const h = divide(b[1], multiply(integer(-2), b[2]));
  const w2 = subtract(divide(b[0], b[2]), power(h, integer(2)));
  const isJ = isPositive(w2);
  if (!isJ && isNegative(w2) !== true) {
    return null;
  }
  const a = sqrt(isJ ? w2 : negate(w2));
  const odd = product(Array.from({ length: n }, (_, k) => integer(2 * k + 1)));
  const J = multiply(power(divide(t, a), integer(n)), call(isJ ? BESSELJ : BESSELI, integer(n), multiply(a, t)));
  return divide(multiply(exponential(multiply(h, t)), J), multiply(odd, power(b[2], negate(caddr(g)))));
}

function overExp(u: U, rest: U, s: U, t: U): U | null {
  // exp(-a/s)/s^(n+1) -> (t/a)^(n/2)*besselj(n,2*sqrt(a*t)), a < 0: besseli
  const k = exponentOfS(rest, s);
  const u1 = multiply(u, s);
  const isJ = isNegative(u1);
  const a = isJ ? negate(u1) : u1;
  const n = k && -nativeInt(k) - 1;
  if (!Find(a, s) && isPositive(a) === true && n >= 0) {
    const J = call(isJ ? BESSELJ : BESSELI, integer(n), multiply(integer(2), sqrt(multiply(a, t))));
    return multiply(power(divide(t, a), rational(n, 2)), J);
  }
  // exp(-b*sqrt(s)), also over sqrt(s) and s
  const b = negate(divide(u, sqrt(s)));
  if (k && !Find(b, s) && isPositive(b) === true) {
    const bell = divide(exponential(divide(power(b, integer(2)), multiply(integer(-4), t))), multiply(sqrt(symbol(PI)), sqrt(t)));
    return isZeroAtomOrTensor(k)
      ? divide(multiply(b, bell), multiply(integer(2), t))
      : equal(k, rational(-1, 2))
      ? bell
      : equal(k, integer(-1))
      ? call(ERFC, divide(b, multiply(integer(2), sqrt(t))))
      : null;
  }
  // exp(x^2+c)*erfc(x), x = l*s+m -> exp(c-t^2/(4*l^2)-m/l*t)/(l*sqrt(pi))
  const lin = isFn(rest, ERFC) ? linear(cadr(rest), s) : null;
  const c = lin && subtract(u, power(cadr(rest), integer(2)));
  if (lin && !Find(c, s) && isPositive(lin[0]) === true) {
    const [l, m] = lin;
    const x = divide(t, multiply(integer(2), l));
    return divide(
      exponential(subtract(subtract(c, power(x, integer(2))), multiply(divide(m, l), t))),
      multiply(l, sqrt(symbol(PI)))
    );
  }
  return null;
}

// log(b*s+c)/(v1*s+v0)^n, with s = h at the pole and b*s+c = b*(s-h+r):
// r = 0: t^(n-1)/(n-1)!*(log(b)+digamma(n)-log(t))
// n = 1: log(b)+log(abs(r))-Ei(-r*t), both times exp(h*t)/v1^n
function logOverPower(u: U, rest: U, s: U, t: U): U | null {
  const n = isFn(rest, POWER) ? -nativeInt(caddr(rest)) : 0;
  const [lu, lv] = [linear(u, s), n > 0 ? linear(cadr(rest), s) : null];
  if (!lu || !lv || isPositive(lu[0]) !== true) {
    return null;
  }
  const h = negate(divide(lv[1], lv[0]));
  const r = simplify(add(divide(lu[1], lu[0]), h));
  const scale = divide(exponential(multiply(h, t)), power(lv[0], integer(n)));
  const log = logarithm(lu[0]);
  if (isZeroAtomOrTensor(r)) {
    const p = divide(power(t, integer(n - 1)), factorial(integer(n - 1)));
    const harmonic = sum(Array.from({ length: n - 1 }, (_, k) => rational(1, k + 1)));
    const digamma = add(call('digamma', Constants.one), harmonic);
    return multiply(multiply(scale, p), subtract(add(log, digamma), logarithm(t)));
  }
  return n === 1
    ? multiply(scale, subtract(add(log, logarithm(abs(r))), call('Ei', negate(multiply(r, t)))))
    : null;
}

// t*f(t) has the transform -F'(s); a limit c of F at infinity is c*dirac(t)
function byDerivative(dep: U[], s: U, t: U): U | null {
  const F = product(dep);
  const hasLog = (p: U) => [LOG, ARCTAN].some((name) => Find(p, symbol(name)));
  const dF = hasLog(F) ? derivative(F, s) : null;
  if (!dF || hasLog(dF)) {
    return null;
  }
  const g = invlaplace(together(dF), s, t);
  const c = openIn(g) ? null : limit(F, s, symbol(INF));
  return c && !openIn(c) ? subtract(multiply(c, call(DIRAC, t)), divide(simplify(g), t)) : null;
}

// s*G(s) is the transform of g'(t)+g(0)*dirac(t)
function timesS(dep: U[], s: U, t: U): U | null {
  if (!dep.some((g) => isPositive(exponentOfS(g, s) || Constants.zero))) {
    return null;
  }
  const g = invlaplace(divide(product(dep), s), s, t);
  if (openIn(g) || Find(g, symbol(DIRAC))) {
    return null;
  }
  const g0 = limit(g, t, Constants.zero, [1]);
  return openIn(g0) ? null : add(derivative(g, t), multiply(g0, call(DIRAC, t)));
}

// G(s)/(b*s+c) is exp(a*t)/b times the integral of exp(-a*x)*g(x) from 0 to t,
// a = -c/b
function overLinear(dep: U[], s: U, t: U): U | null {
  for (const p of dep) {
    const lin = isFn(p, POWER) && nativeInt(caddr(p)) < 0 ? linear(cadr(p), s) : null;
    const G = lin && multiply(others(dep, p), power(cadr(p), add(caddr(p), Constants.one)));
    const g = G && Find(G, s) ? invlaplace(G, s, t) : null;
    if (!g || openIn(g) || Find(g, symbol(DIRAC))) {
      continue;
    }
    const a = negate(divide(lin[1], lin[0]));
    const x = usr_symbol('$x'); // the parser can't produce it
    const h = multiply(exponential(negate(multiply(a, x))), Eval(subst(g, t, x)));
    const I = withSign(x, 'positive', () =>
      withSign(t, 'positive', () => definite(h, x, Constants.zero, t))
    );
    if (!openIn(I)) {
      return divide(multiply(exponential(multiply(a, t)), I), lin[0]);
    }
  }
  return null;
}
