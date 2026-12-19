import {
  ROUND,
  CEILING,
  FLOOR,
  ABS,
  caddr,
  cadddr,
  caddddr,
  cadr,
  car,
  cdr,
  ARCTAN,
  CIRCEXP,
  Constants,
  COS,
  COSH,
  DEFINT,
  DERIVATIVE,
  DIRAC,
  E,
  ERF,
  INF,
  INTEGRAL,
  isadd,
  iscons,
  isdouble,
  ismultiply,
  isNumericAtom,
  istensor,
  LAPLACE,
  LIMIT,
  NIL,
  PI,
  POWER,
  SGN,
  SIN,
  SINH,
  SYMBOL_X,
  TAN,
  TANH,
  TESTEQ,
  U,
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { check_esc_flag, stop } from '../runtime/run';
import { collectUserSymbols, symbol, usr_symbol, withFreeVariables } from '../runtime/symbol';
import { add, subtract } from './add';
import { boundToValue, evalTransform } from './at';
import { isInteger, isNegative, isPositive, isReal } from './assume';
import { double, integer, nativeInt, rational } from './bignum';
import { coeff } from './coeff';
import { denominator } from './denominator';
import { derivative } from './derivative';
import { Eval } from './eval';
import { apart } from './expand';
import { factorial } from './factorial';
import { evalExactly, zzfloat } from './float';
import { gamma } from './gamma';
import { imag } from './imag';
import { trigProductToSum } from './integral_heuristic';
import { integral } from './integral';
import { ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { laplace, linear } from './laplace';
import { limit } from './limit';
import { makeList } from './list';
import { equal, exponential } from './misc';
import { modAsFloor } from './mod';
import { divide, multiply, negate } from './multiply';
import { extremaAsAbs, hasExtremum } from './piecewise';
import { power } from './power';
import { numerator } from './numerator';
import { quarticPower } from './quartic_power';
import { rationalize } from './rationalize';
import { real } from './real';
import { rootsList } from './roots';
import { build_tensor } from './scan';
import { simplify } from './simplify';
import { zerosBetween } from './solve_inequality';
import { solveEquation } from './solve_transcendental';
import { subst } from './subst';
import { taylor } from './taylor';

// Fourier series and Fourier transform.
//
//   fouriercoeff(f,x,k[,P])   [a_k, b_k]
//   fourierseries(f,x,n[,P])  a_0/2 + sum_{k=1..n} a_k cos(k pi x/L) + b_k sin(k pi x/L)
// with a_k = 1/L integral_a^b f cos(k pi x/L) dx, b_k the same with sin. The
// period P is [-pi,pi] when left out, a half period L for [-L,L], or an
// interval [a,b] with L = (b-a)/2. With an integer symbol k, k >= 0, an index
// where the general formula fails comes first in a piecewise, but for k = 0
// when the formula has a pole there.
//
//   fourier(f,x,w)    = integral_{-inf}^{inf} f(x) exp(-i w x) dx
//   invfourier(F,w,x) = 1/(2 pi) integral_{-inf}^{inf} F(w) exp(i w x) dw
// (no factor 1/sqrt(2 pi)). Table based like laplace; what no rule covers
// returns the call unevaluated.

const FOURIER = 'fourier';
const INVFOURIER = 'invfourier';

const call = (name: string, ...xs: U[]): U => Eval(makeList(symbol(name), ...xs));
const factors = (p: U): U[] => (ismultiply(p) ? p.tail() : [p]);
const terms = (p: U): U[] => (isadd(p) ? p.tail() : [p]);
const product = (ps: U[]): U => ps.reduce(multiply, Constants.one);
const sum = (ps: U[]): U => ps.reduce(add, Constants.zero);
const isexp = (p: U) => car(p) === symbol(POWER) && cadr(p) === symbol(E);
const isfn = (p: U, name: string) => iscons(p) && car(p) === symbol(name);
const pi = () => symbol(PI);
const i = () => Constants.imaginaryunit;
const minusInf = () => negate(symbol(INF));
const isInf = (p: U) => p === symbol(INF);
const isMinusInf = (p: U) => equal(p, minusInf());

// 1, 0, -1, or undefined when neither the value nor the assumptions tell
function sign3(p: U): number | undefined {
  const d = zzfloat(p);
  if (isdouble(d)) {
    return Math.sign(d.d);
  }
  return isPositive(p) ? 1 : isNegative(p) ? -1 : isZeroAtomOrTensor(p) ? 0 : undefined;
}

// ------------------------------------------------- pieces between the kinks

// the arguments u of every abs(u) and sgn(u) that depends on x
export function kinks(p: U, x: U): U[] {
  return argumentsOf([ABS, SGN], p, x);
}

export function argumentsOf(names: string[], p: U, x: U, found: U[] = []): U[] {
  if (iscons(p)) {
    if (names.some((name) => isfn(p, name)) && Find(cadr(p), x) && !found.some((u) => equal(u, cadr(p)))) {
      found.push(cadr(p));
    }
    for (let q: U = p; iscons(q); q = cdr(q)) {
      argumentsOf(names, car(q), x, found);
    }
  }
  return found;
}

// the calls floor(u), ceiling(u), round(u) that depend on x
export function steps(p: U, x: U, found: U[] = []): U[] {
  if (iscons(p)) {
    if (
      [FLOOR, CEILING, ROUND].some((f) => isfn(p, f)) &&
      Find(cadr(p), x) &&
      !found.some((u) => equal(u, p))
    ) {
      found.push(p);
    }
    p.tail().forEach((q) => steps(q, x, found));
  }
  return found;
}

const MAX_STEPS = 200;

// The points of [a,b] where floor(u), ceiling(u) or round(u) jumps: u is an
// integer, plus 1/2 for round. The range of u comes from samples; valueOnPiece
// notices what they miss.
function jumpPoints(step: U, x: U, a: U, b: U): U[] | null {
  const [lo, hi] = [zzfloat(a), zzfloat(b)];
  if (!isdouble(lo) || !isdouble(hi) || !isFinite(hi.d - lo.d)) {
    return null;
  }
  const u = cadr(step);
  const us: number[] = [];
  for (let k = 0; k <= 64; k++) {
    const v = zzfloat(subst(u, x, double(lo.d + ((hi.d - lo.d) * k) / 64)));
    if (!isdouble(v) || !isFinite(v.d)) {
      return null;
    }
    us.push(v.d);
  }
  const shift = isfn(step, ROUND) ? 0.5 : 0;
  const [from, to] = [Math.ceil(Math.min(...us) - shift), Math.floor(Math.max(...us) - shift)];
  if (to - from > MAX_STEPS) {
    return null;
  }
  const points: U[] = [];
  for (let n = from; n <= to; n++) {
    const zs = zeros(Eval(subtract(u, add(integer(n), shift ? rational(1, 2) : Constants.zero))), x, a, b);
    if (zs === null) {
      return null;
    }
    points.push(...zs);
  }
  return points;
}

// the one value of step at the samples inside a finite piece, or null
function valueOnPiece(step: U, x: U, lo: U, hi: U): U | null {
  const [l, h] = [zzfloat(lo), zzfloat(hi)];
  if (!isdouble(l) || !isdouble(h)) {
    return null;
  }
  let value: U | null = null;
  for (let k = 1; k < 16; k++) {
    const v = zzfloat(subst(step, x, double(l.d + ((h.d - l.d) * k) / 16)));
    if (!isdouble(v) || (value && !equal(value, integer(v.d)))) {
      return null;
    }
    value = integer(v.d);
  }
  return value;
}

// The zeros of u between a and b: of a linear u, of sin/cos of a linear
// argument when everything is numeric, else the real solutions of u = 0, with
// trig functions only between numeric bounds. null: unknown.
export function zeros(u: U, x: U, a: U, b: U): U[] | null {
  const lin = linear(u, x);
  if (lin) {
    return [negate(divide(lin[1], lin[0]))];
  }
  // p*abs(v)+q with a linear v: v = q/p and v = -q/p, if -q/p > 0
  const [v] = kinks(u, x);
  const inAbs = v && linear(Eval(subst(u, makeList(symbol(ABS), v), usr_symbol('$v'))), usr_symbol('$v'));
  const [vlin, r] = inAbs && !inAbs.some((p) => Find(p, x)) ? [linear(v, x), divide(inAbs[1], inAbs[0])] : [null, null];
  if (vlin && sign3(r)) {
    return sign3(r) === 1 ? [] : [r, negate(r)].map((at) => divide(subtract(at, vlin[1]), vlin[0]));
  }
  if (!isfn(u, SIN) && !isfn(u, COS)) {
    return hasTrig(u, x) ? zerosBetween(u, x, a, b) : realZeros(u, x);
  }
  const inner = linear(cadr(u), x);
  if (!inner) {
    return null;
  }
  const [p, q] = inner;
  // p x + q = n pi + offset
  const offset = isfn(u, SIN) ? Constants.zero : divide(pi(), integer(2));
  const n = (at: U) => {
    const d = zzfloat(divide(subtract(add(multiply(p, at), q), offset), pi()));
    return isdouble(d) ? d.d : NaN;
  };
  const [n1, n2] = [n(a), n(b)].sort((u, v) => u - v);
  if (!(n2 - n1 < 200)) {
    return null; // not numeric, or too many pieces
  }
  const result: U[] = [];
  for (let k = Math.ceil(n1); k <= Math.floor(n2); k++) {
    result.push(divide(subtract(add(multiply(integer(k), pi()), offset), q), p));
  }
  return result;
}

// the real solutions of u = 0 as exact values; null when solve fails or a
// solution is neither a real number nor a complex one (other symbols)
export function realZeros(u: U, x: U): U[] | null {
  // floor(x)-1/2 changes its sign without a zero, mod(x,2)-1 has infinitely many
  if (steps(modAsFloor(u, x), x).length) {
    return null;
  }
  let sols: U[];
  try {
    sols = solveEquation(u, x);
  } catch (e) {
    return null;
  }
  const result: U[] = [];
  for (const s of sols) {
    const v = zzfloat(s);
    if (isdouble(v)) {
      result.push(s);
    } else if (Find(v, x) || !isNumberLike(v)) {
      return null;
    }
  }
  return result;
}

function isNumberLike(p: U): boolean {
  return isNumericAtom(p) || (iscons(p) && p.tail().every(isNumberLike));
}

export function hasTrig(p: U, x: U): boolean {
  if (!iscons(p)) {
    return false;
  }
  if ([SIN, COS, TAN].some((f) => car(p) === symbol(f)) && Find(cadr(p), x)) {
    return true;
  }
  return p.tail().some((q) => hasTrig(q, x));
}

interface Piece {
  lo: U;
  hi: U;
  f: U;
}

// f on [a,b] split at the kinks and jumps, with abs(u) and sgn(u) replaced by
// the sign of u and floor(u), ... by their value on each piece. null when a position or a sign is unknown.
export function pieces(f: U, x: U, a: U, b: U): Piece[] | null {
  // sgn(1-abs(x)) before abs(x): putting the sign of x in changes it
  const us = kinks(f, x).sort((u, v) => `${v}`.length - `${u}`.length);
  const ss = steps(f, x);
  const less = (p: U, q: U) => (isMinusInf(p) || isInf(q) ? 1 : sign3(subtract(q, p)));
  let points: U[] = [];
  for (const u of [...us, ...ss]) {
    const zs = ss.includes(u) ? jumpPoints(u, x, a, b) : zeros(u, x, a, b);
    if (zs === null) {
      return null;
    }
    for (const z of zs) {
      const [above, below] = [less(a, z), less(z, b)];
      if (above === undefined || below === undefined) {
        return null;
      }
      if (above === 1 && below === 1 && !points.some((p) => equal(p, z))) {
        points.push(z);
      }
    }
  }
  if (points.length > 1) {
    let ordered = true;
    points.sort((p, q) => {
      const s = sign3(subtract(p, q));
      ordered = ordered && s !== undefined;
      return s || 0;
    });
    if (!ordered) {
      return null;
    }
  }
  const bounds = [a, ...points, b];
  const result: Piece[] = [];
  for (let k = 0; k + 1 < bounds.length; k++) {
    const [lo, hi] = [bounds[k], bounds[k + 1]];
    const mid = isMinusInf(lo)
      ? isInf(hi)
        ? Constants.zero
        : subtract(hi, Constants.one)
      : isInf(hi)
      ? add(lo, Constants.one)
      : divide(add(lo, hi), integer(2));
    let g = f;
    for (const u of us) {
      const s = sign3(Eval(subst(u, x, mid)));
      if (!s || !keepsSign(u, x, lo, hi, s)) {
        return null;
      }
      g = subst(g, makeList(symbol(ABS), u), multiply(integer(s), u));
      g = subst(g, makeList(symbol(SGN), u), integer(s));
    }
    for (const step of ss) {
      const value = valueOnPiece(step, x, lo, hi);
      if (value === null) {
        return null;
      }
      g = subst(g, step, value);
    }
    result.push({ lo, hi, f: Eval(g) });
  }
  return result;
}

// u has the sign s at samples inside a finite piece: catches a zero that
// solve did not report.
// shortcut: infinite pieces and zeros between the samples are not checked
function keepsSign(u: U, x: U, lo: U, hi: U, s: number): boolean {
  const [l, h] = [zzfloat(lo), zzfloat(hi)];
  if (!isdouble(l) || !isdouble(h)) {
    return true;
  }
  for (let k = 1; k < 16; k++) {
    const v = zzfloat(subst(u, x, double(l.d + ((h.d - l.d) * k) / 16)));
    if (isdouble(v) && Math.sign(v.d) === -s) {
      return false;
    }
  }
  return true;
}

// defint, or null. integral() has no rule for sin(x)*cos(2*x): those go
// through exponentials; a result that stays complex counts only on request.
export function integrate(f: U, x: U, a: U, b: U, complex = false): U | null {
  const attempt = (g: U) => {
    try {
      const r = call(DEFINT, g, x, a, b);
      return Find(r, symbol(INTEGRAL)) || Find(r, symbol(DEFINT)) ? null : r;
    } catch (e) {
      return null;
    }
  };
  const direct = attempt(f);
  if (direct) {
    return direct;
  }
  const viaExp = attempt(call(CIRCEXP, f));
  return viaExp && (complex || !Find(viaExp, i())) ? viaExp : null;
}

// ------------------------------------------------------------------ series

function period(P: U): [U, U] {
  const [a, b] =
    P === symbol(NIL)
      ? [negate(pi()), pi()]
      : istensor(P) && P.tensor.nelem === 2
      ? [P.tensor.elem[0], P.tensor.elem[1]]
      : [negate(P), P];
  if (isZeroAtomOrTensor(subtract(b, a))) {
    stop('fourierseries: the period must not be zero');
  }
  return [a, b];
}

// [a_k, b_k], or null
function coefficients(f: U, x: U, k: U, a: U, b: U): [U, U] | null {
  const L = divide(subtract(b, a), integer(2));
  const ps = pieces(f, x, a, b);
  if (ps === null) {
    return null;
  }
  const arg = divide(multiply(multiply(k, pi()), x), L);
  const coefficient = (name: string): U | null => {
    let total: U = Constants.zero;
    for (const p of ps) {
      const part = integrate(multiply(p.f, call(name, arg)), x, p.lo, p.hi);
      if (part === null) {
        return null;
      }
      total = add(total, part);
    }
    return divide(total, L);
  };
  const ak = coefficient(COS);
  const bk = ak && coefficient(SIN);
  return bk ? [ak, bk] : null;
}

// f and x with x free, also after x=2; the rest sees the value of x
function withSeriesArgs(p1: U, series: (f: U, x: U, k: U, P: U) => U): U {
  const [k, P] = [Eval(cadddr(p1)), Eval(caddddr(p1))];
  return withFreeVariables(boundToValue([caddr(p1)]), () =>
    series(Eval(cadr(p1)), Eval(caddr(p1)), k, P)
  );
}

const unevaluated = (name: string, ...xs: U[]) =>
  makeList(usr_symbol(name), ...xs.filter((p) => p !== symbol(NIL)));

export function Eval_fouriercoeff(p1: U): U {
  return evalExactly((p: U) => withSeriesArgs(p, fouriercoeff), p1);
}

function fouriercoeff(f: U, x: U, k: U, P: U): U {
  const [a, b] = period(P);
  const c = coefficients(f, x, k, a, b);
  return c
    ? build_tensor(isInteger(k) === true ? withSpecialIndices(c, f, x, k, a, b) : c)
    : unevaluated('fouriercoeff', f, x, k, P);
}

// cos(3*x) has a_k = 0 for every integer k but 3: sin(k*pi) = 0 also took the
// term sin(k*pi)/(k-3). Such indices are zeros of a denominator of the formula
// for real k. Each one is computed on its own, and comes first in a piecewise
// when the general formula has another value there, or none. Only k >= 0, and
// a pole at k = 0 is left to the reader: a_0 is always a case of its own.
function withSpecialIndices(c: U[], f: U, x: U, k: U, a: U, b: U): U[] {
  const n = guessSymbol(k);
  const lin = n && linear(k, n); // k = 2*n-1 is 3 for n = 2
  if (isNumericAtom(k) || !lin) {
    return c;
  }
  const q = usr_symbol('$k');
  const real = coefficients(f, x, q, a, b);
  const special: U[] = [];
  for (const zero of real ? denominatorZeros(build_tensor(real), q) : []) {
    if (
      isInteger(zero) === true &&
      isNegative(zero) !== true &&
      isInteger(divide(subtract(zero, lin[1]), lin[0])) === true &&
      !special.some((p) => equal(p, zero))
    ) {
      special.push(zero);
    }
  }
  const exact = special.map((k0) => coefficients(f, x, k0, a, b));
  return c.map((general, i) => {
    const cases: U[] = [];
    special.forEach((k0, j) => {
      const at = divide(subtract(k0, lin[1]), lin[0]);
      if (exact[j] && !hasValue(general, n, at, exact[j][i], isZeroAtomOrTensor(k0))) {
        cases.push(exact[j][i], makeList(symbol(TESTEQ), n, at));
      }
    });
    return cases.length ? Eval(makeList(usr_symbol('piecewise'), ...cases, general)) : general;
  });
}

// p is the value at n = at; a pole there counts as `pole`
function hasValue(p: U, n: U, at: U, value: U, pole: boolean): boolean {
  try {
    return isZeroAtomOrTensor(simplify(subtract(Eval(subst(p, n, at)), value)));
  } catch (e) {
    return pole;
  }
}

const guessSymbol = (p: U): U | undefined => {
  const found: U[] = [];
  collectUserSymbols(p, found);
  return found[0];
};

// where a denominator in p is 0
function denominatorZeros(p: U, q: U): U[] {
  if (istensor(p)) {
    return p.tensor.elem.reduce((acc: U[], e: U) => [...acc, ...denominatorZeros(e, q)], []);
  }
  if (!iscons(p) || !Find(p, q)) {
    return [];
  }
  if (car(p) === symbol(POWER) && nativeInt(caddr(p)) < 0) {
    const lin = linear(cadr(p), q);
    return lin ? [negate(divide(lin[1], lin[0]))] : realZeros(cadr(p), q) || [];
  }
  return p.tail().reduce((acc: U[], e: U) => [...acc, ...denominatorZeros(e, q)], []);
}

export function Eval_fourierseries(p1: U): U {
  return evalExactly((p: U) => {
    const series = withSeriesArgs(p, fourierseries);
    // the sum is a function of x: Eval puts the value of x in
    return car(series) === car(p) ? series : Eval(series);
  }, p1);
}

function fourierseries(f: U, x: U, N: U, P: U): U {
  const [a, b] = period(P);
  const n = nativeInt(N);
  if (!isNumericAtom(N)) {
    return unevaluated('fourierseries', f, x, N, P);
  }
  if (isNaN(n) || n < 0 || n > 200) {
    stop('fourierseries: the number of terms must be an integer from 0 to 200');
  }
  const L = divide(subtract(b, a), integer(2));
  let series: U = Constants.zero;
  for (let k = 0; k <= n; k++) {
    const c = coefficients(f, x, integer(k), a, b);
    if (c === null) {
      return unevaluated('fourierseries', f, x, N, P);
    }
    const arg = divide(multiply(multiply(integer(k), pi()), x), L);
    series = add(
      series,
      k === 0
        ? divide(c[0], integer(2))
        : add(multiply(c[0], call(COS, arg)), multiply(c[1], call(SIN, arg)))
    );
  }
  return series;
}

// --------------------------------------------------------------- transform

export function Eval_fourier(p1: U): U {
  const transform = (f: U, x: U, w: U) => {
    const F = joinSigns(fourier(f, x, w), w);
    // two shifted poles give exp(i w) - exp(-i w): a sine
    return failed(F) ? F : toTrig(F, w, true);
  };
  return evalExactly((p: U) => evalTransform(p, symbol(SYMBOL_X), usr_symbol('w'), transform), p1);
}

export function Eval_invfourier(p1: U): U {
  return evalExactly((p: U) => evalTransform(p, usr_symbol('w'), symbol(SYMBOL_X), invfourier), p1);
}

function invfourier(F: U, w: U, x: U): U {
  // f(x) = 1/(2 pi) * (the transform of F, taken at -x)
  const y = usr_symbol('$y'); // the parser can't produce it
  const G = fourier(F, w, y);
  if (failed(G)) {
    return makeList(usr_symbol(INVFOURIER), F, w, x);
  }
  let f = Eval(subst(G, y, negate(x)));
  // sgn(-x-1) = -sgn(x+1), cosh(-x) = cosh(x)
  const odd = [SGN, SINH, TANH];
  for (const u of argumentsOf([...odd, COSH], f, x)) {
    const lin = linear(u, x);
    if (lin && sign3(lin[0]) === -1) {
      for (const name of odd) {
        f = subst(f, makeList(symbol(name), u), negate(makeList(symbol(name), negate(u))));
      }
      f = subst(f, makeList(symbol(COSH), u), makeList(symbol(COSH), negate(u)));
    }
  }
  return divide(joinSigns(toTrig(Eval(f), x, true), x), multiply(integer(2), pi()));
}

// abs(w)*sgn(w) = w, sgn(w)^2 = 1, and w^n*sgn(w) = w^(n-1)*abs(w) beside
// another term with abs(w)
function joinSigns(F: U, w: U): U {
  const [s, a] = [makeList(symbol(SGN), w), makeList(symbol(ABS), w)];
  const withAbs = terms(F).some((t) => factors(t).some((g) => equal(g, a)));
  return sum(
    terms(F).map((t) => {
      const n = factors(t).find((g) => car(g) === symbol(POWER) && equal(cadr(g), s) && nativeInt(caddr(g)) > 1);
      if (n) {
        t = multiply(divide(t, n), nativeInt(caddr(n)) % 2 ? s : Constants.one);
      }
      const has = (p: U) => factors(t).some((g) => (p === w ? withAbs && xPower(g, w) > 0 : equal(g, p)));
      const other = has(s) ? [a, w].find(has) : undefined;
      return other ? multiply(divide(divide(t, s), other), other === a ? w : a) : t;
    })
  );
}

// exp(i c x) as cos(c x) + i sin(c x): the pair of impulses of a cosine comes
// back as two exponentials. realOnly: kept only when that makes the whole real.
function toTrig(p: U, x: U, realOnly: boolean): U {
  // exp(i beta x + rest) with beta != 0: [beta, rest]
  const split = (q: U): [U, U] | null => {
    if (!isexp(q)) {
      return null;
    }
    const beta = sum(
      terms(caddr(q)).map((t) => {
        const lin = Find(t, x) ? linear(t, x) : null;
        return lin ? imag(lin[0]) : Constants.zero;
      })
    );
    return isZeroAtomOrTensor(beta) ? null : [beta, subtract(caddr(q), multiply(multiply(i(), beta), x))];
  };
  const found: U[] = [];
  const collect = (q: U) => {
    if (split(q)) {
      found.push(q);
    } else if (iscons(q)) {
      collect(car(q));
      q.tail().forEach(collect);
    }
  };
  collect(p);
  if (!found.length) {
    return p;
  }
  let r = p;
  for (const g of found) {
    const [beta, rest] = split(g);
    const bx = multiply(beta, x);
    r = subst(r, g, multiply(exponential(rest), add(call(COS, bx), multiply(i(), call(SIN, bx)))));
  }
  r = Eval(r);
  return realOnly && Find(r, i()) ? p : r;
}

const failed = (F: U) => Find(F, usr_symbol(FOURIER));

export function fourier(f: U, x: U, w: U): U {
  if (hasExtremum(f, x)) {
    const F = fourier(extremaAsAbs(f, x), x, w);
    return failed(F) ? makeList(usr_symbol(FOURIER), f, x, w) : F;
  }
  f = sum(terms(f).map((t) => singleTrig(t, x)));
  // heaviside(1-abs(x))/x has no integral at the pole for its pieces
  if (kinks(f, x).length && terms(f).every((t) => factors(t).some((g) => isInverse(g, x)))) {
    const F = overX(multiply(f, x), x, w);
    if (F) {
      return F;
    }
  }
  // abs, sgn and heaviside: piece by piece, the terms of
  // heaviside(x)*exp(-x) = exp(-x)/2 + sgn(x)*exp(-x)/2 have no transform
  // of their own
  const whole = kinks(f, x).length ? termsByKinks(f, x, w) || piecewise(f, x, w) : null;
  if (whole) {
    return whole;
  }
  const results = terms(f).map((t) => term(t, x, w));
  const bad = terms(f).filter((_, k) => failed(results[k]));
  if (bad.length && kinks(sum(bad), x).length) {
    const good = sum(results.filter((r) => !failed(r)));
    const group = (bad.length > 1 && piecewise(sum(bad), x, w)) || bySteps(sum(bad), x, w);
    if (group || bad.length > 1) {
      return add(good, group || makeList(usr_symbol(FOURIER), sum(bad), x, w));
    }
  }
  return sum(results);
}

// sin(x)^2 as 1/2-1/2*cos(2*x); sin(x)*cos(x) has the modulation rule
function singleTrig(t: U, x: U): U {
  const hasPower = factors(t).some(
    (g) => car(g) === symbol(POWER) && (isfn(cadr(g), SIN) || isfn(cadr(g), COS)) && Find(g, x)
  );
  const s = hasPower ? trigProductToSum(t, x) : undefined;
  return s ? sum(s.terms.map((p) => multiply(p, product(s.others)))) : t;
}

// f = p_j between the kinks x_j and x_(j+1) is
// (p_0+p_n)/2 + sum (p_j-p_(j-1))/2*sgn(x-x_j): abs(x) = x*sgn(x)
function bySteps(f: U, x: U, w: U): U | null {
  const ps = pieces(f, x, minusInf(), symbol(INF));
  if (ps === null) {
    return null;
  }
  let g: U = add(ps[0].f, ps[ps.length - 1].f);
  for (let j = 1; j < ps.length; j++) {
    const step = makeList(symbol(SGN), subtract(x, ps[j].lo));
    g = add(g, multiply(subtract(ps[j].f, ps[j - 1].f), step));
  }
  const F = sum(terms(divide(g, integer(2))).map((t) => term(t, x, w)));
  return failed(F) ? null : F;
}

// Terms with different kinks one group at a time, what is left without a
// transform together: exp(-abs(x))*x*cos(a*x)-exp(-abs(x-1)) cut at 0 and at 1 gives
// long integrals over [0,1] and a huge common denominator.
function termsByKinks(f: U, x: U, w: U): U | null {
  const groups = new Map<string, U[]>();
  terms(f).forEach((t) => {
    const key = kinks(t, x).map(String).sort().join();
    groups.set(key, [...(groups.get(key) || []), t]);
  });
  const ps = groups.size > 1 ? pieces(f, x, minusInf(), symbol(INF)) : null;
  const bounded = ps && [ps[0], ps[ps.length - 1]].every((p) => isZeroAtomOrTensor(p.f));
  if (groups.size < 2 || bounded) {
    return null;
  }
  const transform = (ts: U[]) =>
    kinks(sum(ts), x).length
      ? piecewise(sum(ts), x, w) || bySteps(sum(ts), x, w)
      : sum(ts.map((t) => term(t, x, w)));
  const open: U[] = []; // exp(2*x)-exp(2*x)*sgn(x)
  const results = [...groups.values()].map((ts) => {
    const F = transform(ts);
    if (F && !failed(F)) {
      return F;
    }
    const Fs = ts.map((t) => (ts.length > 1 && transform([t])) || null);
    return sum(
      Fs.map((G, k) => {
        if (G && !failed(G)) {
          return G;
        }
        open.push(ts[k]);
        return Constants.zero;
      })
    );
  });
  if (open.length === 0) {
    return sum(results);
  }
  const rest = open.length < terms(f).length ? piecewise(sum(open), x, w) : null;
  return rest && add(sum(results), rest);
}

// One term: constants are pulled out. The result of a rule may hold an
// unevaluated fourier(...), as in i*d(fourier(f(x),x,w),w).
function term(t: U, x: U, w: U): U {
  if (!Find(t, x)) {
    return multiply(multiply(multiply(integer(2), pi()), t), call(DIRAC, w));
  }
  const c = product(factors(t).filter((g) => !Find(g, x)));
  const dep = factors(t).filter((g) => Find(g, x));
  const g = product(dep);
  let F = dep.length === 1 ? single(g, x, w) : null;
  if (F === null || failed(F)) {
    // a rational function: term by term over its partial fractions
    const parts = partialFractions(g, x);
    F = (parts && fourier(parts, x, w)) || F;
  }
  if (F === null || failed(F)) {
    F = productRule(dep, x, w) || F;
  }
  if (F === null || failed(F)) {
    F = overLinearFactors(dep, x, w) || F;
  }
  if (F === null || failed(F)) {
    F = gaussStep(dep, x, w) || F;
  }
  if ((F === null || failed(F)) && kinks(g, x).length) {
    F = piecewise(g, x, w) || F;
  }
  return multiply(c, F || makeList(usr_symbol(FOURIER), g, x, w));
}

// exp(-A x^2 + B x + C) sgn(a x + c): with h = (B - i w)/(2 A) the bell curve is
// sqrt(pi/A) exp(C + A h^2), the step at x0 = -c/a makes it erf(sqrt(A) (h - x0))
// times that
function gaussStep(dep: U[], x: U, w: U): U | null {
  const step = dep.find((g) => isfn(g, SGN));
  const e = dep.find((g) => isexp(g));
  const lin = step && linear(cadr(step), x);
  const bell = dep.length === 2 && lin && e && single(e, x, w);
  const s = bell && sign3(lin[0]);
  if (!s) {
    return null;
  }
  const d1 = derivative(caddr(e), x);
  const A = divide(derivative(d1, x), integer(-2));
  const h = divide(subtract(Eval(subst(d1, x, Constants.zero)), multiply(i(), w)), multiply(integer(2), A));
  const x0 = negate(divide(lin[1], lin[0]));
  return multiply(multiply(integer(s), bell), call(ERF, multiply(power(A, rational(1, 2)), subtract(h, x0))));
}

// f = g/x as a principal value: F' = -i G, and F has opposite limits at +-inf
function overX(g: U, x: U, w: U): U | null {
  const G = fourier(g, x, w);
  if (failed(G) || Find(G, symbol(DIRAC))) {
    return null;
  }
  try {
    const H = integral(G, w);
    const [L1, L2] = [symbol(INF), minusInf()].map((at) => limit(H, w, at));
    const middle = divide(add(L1, L2), integer(2));
    return [L1, L2].some((L) => Find(L, symbol(INF)) || Find(L, symbol(LIMIT)))
      ? null
      : multiply(negate(i()), subtract(H, middle));
  } catch (e) {
    check_esc_flag();
    return null; // no antiderivative, or no limit: exp(-x)*heaviside(x)/x
  }
}

const isInverse = (g: U, x: U) => car(g) === symbol(POWER) && cadr(g) === x && nativeInt(caddr(g)) === -1;

// c/((x-r1)^m (x-r2)^n ...), the r may be complex
function overLinearFactors(dep: U[], x: U, w: U): U | null {
  const poles: [U, number][] = [];
  let c: U = Constants.one;
  for (const g of dep) {
    const n = car(g) === symbol(POWER) ? -nativeInt(caddr(g)) : 0;
    const rs = n > 0 ? rootsOfFactor(cadr(g), x) : null;
    if (rs === null) {
      return null;
    }
    c = multiply(c, power(rs[0], integer(n)));
    for (const r of rs.slice(1)) {
      const same = poles.find(([q]) => isZeroAtomOrTensor(simplify(subtract(q, r))));
      if (same) {
        same[1] += n;
      } else {
        poles.push([r, n]);
      }
    }
  }
  const F = overPoles(poles, x, w);
  return F && divide(F, c);
}

// 1/(P1^m P2^n) = (1/(P1^m P2^(n-1)) - 1/(P1^(m-1) P2^n))/(r1-r2) for P = x-r
function overPoles(poles: [U, number][], x: U, w: U): U | null {
  if (poles.length === 1) {
    return reciprocal(subtract(x, poles[0][0]), poles[0][1], x, w);
  }
  const without = (k: number) =>
    overPoles(
      poles.map(([r, n], j): [U, number] => [r, j === k ? n - 1 : n]).filter(([, n]) => n > 0),
      x,
      w
    );
  const [F1, F2] = [without(1), without(0)];
  if (!F1 || !F2) {
    return null;
  }
  const D = subtract(poles[0][0], poles[1][0]);
  const overI = divide(D, i()); // i*b-i*a: 1/(b-a) without i
  return Find(overI, i())
    ? divide(subtract(F1, F2), D)
    : divide(divide(subtract(F1, F2), i()), overI);
}

// [c, r] or [c, r1, r2] for c (x-r), c (x-r1) (x-r2)
function rootsOfFactor(base: U, x: U): U[] | null {
  const lin = linear(base, x);
  if (lin) {
    return [lin[0], negate(divide(lin[1], lin[0]))];
  }
  const d2 = derivative(derivative(base, x), x);
  const rs = Find(d2, x) ? [] : rootsList(base, x);
  return rs.length === 2 ? [divide(d2, integer(2)), ...rs] : null;
}

// apart when it splits g, else null
function partialFractions(g: U, x: U): U | null {
  try {
    const parts = apart(g, x);
    return isadd(parts) ? parts : null;
  } catch (e) {
    return null;
  }
}

// n for x or x^n (n a positive integer), else 0
function xPower(g: U, x: U): number {
  if (g === x) {
    return 1;
  }
  if (car(g) === symbol(POWER) && cadr(g) === x) {
    const n = nativeInt(caddr(g));
    return n > 0 ? n : 0;
  }
  return 0;
}

// c for exp(i c x + d) with a real c, else null
function frequency(g: U, x: U): [U, U] | null {
  const lin = isexp(g) ? linear(caddr(g), x) : null;
  if (!lin) {
    return null;
  }
  const c = divide(lin[0], i());
  return isReal(c) === true ? [c, lin[1]] : null;
}

function productRule(dep: U[], x: U, w: U): U | null {
  const others = (k: number) => product(dep.filter((_, j) => j !== k));
  const shifted = (G: U, by: U) => Eval(subst(G, w, add(w, by)));

  // exp(i c x + d) g(x) -> exp(d) G(w - c)
  const e = dep.findIndex((g) => frequency(g, x));
  if (e >= 0) {
    const [c, d] = frequency(dep[e], x);
    return multiply(exponential(d), shifted(fourier(others(e), x, w), negate(c)));
  }
  // cos(c x + d) g(x) -> (exp(i d) G(w - c) + exp(-i d) G(w + c))/2,
  // sin(c x + d) g(x) -> (exp(i d) G(w - c) - exp(-i d) G(w + c))/(2 i)
  const t = dep.findIndex(
    (g) => (isfn(g, SIN) || isfn(g, COS)) && linear(cadr(g), x) && isReal(linear(cadr(g), x)[0]) === true
  );
  if (t >= 0) {
    const [c, d] = linear(cadr(dep[t]), x);
    const G = fourier(others(t), x, w);
    const plus = multiply(exponential(multiply(i(), d)), shifted(G, negate(c)));
    const minus = multiply(exponential(negate(multiply(i(), d))), shifted(G, c));
    return isfn(dep[t], COS)
      ? divide(add(plus, minus), integer(2))
      : divide(subtract(plus, minus), multiply(integer(2), i()));
  }
  // x^n g(x) -> i^n d^n/dw^n G(w)
  const p = dep.findIndex((g) => xPower(g, x) > 0);
  if (p >= 0) {
    const n = xPower(dep[p], x);
    let G = fourier(others(p), x, w);
    for (let k = 0; k < n; k++) {
      const D = derivativeOfTransform(G, w);
      if (D === null) {
        return null;
      }
      G = multiply(i(), D);
    }
    return G;
  }
  const q = dep.findIndex((g) => isInverse(g, x));
  return q >= 0 && dep.length > 1 ? overX(others(q), x, w) : null;
}

// G' with its impulses. exp(-abs(w))/w = 1/w-sgn(w)+... has a kink at its pole,
// where the rules of derivative see no impulse: it comes from the jump of the
// part without the pole, whose own terms must agree on both sides.
function derivativeOfTransform(G: U, w: U): U | null {
  const ats = kinksAtPoles(G, w);
  if (ats.length === 0) {
    return settleImpulses(derivative(G, w), w);
  }
  const [smooth, impulses] = [false, true].map((b) => sum(terms(G).filter((t) => !!Find(t, symbol(DIRAC)) === b)));
  const isAt = (g: U) =>
    isfn(g, DIRAC) && ats.some((at) => isZeroAtomOrTensor(simplify(Eval(subst(cadr(g), w, at)))));
  let D = settleImpulses(
    add(sum(terms(derivative(smooth, w)).filter((t) => !factors(t).some(isAt))), derivative(impulses, w)),
    w
  );
  for (const at of ats) {
    const series = [1, -1].map((side) => {
      const us = kinks(smooth, w).filter((u) => isZeroAtomOrTensor(simplify(Eval(subst(u, w, at)))));
      const oneSide = us.reduce((F, u) => {
        const lin = linear(u, w);
        const s = integer(side * ((lin && sign3(lin[0])) || NaN));
        return subst(subst(F, makeList(symbol(ABS), u), multiply(s, u)), makeList(symbol(SGN), u), s);
      }, smooth);
      return taylor(Eval(oneSide), w, Constants.zero, at);
    });
    const jump = simplify(subtract(series[0], series[1]));
    if (Find(jump, w)) {
      return null;
    }
    D = add(D, multiply(jump, call(DIRAC, subtract(w, at))));
  }
  return D;
}

// where a term has abs(u) or sgn(u), u = 0, beside a factor 1/v^n that is
// infinite there
function kinksAtPoles(G: U, w: U): U[] {
  const found: U[] = [];
  terms(G).forEach((t) => {
    const poles = factors(t).filter(
      (g) => car(g) === symbol(POWER) && nativeInt(caddr(g)) < 0 && Find(g, w) && linear(cadr(g), w)
    );
    const rest = poles.reduce(divide, t);
    poles.forEach((g) => {
      const [a, b] = linear(cadr(g), w);
      const at = negate(divide(b, a));
      if (
        kinks(rest, w).some((u) => isZeroAtomOrTensor(simplify(Eval(subst(u, w, at))))) &&
        !found.some((p) => isZeroAtomOrTensor(simplify(subtract(p, at))))
      ) {
        found.push(at);
      }
    });
  });
  return found;
}

// h(w)*dirac(a*w+b) = h(-b/a)*dirac(a*w+b)
function settleImpulses(F: U, w: U): U {
  return sum(
    terms(F).map((t) => {
      const impulse = factors(t).find((g) => isfn(g, DIRAC) && linear(cadr(g), w));
      const h = impulse && divide(t, impulse);
      if (!impulse || !Find(h, w)) {
        return t;
      }
      const [a, b] = linear(cadr(impulse), w);
      return multiply(Eval(subst(h, w, negate(divide(b, a)))), impulse);
    })
  );
}

function single(g: U, x: U, w: U): U | null {
  if (xPower(g, x) > 0 || frequency(g, x) || isfn(g, SIN) || isfn(g, COS)) {
    return productRule([g], x, w);
  }

  if (car(g) === symbol(DERIVATIVE) && caddr(g) === x && cadddr(g) === symbol(NIL)) {
    // g' -> i w G(w)
    return multiply(multiply(i(), w), fourier(cadr(g), x, w));
  }

  if (isexp(g)) {
    // exp(-A x^2 + B x + C), A > 0 -> sqrt(pi/A) exp(C + (B - i w)^2/(4 A)),
    // B may be complex: shift and modulation at once
    const d1 = derivative(caddr(g), x);
    const d2 = derivative(d1, x);
    const A = divide(d2, integer(-2));
    if (Find(d2, x) || isPositive(A) !== true) {
      return null;
    }
    const at0 = (p: U) => Eval(subst(p, x, Constants.zero));
    const B = subtract(at0(d1), multiply(i(), w));
    return multiply(
      power(divide(pi(), A), rational(1, 2)),
      exponential(add(at0(caddr(g)), divide(multiply(B, B), multiply(integer(4), A))))
    );
  }

  const inner = [ARCTAN, TANH, ERF].some((name) => isfn(g, name)) && linear(cadr(g), x);
  if (inner && inner.every((p) => isReal(p) === true)) {
    // odd about its real zero: no impulse at w = 0, so G is the transform of g'
    // over i w
    const G = fourier(derivative(g, x), x, w);
    return failed(G) ? null : divide(G, multiply(i(), w));
  }

  if (car(g) === symbol(POWER) && [COSH, SINH, ABS].some((name) => isfn(cadr(g), name))) {
    return powerOfFunction(car(cadr(g)), cadr(cadr(g)), caddr(g), x, w);
  }

  if (car(g) === symbol(POWER) && nativeInt(caddr(g)) < 0) {
    return reciprocal(cadr(g), -nativeInt(caddr(g)), x, w);
  }

  const lin = (isfn(g, DIRAC) || isfn(g, SGN)) && linear(cadr(g), x);
  if (!lin || isReal(lin[0]) !== true) {
    return null;
  }
  // g(a x + c) = g(a (x - x0)) -> exp(-i w x0) ...
  const [a, c] = lin;
  const shift = exponential(divide(multiply(multiply(i(), w), c), a));
  if (isfn(g, DIRAC)) {
    return divide(shift, call(ABS, a));
  }
  // sgn(x) -> 2/(i w), sgn(a x) = sgn(a) sgn(x)
  const s = sign3(a);
  return s ? multiply(multiply(integer(s), shift), divide(integer(2), multiply(i(), w))) : null;
}

// f(a x + c)^e: 1/cosh, 1/cosh^2, 1/sinh (principal value) and abs^e for
// -1 < e < 0
function powerOfFunction(f: U, arg: U, e: U, x: U, w: U): U | null {
  const lin = linear(arg, x);
  if (!lin || !sign3(lin[0]) || isReal(lin[1]) !== true) {
    return null;
  }
  const [a, c] = lin;
  const v = divide(w, a);
  const u = divide(multiply(pi(), v), integer(2));
  const n = nativeInt(e);
  let F: U;
  if (f === symbol(COSH) && n === -1) {
    F = divide(pi(), call(COSH, u));
  } else if (f === symbol(COSH) && n === -2) {
    F = divide(multiply(pi(), v), call(SINH, u));
  } else if (f === symbol(SINH) && n === -1) {
    F = negate(multiply(multiply(i(), pi()), call(TANH, u)));
  } else if (f === symbol(ABS) && sign3(e) === -1 && sign3(add(e, Constants.one)) === 1) {
    const p = add(e, Constants.one);
    const k = multiply(integer(-2), call(SIN, divide(multiply(pi(), e), integer(2))));
    F = divide(multiply(k, gamma(p)), power(call(ABS, v), p));
  } else {
    return null;
  }
  return divide(multiply(F, exponential(multiply(multiply(i(), v), c))), call(ABS, a));
}

// 1/base^n with a polynomial base
function reciprocal(base: U, n: number, x: U, w: U): U | null {
  const at0 = (p: U) => Eval(subst(p, x, Constants.zero));
  const d1 = derivative(base, x);
  const d2 = derivative(d1, x);
  if (Find(d2, x)) {
    return n === 1 ? biquadratic(base, x, w) : biquadraticPower(base, n, x, w);
  }
  if (isZeroAtomOrTensor(d2)) {
    // 1/(x - x0) -> -i pi sgn(w) exp(-i w x0) for a real x0 (principal
    // value), 2 pi i exp(-i w x0) heaviside(-w) for x0 above the real axis,
    // -2 pi i exp(-i w x0) heaviside(w) below; the n-th power is the
    // (n-1)-th derivative: times (-i w)^(n-1)/(n-1)!
    const x0 = negate(divide(at0(base), d1));
    const side = sign3(imag(x0));
    if (side === undefined || (side === 0 && isReal(x0) !== true)) {
      return null;
    }
    const F =
      side === 0
        ? multiply(negate(multiply(i(), pi())), call(SGN, w))
        : multiply(
            multiply(integer(2 * side), multiply(i(), pi())),
            call('heaviside', multiply(integer(-side), w))
          );
    return divide(
      multiply(
        multiply(F, exponential(negate(multiply(multiply(i(), w), x0)))),
        power(negate(multiply(i(), w)), integer(n - 1))
      ),
      multiply(factorial(integer(n - 1)), power(d1, integer(n)))
    );
  }
  // b2 ((x - h)^2 + r^2) -> pi/(b2 r) exp(-r abs(w)) exp(-i w h), r^2 > 0
  const b2 = divide(d2, integer(2));
  const h = negate(divide(at0(d1), d2));
  const r2 = subtract(divide(at0(base), b2), multiply(h, h));
  if (isPositive(r2) === true && isReal(h) === true) {
    const transform = (c: U) => {
      const r = power(c, rational(1, 2));
      return multiply(
        divide(pi(), multiply(power(b2, integer(n)), r)),
        exponential(subtract(negate(multiply(r, call(ABS, w))), multiply(multiply(i(), w), h)))
      );
    };
    if (n === 1) {
      return transform(r2);
    }
    // d/dc (u^2 + c)^(-k) = -k (u^2 + c)^(-k-1)
    const c = usr_symbol('$c');
    let F = transform(c);
    for (let k = 1; k < n; k++) {
      F = divide(derivative(F, c), integer(-k));
    }
    return Eval(subst(F, c, r2));
  }
  // any other quadratic b2 (x - r1)(x - r2), also with complex coefficients:
  // 1/((x - r1)(x - r2)) = (1/(x - r1) - 1/(x - r2))/(r1 - r2)
  if (n !== 1) {
    return null;
  }
  const pole = (r: U, order: number) => reciprocal(subtract(x, r), order, x, w);
  const q = power(negate(r2), rational(1, 2));
  if (isZeroAtomOrTensor(q)) {
    const F = pole(h, 2);
    return F && divide(F, b2);
  }
  const [F1, F2] = [pole(add(h, q), 1), pole(subtract(h, q), 1)];
  return F1 && F2 && divide(subtract(F1, F2), multiply(multiply(integer(2), q), b2));
}

// 1/(c (x^4 + p x^2 + q2))^n, n > 1, real and even
function biquadraticPower(base: U, n: number, x: U, w: U): U | null {
  const [c0, c1, c2, c3, c] = ispolyexpandedform(base, x) ? coeff(base, x) : [];
  if (!c || coeff(base, x).length !== 5 || ![c1, c3].every(isZeroAtomOrTensor)) {
    return null;
  }
  const v = call(ABS, w);
  const damped = (r: U) => exponential(negate(multiply(r, v)));
  const over = (u: U, value: U) => {
    const r = power(u, rational(1, 2));
    return isPositive(value) === true ? divide(multiply(pi(), damped(r)), r) : null;
  };
  // the zeros +-m/2 +- i r
  const joined = (q: U, m: U, r: U) => {
    const arg = divide(multiply(m, v), integer(2));
    const wave = add(divide(call(COS, arg), multiply(integer(2), r)), divide(call(SIN, arg), m));
    return divide(multiply(multiply(pi(), damped(r)), wave), q);
  };
  const F = quarticPower(divide(c2, c), divide(c0, c), n, over, joined);
  return F && divide(F, power(c, integer(n)));
}

// 1/(c (x^4 + p x^2 + q2)): with d^2 = p^2 - 4 q2 > 0 as
// (1/(x^2 + (p-d)/2) - 1/(x^2 + (p+d)/2))/(d c), else (x^4 + 1) with
// q^2 = q2, s^2 = 2 q - p as ((x + s)/(x^2 + s x + q) - (x - s)/(x^2 - s x + q))/(2 q s c)
function biquadratic(base: U, x: U, w: U): U | null {
  const [c0, c1, c2, c3, c] = coeff(base, x);
  if (!c || Find(c, x) || coeff(base, x).length !== 5 || ![c1, c3].every(isZeroAtomOrTensor)) {
    return null;
  }
  const [p, q2] = [divide(c2, c), divide(c0, c)];
  const square = multiply(x, x);
  const d2 = subtract(multiply(p, p), multiply(integer(4), q2));
  if (isPositive(d2) === true) {
    const d = power(d2, rational(1, 2));
    const [F1, F2] = [subtract(p, d), add(p, d)].map((r) => reciprocal(add(square, divide(r, integer(2))), 1, x, w));
    return F1 && F2 && divide(subtract(F1, F2), multiply(d, c));
  }
  if (isPositive(q2) !== true) {
    return null;
  }
  const q = power(q2, rational(1, 2));
  const s2 = subtract(multiply(integer(2), q), p);
  if (isPositive(s2) !== true) {
    return null;
  }
  const s = power(s2, rational(1, 2));
  const part = (t: U) => {
    const F = reciprocal(add(add(square, multiply(t, x)), q), 1, x, w);
    return F && add(multiply(i(), settleImpulses(derivative(F, w), w)), multiply(t, F));
  };
  const [F1, F2] = [part(s), part(negate(s))];
  return F1 && F2 && divide(subtract(F1, F2), multiply(multiply(integer(2), multiply(q, s)), c));
}

// exponential decay for t -> inf: every term has a factor exp(B t + C) with
// Re B < 0 next to powers of t and sin/cos of real linear arguments
function decays(f: U, t: U): boolean {
  return terms(f).every((g) => {
    const dep = factors(g).filter((h) => Find(h, t));
    const damped = dep.some((h) => {
      const lin = isexp(h) ? linear(caddr(h), t) : null;
      return lin !== null && isNegative(real(lin[0])) === true;
    });
    return (
      damped &&
      dep.every((h) => {
        const lin = isexp(h) || isfn(h, SIN) || isfn(h, COS) ? linear(isexp(h) ? caddr(h) : cadr(h), t) : null;
        return xPower(h, t) > 0 || (lin !== null && (isexp(h) || isReal(lin[0]) === true));
      })
    );
  });
}

// The integral piece by piece between the kinks of abs and sgn: defint on a
// finite piece, the laplace transform at s = +-i w on a decaying infinite one.
function piecewise(f: U, x: U, w: U): U | null {
  const ps = pieces(f, x, minusInf(), symbol(INF));
  if (ps === null) {
    return null;
  }
  const s = usr_symbol('$s');
  const iw = multiply(i(), w);
  let total: U = Constants.zero;
  // the infinite pieces: 1/(1+i w) + 1/(1-i w) only becomes 2/(1+w^2) over the
  // common denominator
  const tails: { L: U; at: (q: U) => U; shift: U }[] = [];
  for (const p of ps) {
    if (isZeroAtomOrTensor(p.f)) {
      continue;
    }
    if (isMinusInf(p.lo) || isInf(p.hi)) {
      if (isMinusInf(p.lo) && isInf(p.hi)) {
        return null;
      }
      // x = lo + t, or x = hi - t: exp(-i w lo) L(i w), exp(-i w hi) L(-i w)
      const up = isInf(p.hi);
      const from = up ? p.lo : p.hi;
      const g = Eval(subst(p.f, x, up ? add(from, x) : subtract(from, x)));
      if (!decays(g, x)) {
        return null;
      }
      const L = laplace(g, x, s);
      if (Find(L, symbol(LAPLACE))) {
        return null;
      }
      const at = (q: U) => Eval(subst(q, s, up ? iw : negate(iw)));
      tails.push({ L, at, shift: exponential(negate(multiply(iw, from))) });
      continue;
    }
    const re = integrate(multiply(p.f, call(COS, multiply(w, x))), x, p.lo, p.hi);
    const im = re && integrate(multiply(p.f, call(SIN, multiply(w, x))), x, p.lo, p.hi);
    const part = im
      ? subtract(re, multiply(i(), im))
      : integrate(multiply(p.f, exponential(negate(multiply(iw, x)))), x, p.lo, p.hi, true);
    if (part === null) {
      return null;
    }
    total = add(total, im ? part : toTrig(part, w, false));
  }
  // many terms with parameters: coefficients of hundreds of digits
  if (tails.length === 2 && !tails.some(({ L }) => terms(L).length > 2 && guessSymbol(subst(L, s, Constants.one)))) {
    const [[n1, d1], [n2, d2]] = tails.map(({ L, at, shift }) => {
      const G = rationalize(L);
      return [multiply(shift, at(numerator(G))), at(denominator(G))];
    });
    return add(total, simplify(divide(add(multiply(n1, d2), multiply(n2, d1)), multiply(d1, d2))));
  }
  return add(total, sum(tails.map(({ L, at, shift }) => multiply(shift, at(L)))));
}
