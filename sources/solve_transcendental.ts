import bigInt from 'big-integer';
import {
  ABS,
  ARCCOS,
  ARCCOSH,
  ARCSIN,
  ARCSINH,
  ARCTAN,
  ARCTANH,
  caddr,
  cadr,
  car,
  Constants,
  COS,
  COSH,
  E,
  isadd,
  iscons,
  isdouble,
  ismultiply,
  ispower,
  isrational,
  issymbol,
  LOG,
  MOD,
  Num,
  POWER,
  SIN,
  SINH,
  TAN,
  TANH,
  U,
  YYE
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { stop } from '../runtime/run';
import { symbol, usr_symbol } from '../runtime/symbol';
import { absval } from './abs';
import { hasSymbol, isNegative, isPositive, withSign } from './assume';
import { add, add_all, subtract } from './add';
import { double, integer, rational } from './bignum';
import { coeff } from './coeff';
import { denominator } from './denominator';
import { imag } from './imag';
import { derivative } from './derivative';
import { Eval } from './eval';
import { factorpoly } from './factorpoly';
import { zzfloat } from './float';
import { hasTrig, steps } from './fourier';
import { gcd } from './gcd';
import {
  iscomplexnumberdouble,
  isinteger,
  isnegativenumber,
  isone,
  ispolyexpandedform,
  isZeroAtomOrTensor
} from './is';
import { makeList } from './list';
import { equal, exponential, yyexpand } from './misc';
import { modAsFloor } from './mod';
import { divide, multiply, multiply_all, negate } from './multiply';
import { numerator } from './numerator';
import { extremaBranches, hasExtremum, hasPiecewise, openCondition, piecesOfLine, resolvePiecewiseAll } from './piecewise';
import { power } from './power';
import { divpoly } from './quotient';
import { rationalize } from './rationalize';
import { rootsList } from './roots';
import { simplify } from './simplify';
import { zerosBetween } from './solve_inequality';
import { stepCuts, stepPeriod } from './solve_steps';
import { subst } from './subst';

// Equations that are not polynomial in x: the expression is written as a
// polynomial (or rational function) in one "kernel" such as exp(x), log(x),
// sin(x), sqrt(x) or abs(x), the kernel is solved for, and the kernel
// equation kernel(x) = c is inverted into a smaller equation that is solved
// recursively. Every candidate is checked in the equation it came from, which
// drops the extraneous roots that squaring, abs and log domains produce.
//
// Trig equations give the principal solutions, or with solve(eq, x, n) the
// periodic families in the integer n, see solveWithFamily and tidySolutions.

type Kind =
  | 'exp'
  | 'log'
  | 'sin'
  | 'cos'
  | 'tan'
  | 'arcsin'
  | 'arccos'
  | 'arctan'
  | 'sinh'
  | 'cosh'
  | 'tanh'
  | 'arcsinh'
  | 'arccosh'
  | 'arctanh'
  | 'abs'
  | 'lambertw'
  | 'radical'
  | 'other';

const MAX_DEPTH = 6;

// the integer symbol of solve(eq, x, n): sin and cos solutions get
// + 2*pi*n, tan solutions + pi*n. Module state, set by solveWithFamily only.
// n is an integer while the equation is solved, so that holds() can see
// sin(pi+2*n*pi) = 0 and drop a family at which a denominator vanishes.
let family: U | undefined;

export function solveWithFamily(E: U, x: U, n: U | undefined): U[] {
  if (n === undefined) {
    return solveEquation(E, x);
  }
  const outer = family;
  family = n;
  try {
    return withSign(n, 'integer', () => solveEquation(E, x));
  } finally {
    family = outer;
  }
}

function periodic(angle: U, period: U): U {
  return family === undefined ? angle : add(angle, multiply(period, family));
}

// All solutions of E = 0 in x that hold in E itself, unsorted, no duplicates
// removed. Throws when the equation has a shape it cannot handle.
export function solveEquation(E: U, x: U, depth = 0): U[] {
  if (!Find(E, x)) {
    if (isZeroAtomOrTensor(simplify(E))) {
      stop('solve: infinitely many solutions');
    }
    return [];
  }
  if (ispolyexpandedform(E, x)) {
    return exactRoots(E, x);
  }
  if (depth > MAX_DEPTH) {
    cannot(x);
  }
  // deeper the equation may have been multiplied by a denominator
  const bySteps = depth === 0 && isResidueEquation(E, x) ? residues(E, x) : solveWithSteps(E, x);
  if (bySteps !== undefined) {
    return bySteps;
  }
  if (hasExtremum(E, x) && !hasPiecewise(E)) {
    return solveCases(E, x, depth) || solveExtrema(E, x, depth);
  }
  const factors = factorsWith(E, x);
  if (factors.length > 1) {
    return factors
      .reduce<U[]>((acc, f) => acc.concat(solveEquation(f, x, depth + 1)), [])
      .filter((c) => holds(E, x, c) && factors.every((f) => isFiniteAt(f, x, c)));
  }
  const byCases = solveCases(E, x, depth);
  if (byCases !== undefined) {
    return byCases;
  }
  const R = rationalize(E);
  const candidates = isone(denominator(R))
    ? solveInKernel(E, x, depth)
    : solveEquation(numerator(R), x, depth + 1);
  return candidates.filter((c) => holds(E, x, c));
}

// piecewise, abs, sgn, min and max: the equation of the case that holds on each piece
// of the line, and the solutions that hold in E itself. The break points are
// candidates, too: piecewise(5,x==2,x) = 5. Without break points on the line
// (a parameter) every branch of a piecewise is tried everywhere. undefined
// when the kernels of E have to do: abs(x-a), abs(sin(x)). Where E vanishes on
// a whole piece it stops, or with `beside` gives the other solutions.
export function solveCases(E: U, x: U, depth: number, beside = false): U[] | undefined {
  const own = hasPiecewise(E);
  if (!own && hasTrig(E, x)) {
    return undefined;
  }
  const line = piecesOfLine(E, x);
  if (!line && !own) {
    return undefined;
  }
  const pieces = line
    ? line.pieces
    : [{ lo: NaN, hi: NaN, forms: (resolvePiecewiseAll(E, () => undefined) || cannot(x)).map(Eval) }];
  const candidates: U[] = line ? [...line.cuts] : [];
  for (const { lo, hi, forms } of pieces) {
    for (const f of forms) {
      if (isZeroAtomOrTensor(simplify(f))) {
        if (beside && forms.length === 1) {
          continue;
        }
        return line && forms.length === 1 ? stop('solve: infinitely many solutions') : cannot(x);
      }
      if (Find(f, x)) {
        candidates.push(...(line && (hasTrig(f, x) || stepPeriod(modAsFloor(f, x), x)) ? trigZeros(f, x, lo, hi) : solveEquation(f, x, depth + 1)));
      }
    }
  }
  return candidates.filter(
    (c) => (isdouble(zzfloat(c)) || hasSymbol(c)) && holds(E, x, c) && isDecided(E, x, c)
  );
}

// holds() keeps what it cannot decide. A number must be a solution for every
// value of the parameters, abs(0) = a is none, and a solution that depends on
// a condition (4 in piecewise(x,x<a,x^2) = 4) is not returned without it.
function isDecided(E: U, x: U, c: U): boolean {
  const v = Eval(subst(E, x, c));
  const open = openCondition(v);
  if (open) {
    stop(`solve: the solution ${x}=${c} depends on ${open}`);
  }
  return hasSymbol(c) || !hasSymbol(v) || isZeroAtomOrTensor(simplify(v));
}

// all zeros on a piece of the line, not those of one period
function trigZeros(f: U, x: U, lo: number, hi: number): U[] {
  if (Number.isFinite(lo) && Number.isFinite(hi)) {
    return zerosBetween(f, x, double(lo), double(hi)) || cannot(x);
  }
  const n = usr_symbol('n of the period');
  const sols = solveWithFamily(f, x, n);
  if (sols.some((s) => Find(s, n) && !notReal(s))) {
    stop('solve: infinitely many solutions');
  }
  return sols;
}

// max(x,1) = 2: every argument in place of the max, x = 2 and 1 = 2, and the
// solutions that hold in E itself
function solveExtrema(E: U, x: U, depth: number): U[] {
  const b = extremaBranches(E, x);
  // x-floor(x) as a branch has solutions in every period
  if (!b || steps(modAsFloor(E, x), x).length) {
    return cannot(x);
  }
  const isZero = (f: U) => isZeroAtomOrTensor(simplify(f));
  if (b.forms.some(isZero) && vanishesOnInterval(E, x, b.differences, depth)) {
    stop('solve: infinitely many solutions');
  }
  return b.forms
    .filter((f) => Find(f, x) && !isZero(f))
    .reduce<U[]>((acc, f) => acc.concat(solveEquation(f, x, depth + 1)), [])
    .filter((c) => (isdouble(zzfloat(c)) || hasSymbol(c)) && holds(E, x, c));
}

// Is E zero between two neighbouring zeros of the differences, where the same
// argument of every max wins? max(x,x^2) = x holds from 0 to 1.
function vanishesOnInterval(E: U, x: U, differences: U[], depth: number): boolean {
  const cuts: number[] = [];
  for (const d of differences) {
    for (const s of solveEquation(d, x, depth + 1)) {
      const v = toNumber(s);
      if (!Number.isNaN(v)) {
        cuts.push(v);
      } else if (!notReal(s)) {
        return true; // a parameter: for some of its values
      }
    }
  }
  cuts.sort((a, b) => a - b);
  const inside = cuts.length
    ? [cuts[0] - 1, ...cuts.slice(1).map((c, i) => (c + cuts[i]) / 2), cuts[cuts.length - 1] + 1]
    : [1];
  return inside.some((v) => holds(E, x, double(v)));
}

function cannot(x: U): never {
  return stop(`solve: cannot solve the equation for ${x}, try nsolve`);
}

// x*log(x) evaluates to 0 at 0, where log(x) has no value
function isFiniteAt(p: U, x: U, c: U): boolean {
  const infinite = (q: U): boolean =>
    isdouble(q) ? !Number.isFinite(q.d) : iscons(q) && q.tail().some(infinite);
  return !infinite(zzfloat(Eval(subst(p, x, c))));
}

// The factors of E that contain x, each with solutions of its own: (x-1)*exp(x)
// or the expanded x*sin(x)-sin(x). Solving for the kernel alone would lose x = 1.
function factorsWith(E: U, x: U): U[] {
  const split = (p: U): U[] =>
    ismultiply(p)
      ? p.tail().reduce<U[]>((acc, f) => acc.concat(split(f)), [])
      : ispower(p) && isrational(caddr(p)) && isPositive(caddr(p))
      ? split(cadr(p))
      : Find(p, x)
      ? [p]
      : [];
  const direct = split(E);
  if (direct.length !== 1 || !isadd(E)) {
    return direct;
  }
  const ks = kernels(E, x);
  const us = ks.map((_, i) => usr_symbol('solve_u' + i));
  const Eu = ks.reduce((acc, k, i) => subst(acc, k, us[i]), E);
  if (!Find(Eu, x) && new Set(ks.map((k) => kind(k, x))).size < 2) {
    return direct;
  }
  if (![x, ...us].every((v) => !Find(Eu, v) || ispolyexpandedform(Eu, v))) {
    return direct;
  }
  return split(us.reduce((acc, u, i) => subst(acc, u, ks[i]), factorpoly(Eu, us[0])));
}

// The maximal subexpressions of p containing x that are not sums, products
// or integer powers, i.e. what has to be inverted to reach x.
export function kernels(p: U, x: U, acc: U[] = []): U[] {
  if (!Find(p, x) || equal(p, x)) {
    return acc;
  }
  if (isadd(p) || ismultiply(p)) {
    p.tail().forEach((el) => kernels(el, x, acc));
  } else if (ispower(p) && !Find(caddr(p), x) && isinteger(caddr(p))) {
    kernels(cadr(p), x, acc);
  } else if (!acc.some((k) => equal(k, p))) {
    acc.push(p);
  }
  return acc;
}

function kind(k: U, x: U): Kind {
  if (ispower(k)) {
    if (Find(caddr(k), x)) {
      return Find(cadr(k), x) ? 'other' : 'exp';
    }
    return isrational(caddr(k)) ? 'radical' : 'other';
  }
  const fns: { [name: string]: Kind } = {
    [LOG]: 'log',
    [SIN]: 'sin',
    [COS]: 'cos',
    [TAN]: 'tan',
    [ARCSIN]: 'arcsin',
    [ARCCOS]: 'arccos',
    [ARCTAN]: 'arctan',
    [SINH]: 'sinh',
    [COSH]: 'cosh',
    [TANH]: 'tanh',
    [ARCSINH]: 'arcsinh',
    [ARCCOSH]: 'arccosh',
    [ARCTANH]: 'arctanh',
    [ABS]: 'abs',
    lambertw: 'lambertw'
  };
  const f = car(k);
  const name = issymbol(f) ? f.printname : '';
  // abs inside abs: abs(abs(x)-a) = 1 is solved from the outside
  return fns[name] && (fns[name] === 'abs' || !Find(cadr(k), f)) ? fns[name] : 'other';
}

function solveInKernel(E: U, x: U, depth: number): U[] {
  const ks = kernels(E, x);
  const kinds = ks.map((k) => kind(k, x));
  const lambert = lambertForm(E, ks, kinds, x);
  if (lambert !== undefined) {
    return lambert;
  }
  if (kinds.includes('other')) {
    cannot(x);
  }
  const u = usr_symbol('solve_u');

  // several hyperbolic functions, or one next to exp(x): all as exp
  if (ks.length > 1 && kinds.some(isHyperbolic)) {
    const inExp = ks.reduce((acc, k, i) => (isHyperbolic(kinds[i]) ? subst(acc, k, asExp(k)) : acc), E);
    return solveEquation(Eval(inExp), x, depth + 1).filter((s) => !notReal(s));
  }
  if (kinds.every((k) => k === 'exp')) {
    let common: [U, U];
    try {
      common = commonExponential(E, ks, x, u);
    } catch (e) {
      // exponents such as 1-x and x: the constant parts as factors
      const split = splitExponents(E, ks, x);
      if (split !== undefined) {
        return viaKernel(split[1], u, split[0], x, depth);
      }
      // bases that are no powers of one another: 2^x = 5*3^x
      const L = logsOfBothSides(E, x);
      if (L === undefined) {
        throw e;
      }
      return solveEquation(L, x, depth + 1);
    }
    return viaKernel(common[1], u, common[0], x, depth);
  }
  if (ks.length === 1) {
    return viaKernel(subst(E, ks[0], u), u, ks[0], x, depth);
  }
  if (kinds.every((k) => k === 'log')) {
    return solveEquation(combineLogs(E, ks, x), x, depth + 1);
  }
  if (ks.length === 2 && kinds.includes('sin') && kinds.includes('cos')) {
    const shifted = shiftedCosine(E, ks, kinds, x, depth);
    if (shifted !== undefined) {
      return shifted;
    }
    const rewritten = pythagorean(E, ks, kinds, x) || asTangent(E, ks, kinds, x);
    if (rewritten !== undefined) {
      return solveEquation(rewritten, x, depth + 1);
    }
  }
  if (kinds.every((k) => k === 'sin' || k === 'cos' || k === 'tan')) {
    return equalAngles(E, ks, kinds, x, depth) || onUnitCircle(E, ks, kinds, x, depth) || cannot(x);
  }
  // several kernels: isolate a radical or abs, the rest stays on the other
  // side and is handled by the recursive call
  const i = kinds.findIndex((k) => k === 'radical' || k === 'abs');
  if (i < 0) {
    cannot(x);
  }
  return viaKernel(subst(E, ks[i], u), u, ks[i], x, depth);
}

const MAX_RESIDUES = 10000;

// Only integers, also as the remainder, and x only inside of mod(g,m), g a
// polynomial: taken as number theory, see residues. Anything else with mod is solved over the reals.
export function isResidueEquation(E: U, x: U): boolean {
  const integers = (p: U): boolean => p === x || isinteger(p) || (iscons(p) && p.tail().every(integers));
  const ks = kernels(E, x);
  const rest = ks.reduce((acc, k) => subst(acc, k, Constants.zero), E);
  const u = usr_symbol('solve_u');
  return (
    Find(E, symbol(MOD)) &&
    integers(E) &&
    !Find(rest, x) &&
    ks.every((k) => car(k) === symbol(MOD) && isinteger(caddr(k)) && ispolyexpandedform(cadr(k), x)) &&
    // 3*mod(x,2) = 1
    (ks.length > 1 || exactRoots(subst(E, ks[0], u), u).every(isinteger))
  );
}

// E = 0 with floor, ceiling, round or mod of x, see stepCuts: the solutions
// of one period, or all of them. undefined for any other shape.
function solveWithSteps(equation: U, x: U): U[] | undefined {
  const E = modAsFloor(equation, x);
  const found = stepCuts(E, x);
  if (!found) {
    return undefined;
  }
  if (found.isFlat) {
    return stop('solve: infinitely many solutions');
  }
  const { period } = found;
  const end = period ? toNumber(period) - 1e-9 : Infinity;
  const solutions = [...found.zeros, ...found.jumps].filter((c) => toNumber(c) < end && holds(E, x, c));
  return period ? solutions.map((c) => periodic(c, period)) : solutions;
}

// E with x only inside of mod(g,m), g a polynomial with integer coefficients:
// the integers x, as in number theory, also for mod(2*x,3) = 1 where x = 1/2
// is a solution as well. Every residue of the common modulus is tried.
function residues(E: U, x: U): U[] {
  const ks = kernels(E, x);
  const L = ks.reduce((l, k) => bigInt.lcm(l, (caddr(k) as Num).a), bigInt.one);
  if (L.greater(MAX_RESIDUES)) {
    return stop('solve: the modulus is too large');
  }
  const out: U[] = [];
  for (let r = 0; r < L.toJSNumber(); r++) {
    if (isZeroAtomOrTensor(Eval(subst(E, x, integer(r))))) {
      out.push(periodic(integer(r), integer(L.toJSNumber())));
    }
  }
  return out;
}

const isHyperbolic = (k: Kind) => k === 'sinh' || k === 'cosh' || k === 'tanh';

function asExp(k: U): U {
  const [p, m] = [exponential(cadr(k)), exponential(negate(cadr(k)))];
  const [s, c] = [subtract(p, m), add(p, m)];
  return car(k) === symbol(TANH)
    ? divide(s, c)
    : divide(car(k) === symbol(SINH) ? s : c, integer(2));
}

// Equations that need the Lambert W function, W(z)*exp(W(z)) = z. With L and
// M linear in x:
//   L*b^M + c = 0, b^M + L = 0      L*b^M = -c, L*b^(-M) = -1
//   a*log(L) + M = 0                L*exp(M/a) = 1
//   alpha*x*log(x) + c = 0          x = exp(W(-c/alpha))
//   a*x^x + c = 0                   x = exp(W(log(-c/a)))
// undefined for any other shape.
function lambertForm(E: U, ks: U[], kinds: Kind[], x: U): U[] | undefined {
  if (ks.length !== 1) {
    return undefined;
  }
  const k = ks[0];
  const u = usr_symbol('solve_u');
  const Eu = subst(E, k, u);
  const a = derivative(Eu, u);
  const c = Eval(subtract(Eu, multiply(a, u)));
  if (Find(a, u) || Find(c, u) || isZeroAtomOrTensor(a)) {
    return undefined;
  }
  // W0(z), and W-1(z) as well for -1/e < z < 0, where both are real
  const W = (z: U): U[] => {
    const f = zzfloat(z);
    const two = isdouble(f) ? f.d < 0 && f.d > -1 / Math.E : isNegative(z);
    return (two ? [call('lambertw', z, Constants.negOne)] : []).concat([call('lambertw', z)]);
  };
  // [alpha, delta] of p = alpha*x+delta, alpha not 0
  const linear = (p: U): [U, U] | undefined => {
    const alpha = derivative(p, x);
    const delta = Eval(subtract(p, multiply(alpha, x)));
    return Find(alpha, x) || Find(delta, x) || isZeroAtomOrTensor(alpha) ? undefined : [alpha, delta];
  };
  // L*b^M = r: t = x+delta/alpha has t*exp(B*t) = r/alpha*b^(-M(-delta/alpha))
  const product = (L: U, b: U, M: U, r: U): U[] | undefined => {
    const [l, m] = [linear(L), linear(M)];
    if (!l || !m) {
      return undefined;
    }
    // (E is the equation in here, YYE the number e)
    const B = b === symbol(YYE) ? m[0] : multiply(m[0], call(LOG, b));
    const shift = divide(l[1], l[0]);
    const rest = power(b, subtract(multiply(m[0], shift), m[1]));
    return W(multiply(multiply(divide(r, l[0]), rest), B)).map((w) => subtract(divide(w, B), shift));
  };
  if (ispower(k) && equal(cadr(k), x) && equal(caddr(k), x)) {
    return Find(a, x) || Find(c, x)
      ? undefined
      : W(call(LOG, divide(negate(c), a))).map((w) => exponential(w));
  }
  if (kinds[0] === 'exp') {
    return Find(a, x)
      ? Find(c, x) ? undefined : product(a, cadr(k), caddr(k), negate(c))
      : product(c, cadr(k), negate(caddr(k)), negate(a));
  }
  if (kinds[0] === 'log') {
    if (!Find(a, x)) {
      return product(cadr(k), symbol(YYE), divide(c, a), Constants.one);
    }
    const alpha = divide(a, x);
    return !Find(alpha, x) && !Find(c, x) && equal(cadr(k), x)
      ? W(divide(negate(c), alpha)).map((w) => exponential(w))
      : undefined;
  }
  return undefined;
}

// Solves Eu (E with the kernel written as u) for u and inverts the kernel
// for every value found.
function viaKernel(Eu: U, u: U, kernel: U, x: U, depth: number): U[] {
  const P = numerator(rationalize(Eu));
  if (!ispolyexpandedform(P, u)) {
    cannot(x);
  }
  const what = kind(kernel, x);
  const result: U[] = [];
  for (const c of exactRoots(P, u)) {
    if (Find(c, x) && what !== 'radical' && what !== 'abs') {
      cannot(x);
    }
    result.push(...invert(kernel, what, c, x, depth));
  }
  return result;
}

// Solutions of kernel(x) = c: the inverse function applied to c gives one or
// two equations for the argument, which are solved recursively.
function invert(kernel: U, what: Kind, c: U, x: U, depth: number): U[] {
  const g = cadr(kernel);
  let eqs: U[];
  switch (what) {
    case 'exp':
      if (isZeroAtomOrTensor(c)) {
        return [];
      }
      eqs = [subtract(caddr(kernel), logBase(g, c))];
      break;
    case 'log':
      eqs = [subtract(g, exponential(c))];
      break;
    case 'sin': {
      if (notReal(c) || outsideUnitInterval(c)) {
        return [];
      }
      const a = call(ARCSIN, c);
      eqs = distinctAngles(g, [a, subtract(Constants.Pi(), a)]);
      break;
    }
    case 'cos': {
      if (notReal(c) || outsideUnitInterval(c)) {
        return [];
      }
      const a = call(ARCCOS, c);
      eqs = distinctAngles(g, [a, negate(a)]);
      break;
    }
    case 'tan':
      if (notReal(c)) {
        return [];
      }
      eqs = [subtract(g, periodic(call(ARCTAN, c), Constants.Pi()))];
      break;
    case 'arcsin':
      eqs = [subtract(g, call(SIN, c))];
      break;
    case 'arccos':
      eqs = [subtract(g, call(COS, c))];
      break;
    case 'arctan':
      eqs = [subtract(g, call(TAN, c))];
      break;
    case 'sinh':
      if (notReal(c)) {
        return [];
      }
      eqs = [subtract(g, oddCall(ARCSINH, c))];
      break;
    case 'cosh': {
      if (notReal(c) || isNegative(subtract(c, Constants.one))) {
        return [];
      }
      const a = call(ARCCOSH, c);
      eqs = isZeroAtomOrTensor(a) ? [g] : [subtract(g, a), add(g, a)];
      break;
    }
    case 'tanh':
      // 1-c^2 <= 0
      if (notReal(c) || isPositive(subtract(Constants.one, power(c, integer(2)))) === false) {
        return [];
      }
      eqs = [subtract(g, oddCall(ARCTANH, c))];
      break;
    case 'arcsinh':
      eqs = [subtract(g, call(SINH, c))];
      break;
    case 'arccosh':
      eqs = [subtract(g, call(COSH, c))];
      break;
    case 'arctanh':
      eqs = [subtract(g, call(TANH, c))];
      break;
    case 'lambertw':
      // W(g) = c  <=>  g = c*exp(c)
      eqs = [subtract(g, multiply(c, exponential(c)))];
      break;
    case 'abs':
      if (isnegativenumber(c)) {
        return [];
      }
      eqs = [add(g, c), subtract(g, c)];
      break;
    case 'radical': {
      const e = caddr(kernel) as Num;
      if (!Find(c, x) && isPositive(c)) {
        eqs = principalRoots(c, e).map((r) => subtract(g, r));
        break;
      }
      // g^1.234567 = a would be taken to the power 10^6
      if (bigInt.max(e.a.abs(), e.b).greater(MAX_RADICAL)) {
        cannot(x);
      }
      const p = integer(e.a.toJSNumber());
      const q = integer(e.b.toJSNumber());
      if (e.b.isEven() && isnegativenumber(c)) {
        return [];
      }
      eqs = [subtract(power(g, p), power(c, q))];
      break;
    }
    default:
      cannot(x);
  }
  return eqs.reduce<U[]>(
    (acc, eq) => acc.concat(solveEquation(yyexpand(eq), x, depth + 1)),
    []
  );
}

const MAX_RADICAL = 100;

// Every z with z^e = c for c > 0 and a rational e, z^e as the principal value
// exp(e*log(z)): c^(1/e)*exp(2*pi*i*k/e) where the angle is below pi. The
// other p-th roots of c^q do not solve z^(p/q) = c.
function principalRoots(c: U, e: Num): U[] {
  const inverse = divide(Constants.one, e);
  const size = power(c, inverse);
  const last = Math.floor(Math.abs(toNumber(e)) / 2);
  if (last > MAX_RADICAL) {
    stop('solve: too many solutions');
  }
  const out = [size];
  for (let k = 1; k <= last; k++) {
    const angle = multiply(multiply(integer(2 * k), inverse), Constants.Pi());
    const [re, im] = [call(COS, angle), multiply(Constants.imaginaryunit, call(SIN, angle))];
    out.push(multiply(size, add(re, im)), multiply(size, subtract(re, im)));
  }
  return out;
}

function call(fn: string, ...args: U[]): U {
  // usr_symbol finds keywords too and creates soft names like lambertw
  return Eval(makeList(usr_symbol(fn), ...args));
}

// f(-2) as -f(2)
function oddCall(fn: string, c: U): U {
  return isnegativenumber(c) ? negate(call(fn, negate(c))) : call(fn, c);
}

// Trig equations are solved over the reals: sin(x) = 2 has no solution, and
// neither has sin(x) = i. Rationals are compared exactly; a radical may float
// to 1.0000000000000002 and still be 1, which must not drop its family.
function outsideUnitInterval(c: U): boolean {
  if (isrational(c)) {
    return c.a.abs().compare(c.b) > 0;
  }
  const f = zzfloat(c);
  return isdouble(f) && Math.abs(f.d) > 1 + 1e-9;
}

function notReal(c: U): boolean {
  const f = zzfloat(c);
  return iscomplexnumberdouble(f) && Math.abs(toNumber(imag(f))) > 1e-9;
}

// roots() of a polynomial whose coefficients hold radicals returns nested
// radicals or Cardano forms even for roots like -1 or 3^(1/2)/2:
// T^2+(1+3^(1/2)/2)*T+3^(1/2)/2 has the root -1/2-1/4*3^(1/2)-1/2*(7/4-3^(1/2))^(1/2),
// which is -1. A root whose float value is close to r or +-sqrt(r) for a small
// rational r is confirmed by exact substitution and divided off, the quotient
// is solved again, and what stays unrecognised is denested by simplify.
export function exactRoots(P: U, u: U): U[] {
  const roots = rootsList(P, u);
  const found: U[] = [];
  let Q = P;
  for (const c of roots) {
    const f = isrational(c) ? NaN : toNumber(c);
    const sign = f < 0 ? Constants.negOne : Constants.one;
    const square = nearRational(f * f);
    const v = [
      nearRational(f),
      square && multiply(sign, power(square, rational(1, 2)))
    ].find(
      (v) =>
        v !== undefined &&
        !found.some((w) => equal(v, w)) &&
        isZeroAtomOrTensor(simplify(Eval(subst(P, u, v))))
    );
    if (v !== undefined) {
      found.push(v);
      Q = divpoly(Q, subtract(u, v), u);
    }
  }
  if (found.length > 0) {
    return found.concat(Find(Q, u) ? exactRoots(Q, u) : []);
  }
  // (real numbers only: a root with parameters in it stays as roots() gave it)
  return roots.map((c) =>
    realForm(!Number.isNaN(toNumber(c)) && hasNestedRadical(c) ? simplify(c) : c)
  );
}

// roots() writes the real root (1/2-1/4*2^(1/2))^(1/2) as
// i*(-1/2+1/4*2^(1/2))^(1/2): a real number that shows i is the root of its
// square, with its sign.
function realForm(c: U): U {
  const f = zzfloat(c);
  if (!isdouble(f) || !Find(c, Constants.imaginaryunit)) {
    return c;
  }
  const root = power(Eval(yyexpand(power(c, integer(2)))), rational(1, 2));
  const r = f.d < 0 ? negate(root) : root;
  return !Find(r, Constants.imaginaryunit) && Math.abs(toNumber(r) - f.d) < 1e-12
    ? r
    : c;
}

// A root inside a root, (7/4-3^(1/2))^(1/2). Only these go through simplify:
// it would also turn the 1/4*6^(1/2)-1/4*2^(1/2) that arcsin knows as
// sin(pi/12) into another form.
function hasNestedRadical(p: U, inside = false): boolean {
  if (!iscons(p)) {
    return false;
  }
  const radical = ispower(p) && isrational(caddr(p)) && !isinteger(caddr(p));
  return (
    (radical && inside) ||
    p.tail().some((q) => hasNestedRadical(q, inside || radical))
  );
}

// The fraction p/q with q <= 1000 next to f (continued fraction), if there
// is one within rounding.
function nearRational(f: number): U | undefined {
  let [p0, q0, p1, q1] = [0, 1, 1, 0];
  let r = f;
  while (Number.isFinite(r) && Math.abs(f) < 1e6) {
    const a = Math.floor(r);
    [p0, q0, p1, q1] = [p1, q1, a * p1 + p0, a * q1 + q0];
    if (q1 > 1000) {
      return undefined;
    }
    if (Math.abs(f - p1 / q1) < 1e-9 * Math.max(1, Math.abs(f))) {
      return rational(p1, q1);
    }
    r = 1 / (r - a);
  }
  return undefined;
}

// g = a for each angle a, dropping angles that differ by a multiple of 2*pi
function distinctAngles(g: U, angles: U[]): U[] {
  const kept: U[] = [];
  for (const a of angles) {
    const same = kept.some((b) => {
      const turns = zzfloat(divide(subtract(a, b), multiply(integer(2), Constants.Pi())));
      return isdouble(turns) && Math.abs(turns.d - Math.round(turns.d)) < 1e-9;
    });
    if (!same) {
      kept.push(a);
    }
  }
  const twoPi = multiply(integer(2), Constants.Pi());
  return kept.map((a) => subtract(g, periodic(a, twoPi)));
}

// log(c)/log(b), as an integer k when b^k = c exactly
function logBase(b: U, c: U): U {
  if (b === symbol(E)) {
    return call(LOG, c);
  }
  if (isrational(b) && isrational(c) && !isnegativenumber(b) && !isnegativenumber(c)) {
    const k = Math.round(Math.log(toNumber(c)) / Math.log(toNumber(b)));
    if (equal(power(b, integer(k)), c)) {
      return integer(k);
    }
  }
  return divide(call(LOG, c), call(LOG, b));
}

function toNumber(p: U): number {
  const f = zzfloat(p);
  return isdouble(f) ? f.d : NaN;
}

// All kernels are b_i^(g_i): finds a base b and exponent h with every kernel
// equal to (b^h)^k_i for integers k_i, and returns [b^h, E in u = b^h].
function commonExponential(E: U, ks: U[], x: U, u: U): [U, U] {
  const bases = ks.map((k) => cadr(k));
  let exponents = ks.map((k) => caddr(k));
  let base = bases[0];
  if (!bases.every((b) => equal(b, base))) {
    // numeric bases that are integer powers of the smallest one
    if (!bases.every((b) => isrational(b) && !isnegativenumber(b))) {
      cannot(x);
    }
    base = bases.reduce((m, b) => (toNumber(b) < toNumber(m) ? b : m));
    exponents = bases.map((b, i) => {
      const k = Math.round(Math.log(toNumber(b)) / Math.log(toNumber(base)));
      if (!equal(power(base, integer(k)), b)) {
        cannot(x);
      }
      return multiply(integer(k), exponents[i]);
    });
  }
  // every exponent is a rational multiple of the first
  // (dividing 1+x by itself would expand to 1/(1+x)+x/(1+x))
  const ratios = exponents.map((g) =>
    equal(g, exponents[0]) ? Constants.one : simplify(divide(g, exponents[0]))
  );
  if (!ratios.every(isrational)) {
    cannot(x);
  }
  const L = (ratios as Num[]).reduce((l, r) => lcm(l, r.b.toJSNumber()), 1);
  const h = divide(exponents[0], integer(L));
  let Eu = E;
  ks.forEach((k, i) => {
    const r = ratios[i] as Num;
    const ki = (r.a.toJSNumber() * L) / r.b.toJSNumber();
    Eu = subst(Eu, k, power(u, integer(ki)));
  });
  return [power(base, h), Eu];
}

// commonExponential after b^(g+c) = b^c*b^g with c free of x. undefined when
// no exponent has such a part, or that does not help.
function splitExponents(E: U, ks: U[], x: U): [U, U] | undefined {
  const constants = ks.map((k) =>
    ispolyexpandedform(caddr(k), x) ? Eval(subst(caddr(k), x, Constants.zero)) : Constants.zero
  );
  if (constants.every(isZeroAtomOrTensor)) {
    return undefined;
  }
  const vs = ks.map((_, i) => usr_symbol('solve_v' + i));
  const bare = ks.map((k, i) => power(cadr(k), subtract(caddr(k), constants[i])));
  const Ev = ks.reduce(
    (acc, k, i) => subst(acc, k, multiply(power(cadr(k), constants[i]), vs[i])),
    E
  );
  try {
    const [base, Eu] = commonExponential(
      vs.reduce((acc, v, i) => subst(acc, v, makeList(symbol(POWER), cadr(bare[i]), caddr(bare[i]))), Ev),
      bare,
      x,
      usr_symbol('solve_u')
    );
    return [base, Eval(Eu)];
  } catch (e) {
    return undefined;
  }
}

// c1*P1 + c2*P2 with P1, P2 products of powers b^g(x): P1/P2 = -c2/c1, and
// as b^g = exp(g*log(b)) the logarithm of it, sum g*log(b) - log(-c2/c1),
// which has the principal solution as 2^x = -3 has. undefined for any
// other shape.
function logsOfBothSides(E: U, x: U): U | undefined {
  if (!isadd(E) || E.tail().length !== 2) {
    return undefined;
  }
  const parts = E.tail().map((t) => {
    const fs = ismultiply(t) ? t.tail() : [t];
    const powers = fs.filter((f) => Find(f, x));
    if (!powers.every((f) => ispower(f) && !Find(cadr(f), x))) {
      return undefined;
    }
    const constant = multiply_all(fs.filter((f) => !Find(f, x)));
    const log = add_all(powers.map((f) => multiply(caddr(f), call(LOG, cadr(f)))));
    return [constant, log];
  });
  if (parts.some((p) => p === undefined)) {
    return undefined;
  }
  const [[c1, log1], [c2, log2]] = parts as U[][];
  return subtract(subtract(log1, log2), call(LOG, divide(negate(c2), c1)));
}

function lcm(a: number, b: number): number {
  const gcd = (p: number, q: number): number => (q === 0 ? p : gcd(q, p % q));
  return (a * b) / gcd(a, b);
}

// E = sum of n_i*log(g_i) + d with integer n_i and d free of x becomes
// prod g_i^n_i = exp(-d), written as a difference with positive powers only.
function combineLogs(E: U, ks: U[], x: U): U {
  const us = ks.map((_, i) => usr_symbol('solve_u' + i));
  let Eu = ks.reduce((acc, k, i) => subst(acc, k, us[i]), E);
  let lhs: U = Constants.one;
  let rhs: U = Constants.one;
  ks.forEach((k, i) => {
    const n = derivative(Eu, us[i]);
    if (!isinteger(n) || us.some((v) => Find(n, v))) {
      cannot(x);
    }
    Eu = subtract(Eu, multiply(n, us[i]));
    if (isnegativenumber(n)) {
      rhs = multiply(rhs, power(cadr(k), negate(n)));
    } else {
      lhs = multiply(lhs, power(cadr(k), n));
    }
  });
  if (Find(Eu, x) || us.some((v) => Find(Eu, v))) {
    cannot(x);
  }
  return yyexpand(subtract(lhs, multiply(rhs, exponential(negate(Eu)))));
}

// sin(g)^2 = 1-cos(g)^2 (or the other way round) when that leaves a single
// kernel, i.e. the replaced function only appears in even powers.
function pythagorean(E: U, ks: U[], kinds: Kind[], x: U): U | undefined {
  const s = ks[kinds.indexOf('sin')];
  const c = ks[kinds.indexOf('cos')];
  if (!equal(cadr(s), cadr(c))) {
    return undefined;
  }
  for (const [from, to] of [
    [s, c],
    [c, s]
  ]) {
    const sq = power(subtract(Constants.one, power(to, integer(2))), rational(1, 2));
    const rewritten = yyexpand(subst(E, from, sq));
    if (kernels(rewritten, x).every((k) => equal(k, to))) {
      return rewritten;
    }
  }
  return undefined;
}

// a*sin(g) + b*cos(g) = 0 with a, b free of x is tan(g) = -b/a
function asTangent(E: U, ks: U[], kinds: Kind[], x: U): U | undefined {
  const s = ks[kinds.indexOf('sin')];
  const c = ks[kinds.indexOf('cos')];
  if (!equal(cadr(s), cadr(c))) {
    return undefined;
  }
  const [us, uc] = [usr_symbol('solve_u0'), usr_symbol('solve_u1')];
  const Eu = subst(subst(E, s, us), c, uc);
  const a = derivative(Eu, us);
  const b = derivative(Eu, uc);
  const rest = Eval(subtract(Eu, add(multiply(a, us), multiply(b, uc))));
  if (
    !isZeroAtomOrTensor(rest) ||
    [a, b].some((p) => Find(p, x) || Find(p, us) || Find(p, uc)) ||
    isZeroAtomOrTensor(a)
  ) {
    return undefined;
  }
  return add(call(TAN, cadr(s)), divide(b, a));
}

// a*sin(g) + b*cos(g) + d = 0 with symbols in a, b or d: with the sign of b
// known R*cos(g-arctan(a/b)) = -d, R = (a^2+b^2)^(1/2), otherwise the
// quadratic equation (d-b)*t^2+2*a*t+(b+d) = 0 for t = tan(g/2).
function shiftedCosine(E: U, ks: U[], kinds: Kind[], x: U, depth: number): U[] | undefined {
  const g = cadr(ks[0]);
  const [us, uc] = [usr_symbol('solve_u0'), usr_symbol('solve_u1')];
  const Eu = subst(subst(E, ks[kinds.indexOf('sin')], us), ks[kinds.indexOf('cos')], uc);
  let [a, b] = [derivative(Eu, us), derivative(Eu, uc)];
  let d = Eval(subtract(Eu, add(multiply(a, us), multiply(b, uc))));
  if (
    !equal(g, cadr(ks[1])) ||
    isZeroAtomOrTensor(d) ||
    [a, b, d].some((p) => [x, us, uc].some((v) => Find(p, v))) ||
    ![a, b, d].some(hasSymbol)
  ) {
    return undefined;
  }
  if (isNegative(b)) {
    [a, b, d] = [a, b, d].map(negate);
  }
  const R2 = add(power(a, integer(2)), power(b, integer(2)));
  let angles: U[];
  if (isPositive(b)) {
    const phi = call(ARCTAN, divide(a, b));
    const c = divide(negate(d), power(R2, rational(1, 2)));
    if (notReal(c) || outsideUnitInterval(c)) {
      return [];
    }
    angles = [1, -1].map((s) => add(phi, multiply(integer(s), call(ARCCOS, c))));
  } else {
    const root = power(yyexpand(subtract(R2, power(d, integer(2)))), rational(1, 2));
    angles = [1, -1].map((s) =>
      multiply(
        integer(2),
        call(ARCTAN, divide(add(a, multiply(integer(s), root)), subtract(b, d)))
      )
    );
  }
  return distinctAngles(g, angles).reduce<U[]>(
    (acc, eq) => acc.concat(solveEquation(yyexpand(eq), x, depth + 1)),
    []
  );
}

// Every g is an integer multiple of one angle t: [t, the integers], or
// undefined when the ratios are not rational.
function commonAngle(gs: U[]): [U, number[]] | undefined {
  const ratios = gs.map((g) => (equal(g, gs[0]) ? Constants.one : simplify(divide(g, gs[0]))));
  if (!ratios.every(isrational)) {
    return undefined;
  }
  const L = (ratios as Num[]).reduce((l, r) => lcm(l, r.b.toJSNumber()), 1);
  const ks = (ratios as Num[]).map((r) => (r.a.toJSNumber() * L) / r.b.toJSNumber());
  const d = ks.reduce((a, b) => (a * b) / lcm(a, b));
  return [multiply(gs[0], rational(Math.abs(d), L)), ks.map((k) => k / Math.abs(d))];
}

// s moved by a multiple of the period to (-period/2, period/2], where the
// float value decides (a family in n, or a period with symbols, stays)
function intoPeriod(s: U, period: U): U {
  const turns = toNumber(divide(s, period));
  return family !== undefined || Number.isNaN(turns)
    ? s
    : subtract(s, multiply(period, integer(Math.ceil(turns - 0.5 - 1e-9))));
}

// a*f(A) + b*g(B) = 0 with a = +-b and f, g in sin, cos, or both tan: the
// angles are equal up to sign and period. With sin(A) = cos(A-pi/2) and
// -cos(B) = cos(B+pi) it is cos(A) = cos(B), A-B or A+B = 2*pi*k. Without n
// every k of one period of the equation is taken. undefined: other shape.
function equalAngles(E: U, ks: U[], kinds: Kind[], x: U, depth: number): U[] | undefined {
  const isTan = kinds[0] === 'tan';
  if (ks.length !== 2 || isTan !== (kinds[1] === 'tan')) {
    return undefined;
  }
  const us = [usr_symbol('solve_u0'), usr_symbol('solve_u1')];
  const Eu = subst(subst(E, ks[0], us[0]), ks[1], us[1]);
  const [a, b] = us.map((u) => derivative(Eu, u));
  const rest = Eval(subtract(Eu, add(multiply(a, us[0]), multiply(b, us[1]))));
  if (!isZeroAtomOrTensor(rest) || [a, b].some((p) => [x, ...us].some((v) => Find(p, v)))) {
    return undefined;
  }
  const opposite = equal(a, negate(b));
  if (!opposite && !equal(a, b)) {
    return undefined;
  }
  const pi = Constants.Pi();
  const slopes = ks.map((k) => derivative(cadr(k), x));
  const linear = !slopes.some((s) => Find(s, x) || isZeroAtomOrTensor(s));
  const common = linear ? commonAngle(slopes) : undefined;
  const turn = isTan ? pi : multiply(integer(2), pi);
  let [A, B] = ks.map((k, i) =>
    kinds[i] === 'sin' ? subtract(cadr(k), divide(pi, integer(2))) : cadr(k)
  );
  if (isTan) {
    B = opposite ? B : negate(B); // -tan(B) = tan(-B)
  } else if (!opposite) {
    B = add(B, pi);
  }
  const result: U[] = [];
  for (const sign of isTan ? [-1] : [-1, 1]) {
    let g = add(A, multiply(integer(sign), B));
    if (!Find(g, x)) {
      continue; // equal slopes: sin(x+1) = sin(x) has A-B = 1, never 2*pi*k
    }
    let count = 1;
    if (common) {
      const k = Math.round(toNumber(divide(derivative(g, x), common[0])));
      g = k < 0 ? negate(g) : g;
      count = family === undefined ? Math.abs(k) : 1;
      if (count > 100) {
        return undefined;
      }
    }
    for (let j = 0; j < count; j++) {
      const eq = subtract(g, periodic(multiply(integer(j), turn), turn));
      for (const s of solveEquation(yyexpand(eq), x, depth + 1)) {
        result.push(common ? intoPeriod(s, divide(turn, common[0])) : s);
      }
    }
  }
  return result;
}

const MAX_MULTIPLE = 12; // cos(k*t) is a polynomial of degree k in cos(t)

// sin, cos and tan of integer multiples of one angle t: a polynomial in
// s = sin(t), c = cos(t), which s^2 = 1-c^2 brings to A(c) + s*B(c), or to
// A(s) + c*B(s). The common factor of A and B is solved by itself. When the
// rest is not s or c alone, or tan(t), it vanishes where s = -A/B and
// A^2 = (1-c^2)*B^2: each root c belongs to one s, whose sign picks
// arccos(c) or -arccos(c). undefined: other shape.
function onUnitCircle(E: U, ks: U[], kinds: Kind[], x: U, depth: number): U[] | undefined {
  const common = commonAngle(ks.map((k) => cadr(k)));
  if (!common || common[1].some((k) => Math.abs(k) > MAX_MULTIPLE)) {
    return undefined;
  }
  const [t, multiples] = common;
  const [s, c] = [usr_symbol('solve_u0'), usr_symbol('solve_u1')];
  const Eu = ks.reduce((acc, k, i) => {
    let [sk, ck]: U[] = [Constants.zero, Constants.one];
    for (let j = Math.abs(multiples[i]); j > 0; j--) {
      [sk, ck] = [
        yyexpand(add(multiply(sk, c), multiply(ck, s))),
        yyexpand(subtract(multiply(ck, c), multiply(sk, s)))
      ];
    }
    sk = multiples[i] < 0 ? negate(sk) : sk;
    return subst(acc, k, kinds[i] === 'sin' ? sk : kinds[i] === 'cos' ? ck : divide(sk, ck));
  }, E);
  const P = yyexpand(numerator(rationalize(Eval(Eu))));
  if (Find(P, x)) {
    return undefined;
  }
  const normal = yyexpand(subst(P, power(s, integer(2)), subtract(Constants.one, power(c, integer(2)))));
  if (isZeroAtomOrTensor(normal)) {
    stop('solve: infinitely many solutions');
  }

  // P = g(c)*(A(c) + s*B(c)), and the same with s and c exchanged
  const split = (s: U, c: U): U[] => {
    const parts: U[] = [Constants.zero, Constants.zero];
    const square = subtract(Constants.one, power(c, integer(2)));
    coeff(P, s).forEach((q, j) => {
      parts[j % 2] = add(parts[j % 2], multiply(q, power(square, integer(j >> 1))));
    });
    const [A, B] = parts.map(yyexpand);
    const g = gcd(A, B);
    return Find(g, c) ? [g, ...[A, B].map((p) => Eval(divpoly(p, g, c)))] : [Constants.one, A, B];
  };
  const kernel = (f: string) => makeList(symbol(f), t);
  const result: U[] = [];
  const solved = (f: string, what: Kind, v: U) =>
    result.push(...invert(kernel(f), what, v, x, depth));
  const roots = (p: U, u: U) => {
    try {
      return Find(p, u) ? exactRoots(p, u) : [];
    } catch (e) {
      return cannot(x); // not "try nroots", the polynomial is not the user's
    }
  };
  const free = (p: U) => !Find(p, s) && !Find(p, c);
  const pi = Constants.Pi();
  // f(t) = v for an f of period pi: twice in the period 2*pi of P
  const solvedTwice = (kernel: U, what: Kind, v: U) => {
    for (const r of invert(kernel, what, v, x, depth)) {
      result.push(r);
      if (family === undefined) {
        result.push(add(r, divide(pi, derivative(t, x))));
      }
    }
  };

  const [inC, inS] = [split(s, c), split(c, s)];
  // the rest is a number, or linear in s (first form) or in c (second)
  const simple = ([, A, B]: U[]) => free(A) && free(B);
  if (simple(inC) || simple(inS)) {
    const [[g, A, B], u, f, v, h] = simple(inC)
      ? ([inC, c, COS, SIN, 'sin'] as const)
      : ([inS, s, SIN, COS, 'cos'] as const);
    roots(g, u).forEach((r) => solved(f, f === COS ? 'cos' : 'sin', r));
    if (!isZeroAtomOrTensor(B)) {
      solved(v, h, negate(divide(A, B)));
    }
  } else {
    const [g, A, B] = inC;
    roots(g, c).forEach((r) => solved(COS, 'cos', r));
    const [a1, b1] = [A, B].map((p) => derivative(p, c));
    const proportional = (p: U) => isZeroAtomOrTensor(Eval(subst(p, c, Constants.zero)));
    if (free(B) && free(a1) && proportional(A)) {
      solvedTwice(kernel(TAN), 'tan', negate(divide(a1, B)));
    } else if (free(A) && free(b1) && proportional(B)) {
      // A + b*s*c = 0
      const sin2t = makeList(symbol(SIN), multiply(integer(2), t));
      solvedTwice(sin2t, 'sin', negate(divide(multiply(integer(2), A), b1)));
    } else {
      const square = subtract(Constants.one, power(c, integer(2)));
      const R = yyexpand(
        subtract(power(A, integer(2)), multiply(square, power(B, integer(2))))
      );
      for (const r of roots(R, c)) {
        if (notReal(r) || outsideUnitInterval(r)) {
          continue;
        }
        const [a, b] = [A, B].map((p) => toNumber(Eval(subst(p, c, r))));
        if (Number.isNaN(a) || Number.isNaN(b)) {
          cannot(x);
        }
        // a = b = 0 is a common root gcd did not see: both signs
        const signs = Math.abs(b) < 1e-9 ? [1, -1] : [-a / b < 0 ? -1 : 1];
        for (const sign of signs) {
          const angle = multiply(integer(sign), call(ARCCOS, r));
          const eq = subtract(t, periodic(angle, multiply(integer(2), pi)));
          result.push(...solveEquation(yyexpand(eq), x, depth + 1));
        }
      }
    }
  }
  const slope = derivative(t, x);
  return Find(slope, x)
    ? result
    : result.map((r) => intoPeriod(r, divide(multiply(integer(2), pi), slope)));
}

// Whether E vanishes at x = c: exactly, numerically, or after simplifying.
// A value that still holds other symbols cannot be decided and is kept.
export function holds(E: U, x: U, c: U): boolean {
  // abs of the number: abs(z^(7/3)-2) is not evaluated right for a complex z
  const size = (p: U) => toNumber(absval(zzfloat(p)));
  try {
    const v = Eval(subst(E, x, c));
    if (isZeroAtomOrTensor(v)) {
      return true;
    }
    let m = size(v);
    if (Number.isNaN(m)) {
      const w = simplify(v);
      m = isZeroAtomOrTensor(w) ? 0 : size(w);
    }
    // relative to the largest term: 3^x - 7^15 is off by rounding of 7^15
    const scale = (isadd(E) ? E.tail() : [E]).reduce((max, t) => {
      const s = size(Eval(subst(t, x, c)));
      return s > max ? s : max;
    }, 1);
    return Number.isNaN(m) || m < 1e-9 * scale || isZeroAtomOrTensor(simplify(v));
  } catch (e) {
    return false;
  }
}

// Removes duplicates, merges the families in n that differ by P/k
// and, when every solution (at n = 0) is a real number, sorts them.
export function tidySolutions(sols: U[], n?: U): U[] {
  let uniq = sols.filter((s, i) => sols.findIndex((t) => equal(s, t)) === i);
  if (n !== undefined) {
    uniq = mergePeriods(uniq, n);
    uniq = uniq.filter((s) => !uniq.some((t) => t !== s && contains(t, s, n)));
  }
  const value = (s: U) => toNumber(n === undefined ? s : offset(s, n));
  if (uniq.every((s) => !Number.isNaN(value(s)))) {
    uniq.sort((a, b) => value(a) - value(b));
  }
  return uniq;
}

// the family t in n has every value of the family s, and more:
// 2*n*pi is part of 2/3*n*pi
function contains(t: U, s: U, n: U): boolean {
  const [p, q] = [t, s].map((f) => derivative(f, n));
  if (isZeroAtomOrTensor(p) || Find(p, n) || Find(q, n)) {
    return false;
  }
  return (
    !equal(p, q) &&
    isinteger(Eval(divide(q, p))) &&
    isinteger(Eval(divide(subtract(offset(s, n), offset(t, n)), p)))
  );
}

function offset(s: U, n: U): U {
  return Eval(subst(s, n, Constants.zero));
}

// k families a+P*n, a+P/k+P*n, ..., a+(k-1)*P/k+P*n are together a+P/k*n:
// +-1/2*pi+2*n*pi is 1/2*pi+n*pi, -1/6*pi, 1/2*pi and 7/6*pi plus 2*n*pi
// (2*cos(x)^2+sin(x)=1) are -1/6*pi+2/3*n*pi. A family shifted by a whole
// period is the same one. Repeated until nothing merges.
function mergePeriods(sols: U[], n: U): U[] {
  const out = [...sols];
  for (let i = 0; i < out.length; i++) {
    const period = derivative(out[i], n);
    if (isZeroAtomOrTensor(period) || Find(period, n)) {
      continue;
    }
    const a = offset(out[i], n);
    // j -> the shift of family j as a fraction m/d of the period, in [0,1)
    const shifts: { j: number; m: bigInt.BigInteger; d: bigInt.BigInteger }[] = [];
    for (let j = 0; j < out.length; j++) {
      if (j === i || !equal(derivative(out[j], n), period)) {
        continue;
      }
      const q = Eval(divide(subtract(offset(out[j], n), a), period));
      if (isrational(q)) {
        shifts.push({ j, m: q.a.mod(q.b).add(q.b).mod(q.b), d: q.b });
      }
    }
    const same = shifts.find((s) => s.m.isZero());
    let merged: number[] | undefined;
    let k = 1;
    if (same) {
      merged = [same.j];
    } else {
      for (k = 2; k <= 12 && !merged; k++) {
        const js = Array.from({ length: k - 1 }, (_, t) =>
          shifts.find((s) => s.m.multiply(k).equals(s.d.multiply(t + 1)))
        );
        merged = js.every((s) => s) ? js.map((s) => s!.j) : undefined;
      }
      k--;
    }
    if (!merged) {
      continue;
    }
    // the offset of smallest absolute value, the positive one on a tie
    const offsets = [i, ...merged].map((j) => offset(out[j], n));
    const best = offsets.reduce((b, c) => {
      const [vb, vc] = [toNumber(b), toNumber(c)];
      return Math.abs(vc) < Math.abs(vb) - 1e-12 ||
        (Math.abs(vc) <= Math.abs(vb) + 1e-12 && vc > vb)
        ? c
        : b;
    });
    out[i] = add(best, multiply(divide(period, integer(k)), n));
    merged.sort((x, y) => y - x).forEach((j) => out.splice(j, 1));
    // start over: the merged family may fit an earlier one
    i = -1;
  }
  return out;
}
