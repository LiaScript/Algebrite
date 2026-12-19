import {
  cadr,
  caddr,
  car,
  Constants,
  COS,
  COSH,
  DIRAC,
  E,
  FACTOR,
  FLOOR,
  INVLAPLACE,
  isadd,
  iscons,
  ismultiply,
  PI,
  POWER,
  SIN,
  SINH,
  SUM,
  TANH,
  U,
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { withSign } from './assume';
import { integer, nativeInt } from './bignum';
import { derivative } from './derivative';
import { Eval } from './eval';
import { factorial } from './factorial';
import { isinteger, isZeroAtomOrTensor } from './is';
import { invlaplace, linear } from './laplace';
import { makeList } from './list';
import { equal, exponential } from './misc';
import { divide, multiply, negate } from './multiply';
import { power } from './power';
import { commonMultiple } from './solve_inequality';
import { subst } from './subst';
import { cmp_values } from './test';

const call = (name: string, ...xs: U[]): U => Eval(makeList(usr_symbol(name), ...xs));
const factors = (p: U): U[] => (ismultiply(p) ? p.tail() : [p]);
const terms = (p: U): U[] => (isadd(p) ? p.tail() : [p]);
const product = (ps: U[]): U => ps.reduce(multiply, Constants.one);
const sum = (ps: U[]): U => ps.reduce(add, Constants.zero);
const isexp = (p: U) => car(p) === symbol(POWER) && cadr(p) === symbol(E);

// the a of every exp(a*s+b) in p; null in place of a for exp(1/s)
function slopes(p: U, s: U): (U | null)[] {
  if (!iscons(p) || !Find(p, s)) {
    return [];
  }
  const lin = isexp(p) ? linear(caddr(p), s) : undefined;
  return lin !== undefined ? [lin && lin[0]] : [].concat(...p.tail().map((q) => slopes(q, s)));
}

function withExp(p: U): U {
  if (!iscons(p)) {
    return p;
  }
  const isFn = (name: string) => car(p) === symbol(name);
  if (![SINH, COSH, TANH].some(isFn)) {
    return makeList(...[...p].map(withExp));
  }
  const [plus, minus] = [exponential(cadr(p)), exponential(negate(cadr(p)))];
  return isFn(TANH)
    ? divide(subtract(plus, minus), add(plus, minus))
    : divide(isFn(SINH) ? subtract(plus, minus) : add(plus, minus), integer(2));
}

// G(s)/(1-c*exp(-T*s))^m is the sum of C(n+m-1,m-1)*c^n*exp(-n*T*s)*G(s): the
// inverse g of G again and again, T later each time, n = 0 ... floor(t/T).
// null when F has no such denominator or the sum has no closed form.
export function repeated(F: U, s: U, t: U): U | null {
  F = Eval(withExp(F));
  if (isadd(F)) {
    const parts = F.tail().map((G) => repeated(G, s, t)); // tanh(s)/s
    return parts.includes(null) ? null : sum(parts);
  }
  const isden = (g: U) =>
    car(g) === symbol(POWER) && nativeInt(caddr(g)) < 0 && slopes(cadr(g), s).length > 0;
  const dens = factors(F).filter(isden);
  if (dens.length === 0) {
    return null;
  }
  let G = product(factors(F).filter((g) => !isden(g)));
  const bases: [U, number][] = []; // without s outside of exp
  for (const den of dens) {
    const m = -nativeInt(caddr(den));
    for (const [base, k] of separated(cadr(den), s) || []) {
      if (slopes(base, s).length) {
        bases.push([base, k * m]);
      } else {
        G = divide(G, power(base, integer(k * m)));
      }
    }
  }
  if (!bases.length || bases.some(([, m]) => m !== bases[0][1])) {
    return null;
  }
  // lead*exp(a*s)*(1-c*exp(-T*s))
  const m = bases[0][1];
  const parts = terms(product(bases.map(([base]) => base)));
  if (parts.length !== 2) {
    return null;
  }
  const [p, q] = parts.map((term): [U, U] => {
    const a = sum(slopes(term, s));
    return [multiply(term, exponential(negate(multiply(a, s)))), a];
  });
  const order = cmp_values(p[1], q[1]);
  if (!order) {
    return null;
  }
  const [[lead, a], [other, b]] = order === 1 ? [p, q] : [q, p];
  const [T, c] = [subtract(a, b), negate(divide(other, lead))];
  G = divide(G, multiply(power(lead, integer(m)), exponential(multiply(integer(m), multiply(a, s)))));

  const delayed: { d: U; H: U }[] = [];
  for (const term of terms(G)) {
    const as = slopes(term, s);
    if (as.includes(null)) {
      return null;
    }
    const d = negate(sum(as));
    const H = multiply(term, exponential(multiply(d, s)));
    const same = delayed.find((e) => equal(e.d, d));
    if (same) {
      same.H = add(same.H, H);
    } else {
      delayed.push({ d, H });
    }
  }
  const results = delayed
    .filter(({ H }) => !isZeroAtomOrTensor(H))
    .map(({ d, H }) => {
      const constant = product(factors(H).filter((g) => !Find(g, s)));
      const f = copies(invlaplace(divide(H, constant), s, t), t, d, T, c, m);
      return f && multiply(constant, f);
    });
  return results.includes(null) ? null : sum(results);
}

// base as product of powers, each free of s or of exp(s)
function separated(base: U, s: U): [U, number][] | null {
  if (terms(base).length === 2 && terms(base).every((g) => !Find(withoutExp(g), s))) {
    return [[base, 1]];
  }
  const as = slopes(base, s).filter((a) => a === null || !isZeroAtomOrTensor(a));
  const signs = as.map((a) => a && cmp_values(a, Constants.zero));
  if (signs.some((sign) => !sign)) {
    return null;
  }
  const inverse = commonMultiple(as.map((a, k) => divide(integer(signs[k]), a)));
  if (!inverse) {
    return null;
  }
  const z = usr_symbol('$z'); // exp(s/inverse)
  const asPower = (p: U): U => {
    if (!iscons(p) || !Find(p, s)) {
      return p;
    }
    if (isexp(p)) {
      const [a, b] = linear(caddr(p), s);
      return multiply(exponential(b), power(z, multiply(a, inverse)));
    }
    return makeList(...[...p].map(asPower));
  };
  const back = (p: U) => Eval(subst(p, z, exponential(divide(s, inverse))));
  const lowest = Math.max(0, ...as.map((a) => -nativeInt(multiply(a, inverse))));
  const P = call(FACTOR, multiply(Eval(asPower(base)), power(z, integer(lowest))));
  const parts = factors(P).map((g): [U, number] =>
    car(g) === symbol(POWER) && nativeInt(caddr(g)) > 0 ? [cadr(g), nativeInt(caddr(g))] : [g, 1]
  );
  return parts.some(([g]) => Find(g, s) && Find(g, z))
    ? null
    : [...parts.map(([g, k]): [U, number] => [back(g), k]), [back(power(z, integer(-lowest))), 1]];
}

const withoutExp = (p: U): U => product(factors(p).filter((g) => !isexp(g)));

// sum over n = 0 ... N of C(n+m-1,m-1)*c^n*h(t-d-n*T), N = floor((t-d)/T)
function copies(h: U, t: U, d: U, T: U, c: U, m: number): U | null {
  const early = cmp_values(d, Constants.zero);
  if (early === undefined || early === -1 || [INVLAPLACE, DIRAC].some((name) => Find(h, symbol(name)))) {
    return null;
  }
  const [n, N, u] = ['$n', '$N', '$u'].map((name) => usr_symbol(name));
  const closed = withSign(n, 'integer', () =>
    withSign(N, 'integer', () => {
      const weight = Array.from({ length: m - 1 }, (_, k) => add(n, integer(k + 1))).reduce(multiply, Constants.one);
      const shifted = Eval(subst(wholeTurns(h, t, u, T, n), t, subtract(u, multiply(n, T))));
      const term = multiply(divide(multiply(weight, power(c, n)), factorial(integer(m - 1))), shifted);
      return sum(terms(term).map((g) => sumOver(g, n, N)));
    })
  );
  if (Find(closed, symbol(SUM))) {
    return null;
  }
  const k = divide(d, T);
  const last = isinteger(k)
    ? subtract(call(FLOOR, divide(t, T)), k)
    : call(FLOOR, divide(subtract(t, d), T));
  const f = Eval(signsOut(Eval(subst(subst(closed, N, last), u, subtract(t, d)))));
  // the weight, and so the closed form, is 0 for N = -1 ... -m, but not before
  return cmp_values(d, multiply(integer(m), T)) === 1 ? multiply(call('heaviside', subtract(t, d)), f) : f;
}

// what does not depend on n stands before the sum, exp(n*T) without the
// exp(-u) beside it
function sumOver(g: U, n: U, N: U): U {
  let [before, inside] = [Constants.one as U, Constants.one as U];
  for (const p of factors(g)) {
    const lin = isexp(p) ? linear(caddr(p), n) : null;
    before = multiply(before, lin ? exponential(lin[1]) : Find(p, n) ? Constants.one : p);
    inside = multiply(inside, lin ? exponential(multiply(lin[0], n)) : Find(p, n) ? p : Constants.one);
  }
  return multiply(before, call(SUM, inside, n, Constants.zero, N));
}

// (-1)^(1+x) = -(-1)^x, so that the copies of both half periods of
// abs(sin(t)) come together
export function signsOut(p: U): U {
  if (!iscons(p)) {
    return p;
  }
  if (car(p) === symbol(POWER) && equal(cadr(p), Constants.negOne) && isadd(caddr(p))) {
    const whole = sum(terms(caddr(p)).filter(isinteger));
    return multiply(power(Constants.negOne, whole), power(Constants.negOne, subtract(caddr(p), whole)));
  }
  return makeList(...[...p].map(signsOut));
}

// sin(w*t) with w*T = k*pi is (-1)^(k*n)*sin(w*u) for t = u-n*T
function wholeTurns(h: U, t: U, u: U, T: U, n: U): U {
  if (!iscons(h)) {
    return h;
  }
  if (car(h) === symbol(SIN) || car(h) === symbol(COS)) {
    const k = divide(multiply(derivative(cadr(h), t), T), symbol(PI));
    return isinteger(k) ? multiply(power(Constants.negOne, multiply(k, n)), Eval(subst(h, t, u))) : h;
  }
  return makeList(...[...h].map((p) => wholeTurns(p, t, u, T, n)));
}
