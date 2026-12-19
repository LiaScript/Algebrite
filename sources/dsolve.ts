import {
  ABS,
  ARCTAN,
  AT,
  caddr,
  cadddr,
  cadr,
  car,
  cdddr,
  cddr,
  cdr,
  Cons,
  Constants,
  COS,
  DERIVATIVE,
  DIRAC,
  Double,
  EVAL,
  INF,
  INVLAPLACE,
  isadd,
  iscons,
  isdouble,
  ismultiply,
  isrational,
  issymbol,
  istensor,
  POWER,
  LAPLACE,
  LOG,
  NIL,
  SETQ,
  SGN,
  SIN,
  TAN,
  Tensor,
  TESTEQ,
  U,
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { stop } from '../runtime/run';
import {
  collectUserSymbols,
  is_usr_symbol,
  symbol,
  usr_symbol,
  withFreeVariables,
} from '../runtime/symbol';
import { add, subtract } from './add';
import { at, boundToValue, evalFreeThenAt, primeOrder } from './at';
import { integer, rational } from './bignum';
import { coeff } from './coeff';
import { denominator } from './denominator';
import { det } from './det';
import { derivative } from './derivative';
import { Eval } from './eval';
import {
  cubicBasis,
  initialValueSolution,
  irreducibleCubic,
  undeterminedCoefficients
} from './dsolve_ansatz';
import { besselBasis, exponentialPolynomials, normalForm, polynomialParticular } from './dsolve_order2';
import { factor } from './factor';
import { evalExactly, zzfloat } from './float';
import { imag } from './imag';
import { argumentsOf, hasTrig, kinks, steps, zeros } from './fourier';
import { integral, realLogs } from './integral';
import { constantSign, isNegative, isPositive, isReal, withSign } from './assume';
import { iseveninteger, ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { invlaplace, laplace, linear } from './laplace';
import { lcm } from './lcm';
import { makeList } from './list';
import { equal, exponential } from './misc';
import { divide, multiply, negate } from './multiply';
import { numerator } from './numerator';
import { extremaAsAbs, hasExtremum } from './piecewise';
import { power } from './power';
import { rationalize } from './rationalize';
import { real } from './real';
import { resultant } from './resultant';
import { equationToExpr, roots, rootsList } from './roots';
import { matrix } from './rref';
import { build_tensor } from './scan';
import { simplify } from './simplify';
import { solveLinearSystem } from './solve';
import { solveEquation, tidySolutions } from './solve_transcendental';
import { subst } from './subst';

/* dsolve =================================================================

dsolve(ode, y(x)) solves an ordinary differential equation for y(x) and
returns the right side y(x) = ..., with constants C1, C2, ...; several
branches (y' = x/y) come as a list. Covered:

  first order, y' = f(x,y): linear, separable, Bernoulli, homogeneous
    y' = F(y/x), also in y-y0 and x-x0 (y' = (x+y-3)/(x-y-1)), exact
    M + N y' = 0, also after a factor in x or in y alone, Riccati
    y' = q0 + q1 y + q2 y^2 (when its linear second-order equation is
    solvable), y' = F(k x + y); Clairaut y = x y' + g(y'), the lines and their
    envelope; an equation that is not linear in y', y'^2 = y, for each real y'
  any order: linear with constant coefficients (forcing via laplace, else
    undetermined coefficients, else variation of parameters), Euler-Cauchy sum a_k (x-x0)^k y^(k) = q(x),
    and equations without y, which are one order lower in y'
  order 2, linear with coefficients in x: a solution exp(k x) or exp(k x^2/2)
    times a polynomial and a second one (Legendre, Laguerre, Hermite), or
    y = s u without u' (constant coefficients, Euler-Cauchy, Bessel and Airy)
  order 2 without x, y'' = f(y, y'): first order in p = y' as a function
    of y, then the separable y' = p(y)

dsolve(ode, y(x), y(0)=1, y'(0)=0) fits the constants to initial or
boundary values, given as further arguments or as a list; y'(0) can be
written d(y(x),x)(0). With fewer conditions than constants the remaining
constants are renumbered from C1.

An equation that can't be solved for y stops with the relation
H(x, y(x)) = C1 in the message, y = x f(y') + g(y') with x and y as functions
of p = y'.

With a root in the equation the solution holds where the root has its sign:
y' = (1-y^2)^(1/2), y(0)=0 gives sin(x), right for abs(x) <= pi/2.

Euler-Cauchy solutions are written with log(x): real for x > 0, and with
the complex log(x) they solve the equation for x < 0 as well.

dsolve([x' = ..., y' = ...], [x(t), y(t)]) solves a first-order linear
system with constant coefficients and returns [x(t), y(t)]; C1, C2, ...
are the values at 0, or before the first jump of the right sides when that
comes earlier. A condition at a jump is the value just before it.

The constant solutions y = y0, h(y0) = 0 of a separable y' = g(x) h(y)
(and y = 0 of a Bernoulli equation) are only given when a condition
y(x0) = y0 asks for one; the general solution does not list them.

The constants avoid the names C1, C2, ... that the equation or the
conditions use themselves.

ponytail: conditions are solved one at a time for one constant each, which
is elimination for linear ones; constants coupled nonlinearly in every
condition stop. Riccati needs its linear equation in a class above.

*/

// a condition on the derivative of this order of the index-th function
type Condition = { index: number; order: number; at: U; value: U };

export function Eval_dsolve(p1: U): U {
  // after x=2 the value y(2) of the solution; y itself may have a value too
  const Y = caddr(p1);
  const calls = (istensor(Y) ? Y.tensor.elem : [Y]).filter(iscons);
  const names = boundToValue(calls.map(car).filter(is_usr_symbol));
  const bound = boundToValue(calls.map(cadr));
  return withFreeVariables(names, () =>
    evalFreeThenAt(bound, () => evalExactly((p) => evalDsolve(p, bound), p1))
  );
}

function evalDsolve(p1: U, bound: U[]): U {
  const used: U[] = [];
  collectUserSymbols(p1, used);
  takenConstants = used.map((v) => /^C(\d+)$/.exec(v.toString())).map((m) => (m ? +m[1] : 0));
  const Y = Eval(caddr(p1));
  const Ys = istensor(Y) ? Y.tensor.elem : [Y];
  if (!Ys.every((F) => iscons(F) && issymbol(cadr(F)) && cddr(F) === symbol(NIL))) {
    stop('dsolve: 2nd argument must be a function call like y(x)');
  }
  const conds: Condition[] = [];
  for (let p = cdddr(p1); iscons(p); p = cdr(p)) {
    const ics = car(p);
    conds.push(...(istensor(ics) ? ics.tensor.elem : [ics]).map((e) => condition(e, Ys, bound)));
  }
  // the equations unevaluated: Eval would take x' = y as a definition
  const eqs = cadr(p1);
  const sols = istensor(Y)
    ? system((istensor(eqs) ? eqs.tensor.elem : [eqs]).map(equationToExpr), Ys, conds)
    : dsolve(equationToExpr(eqs), Y, conds);
  if (sols.length === 0) {
    stop('dsolve: no solution satisfies the conditions');
  }
  return sols.length === 1 ? sols[0] : build_tensor(sols);
}

// y(0)=1, y'(0)=0 or d(y(x),x)(0)=0, read without Eval: y(0)=1 would define y
function condition(e: U, Ys: U[], bound: U[]): Condition {
  const Y = Ys[0];
  const isEquation = car(e) === symbol(SETQ) || car(e) === symbol(TESTEQ);
  // the parser reads d(y(x),x)(0) as the call eval(d(y(x),x))(0)
  const callee = car(cadr(e));
  let lhs =
    car(callee) === symbol(EVAL) && cddr(cadr(e)) === symbol(NIL)
      ? at(Eval(cadr(callee)), cadr(Y), Eval(cadr(cadr(e))))
      : Eval(cadr(e));
  let x0: U = cadr(lhs);
  let order = 0;
  if (car(lhs) === symbol(AT)) {
    order = primeOrder(cadr(lhs), caddr(lhs));
    x0 = cadddr(lhs);
    lhs = cadr(lhs);
  } else if (car(lhs) === symbol(DERIVATIVE)) {
    order = primeOrder(lhs, caddr(lhs)); // y'(a) is d(y(a),a)
    x0 = caddr(lhs);
  }
  for (let i = 0; i < order; i++) {
    lhs = cadr(lhs);
  }
  const index = Ys.findIndex((F) => car(F) === car(lhs));
  if (!isEquation || index < 0 || cddr(lhs) !== symbol(NIL)) {
    stop("dsolve: conditions must look like y(0)=1, y'(0)=1 or d(y(x),x,2)(0)=1");
  }
  // d(y(x),x)=0 names a point only after x=2, else C1 would depend on x
  if (Find(x0, cadr(Y)) && !bound.includes(cadr(Y))) {
    stop(`dsolve: a condition needs a point, like y(0)=1 or y'(0)=1`);
  }
  return { index, order, at: x0, value: Eval(caddr(e)) };
}

// the i-th of the names C1, C2, ... that the input does not use itself
let takenConstants: number[] = [];
const constant = (i: number) => {
  let k = 0;
  for (let free = 0; free < i; ) {
    free += takenConstants.includes(++k) ? 0 : 1;
  }
  return usr_symbol('C' + k);
};
const terms = (p: U): U[] => (isadd(p) ? p.tail() : [p]);
const factors = (p: U): U[] => (ismultiply(p) ? p.tail() : [p]);
const isZero = (p: U) => isZeroAtomOrTensor(simplify(p));
const freeOf = (p: U, ...xs: U[]) => xs.every((x) => !Find(p, x));

export function dsolve(ode: U, Y: U, conds: Condition[]): U[] {
  const x = cadr(Y);
  const n = order(ode, Y, x);
  if (n === 0) {
    stop('dsolve: 1st argument has no derivative of ' + Y);
  }

  // placeholders the parser can't produce: $y for y(x), $dk for its
  // k-th derivative, highest first so y(x) inside them is still intact
  const y = usr_symbol('$y');
  const ds = Array.from({ length: n }, (_, k) => usr_symbol('$d' + (k + 1)));
  let E = ode;
  let dY = Y;
  const dYs = ds.map(() => (dY = new Cons(symbol(DERIVATIVE), new Cons(dY, new Cons(x, symbol(NIL))))));
  for (let k = n; k >= 1; k--) {
    E = subst(E, dYs[k - 1], ds[k - 1]);
  }
  E = Eval(subst(E, Y, y));
  if (Find(E, car(Y))) {
    stop('dsolve: ' + car(Y) + ' must only appear as ' + Y + ' and its derivatives');
  }
  const sols = solveOrder(E, [y, ...ds], x, conds, [Y, ...dYs]);
  if (sols === null) {
    stop(
      'dsolve: unsupported equation. Supported: first order separable, linear, ' +
        "Bernoulli, homogeneous y'=F((y-b)/(x-a)), y'=F(a*x+b*y), exact, also with an integrating " +
        'factor in x or in y, Riccati, Clairaut; linear with constant coefficients; Euler-Cauchy, ' +
        'also in (x-x0); order 2 with a solution exp(k*x)*polynomial or Bessel functions; ' +
        "y''=f(x,y'), y''=f(y,y')"
    );
  }
  if (linearCoefficients(E, [y, ...ds])) {
    return sols;
  }
  return sols.filter(
    (sol, i) =>
      sols.findIndex((s) => equal(s, sol)) === i && fulfils(sol, E, [y, ...ds], x, conds)
  );
}

// A root that was squared on the way gives solutions of the equation with the
// other sign, too: y'' = -(1+y'^2)^(1/2). False when sol certainly does not
// solve E = 0 beside x0 or, without conditions, at any of some points for any
// of some values of the constants.
function fulfils(sol: U, E: U, vars: U[], x: U, conds: Condition[]): boolean {
  const solves = (p: U, at: U): boolean => {
    try {
      const residual = vars.reduce(
        (acc, v, k) => subst(acc, v, atOrder(p, x, { index: 0, order: k, at, value: at })),
        subst(E, x, at)
      );
      const sign = constantSign(Eval(residual));
      return sign !== 1 && sign !== -1;
    } catch (e) {
      return true; // a pole
    }
  };
  if (conds.length > 0) {
    return [1, -1].some((side) => solves(sol, add(conds[0].at, rational(side, 100))));
  }
  return [[2, 3], [-2, -3], [2, -3], [-2, 3]].some((values) => {
    const p = vars.slice(1).reduce((acc, _, i) => {
      return subst(acc, constant(i + 1), rational(values[i % 2], 5));
    }, sol);
    return [1, -1, 4].some((k) => solves(Eval(p), rational(k, 2)));
  });
}

// near x0 y has the sign of y(x0): (y^4)^(1/2) is y^2
function near<T>(y: U, y0: U, f: () => T): T {
  return isPositive(y0)
    ? withSign(y, 'positive', f)
    : isNegative(y0) ? withSign(y, 'negative', f) : f();
}

// E = 0 in vars = [y, y', ..., y^(n)]; Ys are their names for messages
function solveOrder(E: U, vars: U[], x: U, conds: Condition[], Ys: U[]): U[] | null {
  const n = vars.length - 1;
  if (n === 1) {
    const sols = firstOrder(E, vars[0], vars[1], x, conds, Ys[0]);
    if (sols !== null) {
      return sols;
    }
  }
  const lin = linearCoefficients(E, vars);
  const sol =
    lin &&
    (constantCoefficients(lin.a, lin.q, x) ??
      eulerCauchy(lin.a, lin.q, x) ??
      shiftedEulerCauchy(lin.a, lin.q, x));
  if (sol) {
    return withInitialValues(lin.a, sol, x, conds) || fitAll([sol], x, n, conds);
  }
  // without y: one order lower in p = y', then y = integral(p) + Cn
  if (n > 1 && !Find(E, vars[0])) {
    const Ep = vars.slice(1).reduce((acc, v, k) => subst(acc, v, vars[k]), E);
    // the constant of p from y'(x0): p' = 1-p^2 has tanh(x+C) as its general
    // solution, which is never 2
    const slope = n === 2 && conds.find((c) => c.order === 1);
    const lower = slope ? [{ ...slope, order: 0 }] : [];
    const ps = solveOrder(Ep, vars.slice(0, n), x, lower, Ys.slice(1));
    if (ps !== null) {
      const sols = ps.map((p) => {
        const I = tryIntegral(p, x);
        if (I === null) {
          stop('dsolve: no integral of ' + Ys[1] + ' = ' + p);
        }
        return add(I, constant(n - lower.length));
      });
      return fitAll(sols, x, n - lower.length, conds.filter((c) => c !== slope));
    }
  }
  // without x, order 2: p = y' as a function of y, y'' = p dp/dy, first
  // order in p; then the separable y' = p(y). The constant of p is C2.
  if (n === 2 && !Find(E, x)) {
    const [p, dp, Yv] = [usr_symbol('$p'), usr_symbol('$dp'), usr_symbol('$Y')];
    const Ep = Eval(subst(subst(subst(E, vars[2], multiply(p, dp)), vars[1], p), vars[0], Yv));
    // with y(x0) and y'(x0) the constant of p is known at once, and
    // p = (y^4+C)^(1/2) with C = 0 has an integral
    const [c0, c1] = [...conds].sort((c, d) => c.order - d.order);
    const initial =
      conds.length === 2 && c0.order === 0 && c1.order === 1 && equal(c0.at, c1.at);
    if (initial) {
      const rest = [c0.value, c1.value, Constants.zero];
      if (isZero(c1.value) && isZero(Eval(vars.reduce((acc, v, k) => subst(acc, v, rest[k]), E)))) {
        return [c0.value]; // at rest
      }
      const ps = near(Yv, c0.value, () =>
        firstOrder(Ep, p, dp, Yv, [{ ...c0, at: c0.value, value: c1.value }], Ys[1])
      );
      const sols = near(vars[0], c0.value, () =>
        (ps || []).reduce((acc: U[], P) => {
          const f = Eval(subst(P, Yv, vars[0]));
          return acc.concat(separable(f, vars[0], x, [c0], Ys[0], false) ?? []);
        }, [])
      );
      if (sols.length > 0) {
        return sols;
      }
    }
    const ps = firstOrder(Ep, p, dp, Yv, [], Ys[1]);
    if (ps !== null) {
      const sols = ps.reduce((acc: U[], P) => {
        const f = Eval(subst(subst(P, constant(1), constant(2)), Yv, vars[0]));
        const found =
          separable(f, vars[0], x, [], Ys[0]) ??
          withSign(vars[0], 'positive', () => separable(f, vars[0], x, [], Ys[0]));
        return acc.concat(found ?? []);
      }, []);
      if (sols.length > 0) {
        return fitAll(sols, x, n, conds);
      }
    }
  }
  const general = n === 2 && lin && variableCoefficients(lin.a, lin.q, x);
  return general ? fitAll([general], x, n, conds) : null;
}

// highest k of d(...d(y(x),x)...,x) in p
function order(p: U, Y: U, x: U): number {
  if (car(p) === symbol(DERIVATIVE)) {
    const k = primeOrder(p, x);
    let inner = p;
    for (let i = 0; i < k; i++) {
      inner = cadr(inner);
    }
    if (k > 0 && car(inner) === car(Y)) {
      return k;
    }
  }
  return iscons(p) ? Math.max(0, ...p.tail().map((q) => order(q, Y, x)), order(car(p), Y, x)) : 0;
}

// ---------------------------------------------------------------- order 1

function firstOrder(E: U, y: U, d1: U, x: U, conds: Condition[], Y: U): U[] | null {
  const lin = linear(E, d1);
  if (lin === null) {
    return (
      clairaut(E, y, d1, x, conds) ??
      nonlinearInSlope(E, y, d1, x, conds, Y) ??
      lagrange(E, y, d1, x, conds)
    );
  }
  if (isZero(lin[0])) {
    return null;
  }
  const f = divide(negate(lin[1]), lin[0]); // y' = f(x, y)
  const tryExact = (l: [U, U] | null) => l && exact(l[1], l[0], y, x, conds, Y);
  const methods = [
    () => firstOrderLinear(f, y, x, conds),
    () => separable(f, y, x, conds, Y),
    () => bernoulli(f, y, x, conds),
    () => homogeneous(f, y, x, conds, Y),
    () => tryExact(lin),
    () => tryExact(linear(numerator(E), d1)), // with the denominators cleared
    () => linearArgument(f, y, d1, x, conds, Y),
    () => shiftedHomogeneous(f, y, x, conds, Y),
    () => integratingFactor(lin, y, x, conds, Y),
    () => integratingFactor(linear(numerator(E), d1), y, x, conds, Y),
    () => riccati(f, y, x, conds),
  ];
  let implicit: Error | null = null;
  for (const method of methods) {
    try {
      const sols = method();
      if (sols !== null) {
        return sols;
      }
    } catch (e) {
      // y'+y = y^3 is separable, but only bernoulli gives y itself
      if (!/implicit solution/.test(e.message)) {
        throw e;
      }
      implicit = implicit || e;
    }
  }
  if (implicit) {
    throw implicit;
  }
  return null;
}

// y'^2 = y: each real y' = f(x, y) on its own
function nonlinearInSlope(E: U, y: U, d1: U, x: U, conds: Condition[], Y: U): U[] | null {
  const p = numerator(E);
  const slopes = (ispolyexpandedform(p, d1) ? polyRoots(p, d1) : solvedFor(E, d1))
    .map(realRoots)
    .filter((f) => isReal(f) !== false && !Find(f, Constants.imaginaryunit) && !Find(f, d1));
  if (slopes.length === 0) {
    return null;
  }
  const pair = slopes.length === 2 && isZero(add(slopes[0], slopes[1]));
  let sols: U[] = [];
  for (const f of slopes) {
    const solve = () => solveOrder(subtract(d1, f), [y, d1], x, conds, [Y]);
    // what is right for y' = f and y > 0 is so for y' = -f and y < 0
    const found = solve() ?? (pair ? withSign(y, 'positive', solve) : null);
    if (found === null) {
      return null; // an incomplete list would pass for all solutions
    }
    sols = sols.concat(found);
  }
  // 1/4*(x-C1)^2 is 1/4*(x+C1)^2 and -sin(x-C1) is sin(x+C1) for another C1
  const C = constant(1);
  const others = [C, negate(C), subtract(Constants.Pi(), C), add(Constants.Pi(), C)];
  const same = (s: U, t: U) => others.some((c) => isZero(subtract(Eval(subst(s, C, c)), t)));
  sols = sols.filter((s, i) => !sols.slice(i + 1).some((t) => same(s, t)));
  return sols;
}

// y = x y' + g(y'): the lines y = C1 x + g(C1) and their envelope
function clairaut(E: U, y: U, p: U, x: U, conds: Condition[]): U[] | null {
  const families = solvedForY(E, y);
  const gs = families.map((R) => simplify(subtract(R, multiply(x, p))));
  if (gs.length === 0 || gs.some((g) => Find(g, x))) {
    return null;
  }
  const lines = gs.map((g) => Eval(subst(add(multiply(x, p), g), p, constant(1))));
  // the slope p is a double zero of E there, or the zero of x + g'(p)
  const N = numerator(withoutRoot(E, p));
  const D = ispolyexpandedform(N, p) ? factor(resultant(N, derivative(N, p), p), y) : null;
  const envelopes = D
    ? factors(D).reduce((acc: U[], q) => acc.concat(Find(q, y) ? solvedForY(q, y) : []), [])
    : gs.reduce(
        (acc: U[], g, i) =>
          acc.concat(solvedFor(add(x, derivative(g, p)), p).map((q) => simplify(Eval(subst(families[i], p, realRoots(q)))))),
        []
      );
  // without the root there is an envelope of y = x y' - (1+y'^2)^(1/2), too
  const solves = (sol: U) => {
    const residual = Eval(subst(subst(E, p, derivative(sol, x)), y, sol));
    const signs = [1, -1, 8, -8].map((k) => {
      const [value, rest] = [sol, residual].map((q) => constantSign(Eval(subst(q, x, rational(k, 2)))));
      return value === undefined ? undefined : rest; // not real there
    });
    return signs.includes(0) || signs.every((s) => s === undefined);
  };
  return [...fitAll(lines, x, 1, conds), ...keepSatisfying(envelopes.filter(solves), x, conds)].filter(
    (sol) => !Find(sol, Constants.imaginaryunit)
  );
}

// a r + b = 0 with r = (1+p^2)^(1/2) as a^2 (1+p^2) - b^2 = 0
function withoutRoot(E: U, p: U): U {
  const r = usr_symbol('$r');
  const find = (q: U): U | undefined =>
    !iscons(q) || !Find(q, p)
      ? undefined
      : car(q) === symbol(POWER) && equal(caddr(q), rational(1, 2)) ? q : q.tail().map(find).find((f) => f);
  const root = find(E);
  const lin = root && linear(subst(E, root, r), r);
  return lin && !Find(lin[0], r)
    ? subtract(multiply(multiply(lin[0], lin[0]), cadr(root)), multiply(lin[1], lin[1]))
    : E;
}

// y = x f(y') + g(y'): x as a function of p = y' solves the linear
// (p - f) x' = f' x + g'. Eliminating p is left to the reader.
function lagrange(E: U, y: U, p: U, x: U, conds: Condition[]): null {
  const Rs = solvedForY(E, y);
  const lin = Rs.length === 1 ? linear(Rs[0], x) : null;
  if (lin === null || !freeOf(lin[0], x) || conds.length > 0) {
    return null;
  }
  const slope = divide(add(multiply(derivative(lin[0], p), x), derivative(lin[1], p)), subtract(p, lin[0]));
  let X: U;
  try {
    [X] = firstOrderLinear(slope, x, p, []);
  } catch (e) {
    return null; // no integral
  }
  const show = (q: U) => subst(simplify(q), p, usr_symbol('p'));
  stop(
    `dsolve: can only give the parametric solution x = ${show(X)}, ` +
      `y = ${show(Eval(subst(Rs[0], x, X)))} with p = y'`
  );
}

function solvedForY(E: U, y: U): U[] {
  const p = numerator(E);
  if (!ispolyexpandedform(p, y)) {
    return [];
  }
  // about the mean of the roots a quadratic has no linear term
  const cs = coeff(p, y);
  const n = cs.length - 1;
  const mean = simplify(negate(divide(cs[n - 1], multiply(integer(n), cs[n]))));
  return polyRoots(simplify(Eval(subst(p, y, add(y, mean)))), y).map((r) => simplify(add(r, mean)));
}

// y' = F(k x + y): u = k x + y solves u' = F(u) + k
function linearArgument(f: U, y: U, d1: U, x: U, conds: Condition[], Y: U): U[] | null {
  const fy = derivative(f, y);
  const k = isZero(fy) ? Constants.zero : simplify(divide(simplify(derivative(f, x)), simplify(fy)));
  if (isZero(k) || !freeOf(k, x, y)) {
    return null;
  }
  const F = simplify(Eval(subst(f, y, subtract(y, multiply(k, x)))));
  if (Find(F, x)) {
    return null;
  }
  const shifted = conds.map((c) => ({ ...c, value: add(c.value, multiply(k, c.at)) }));
  const us = firstOrder(
    subtract(d1, add(F, k)), y, d1, x, shifted, add(Y, multiply(k, x))
  );
  return us && us.map((u) => simplify(subtract(u, multiply(k, x))));
}

// y' = q0 + q1 y + q2 y^2: y = -u'/(q2 u) for the linear
// q2 u'' - (q1 q2 + q2') u' + q2^2 q0 u = 0. Only the ratio of the
// constants of u = C1 u1 + C2 u2 matters: without a condition C2 = 1 (the
// solution u = u2 alone, C1 -> inf, is not given), with y(x0) = y0 the
// ratio from u'(x0) + q2(x0) y0 u(x0) = 0, which may need C2 = 0.
function riccati(f: U, y: U, x: U, conds: Condition[]): U[] | null {
  if (!ispolyexpandedform(f, y)) {
    return null;
  }
  const q = coeff(f, y);
  if (q.length !== 3 || !freeOf(build_tensor(q), y)) {
    return null;
  }
  const [q0, q1, q2] = q;
  const us = [usr_symbol('$u'), usr_symbol('$du'), usr_symbol('$d2u')];
  const E = Eval(
    add(
      add(
        multiply(q2, us[2]),
        multiply(negate(add(multiply(q1, q2), derivative(q2, x))), us[1])
      ),
      multiply(multiply(q2, multiply(q2, q0)), us[0])
    )
  );
  let sols: U[] | null;
  try {
    sols = solveOrder(E, us, x, [], us);
  } catch (e) {
    return null; // e.g. no roots of the characteristic polynomial
  }
  if (sols === null || sols.length !== 1) {
    return null;
  }
  const [K1, K2] = [constant(1), constant(2)];
  const y_ = (u: U) => simplify(divide(negate(derivative(u, x)), multiply(q2, u)));
  let u = Eval(subst(sols[0], K2, Constants.one));
  if (conds.length === 0) {
    return [y_(u)];
  }
  if (conds.length !== 1 || conds[0].order !== 0) {
    stop('dsolve: a first-order equation takes one initial condition y(x0)=y0');
  }
  const { at: x0, value: y0 } = conds[0];
  const eq = add(at(derivative(u, x), x, x0), multiply(multiply(at(q2, x, x0), y0), at(u, x, x0)));
  const lin = linear(Eval(eq), K1); // a C1 + b
  if (lin === null) {
    return null;
  }
  u = isZero(lin[0])
    ? Eval(subst(subst(sols[0], K2, Constants.zero), K1, Constants.one))
    : Eval(subst(u, K1, divide(negate(lin[1]), lin[0])));
  return [y_(u)];
}

// y' = a(x) y + b(x): y = (integral(mu b) + C1)/mu with mu = exp(-integral(a))
function firstOrderLinear(f: U, y: U, x: U, conds: Condition[]): U[] | null {
  const lin = linear(f, y);
  if (lin === null) {
    return null;
  }
  const [a, b] = lin;
  const mu = expOf(integral(negate(a), x), x);
  const I = tryIntegral(multiply(mu, b), x);
  // abs(sin(x)), floor(x): through laplace
  const sol =
    I || Find(a, x) || !(kinks(b, x).length || steps(b, x).length || hasExtremum(b, x))
      ? divide(add(I || integral(multiply(mu, b), x), constant(1)), mu)
      : constantCoefficients([negate(a), Constants.one], b, x);
  return fitAll([sol], x, 1, conds);
}

// y' = g(x) h(y)
function separable(
  f: U, y: U, x: U, conds: Condition[], Y: U, constants = true
): U[] | null {
  const rel = separableRelation(f, y, x, conds, constants);
  return rel && explicit(rel.H, rel.C, y, x, conds, Y);
}

// y' = g(x) h(y): integral(1/h, y) = integral(g, x) + C as H(x, y) = C
function separableRelation(
  f: U, y: U, x: U, conds: Condition[], constants = true
): { H: U; C: U } | null {
  let g: U = null;
  let h: U = null;
  for (const x0 of [1, 2, 3]) {
    h = Eval(subst(f, x, integer(x0)));
    if (!isZero(h)) {
      g = simplify(divide(f, h));
      break;
    }
  }
  // simplify does not cancel (y^2+1)/(1/2*y^2+1/2): g from a value of y,
  // checked by f = g h
  for (const y0 of g !== null && Find(g, y) ? [1, 2, 3] : []) {
    const at = (p: U) => Eval(subst(p, y, integer(y0)));
    try {
      const g0 = simplify(divide(at(f), at(h)));
      if (isZero(subtract(f, multiply(g0, h)))) {
        g = g0;
        break;
      }
    } catch (e) {
      // no value at this y0
    }
  }
  if (g === null || Find(g, y)) {
    return null;
  }
  // the constant solution y = y0 for h(y0) = 0, where 1/h has no integral
  if (constants && conds.length === 1 && conds[0].order === 0 && vanishes(h, y, conds[0].value)) {
    return { H: y, C: conds[0].value };
  }
  const over = (p: U) => simplify(divide(Constants.one, p));
  let G = tryIntegral(divide(Constants.one, h), y) ?? tryIntegral(over(h), y);
  if (G === null) {
    const I = tryIntegral(over(negate(h)), y); // h = -(y+4)*log(y+4)
    G = I && negate(I);
  }
  // 1/(2+1/y) is y/(2*y+1)
  G =
    G ??
    tryIntegral(rationalize(divide(Constants.one, rationalize(h))), y) ??
    near(y, conds.length ? conds[0].value : y, () => tryIntegral(overRoot(over(h)), y));
  const F = tryIntegral(g, x);
  if (G === null || F === null) {
    return null;
  }

  // With logs, k (log|u| + c log|v| + ...) = F + C is
  // u v^c ... exp(-F/k) = C, the signs and exp(C/k) go into the constant;
  // k arctan(u) = F + C is u = tan((F + C)/k).
  const t0 = terms(G).find((t) => factors(t).some(isLog));
  let k = t0 && divide(t0, factors(t0).find(isLog));
  if (t0 && terms(G).every((t) => factors(t).some(isLog))) {
    // (x+y)^(1/3)/(x-y) = C is a polynomial equation when cubed
    const exponents = terms(G).map((t) => divide(divide(t, factors(t).find(isLog)), k));
    k = divide(k, exponents.filter(isrational).map(denominator).reduce(lcm, Constants.one));
  }
  const atan = factors(G).find((p) => car(p) === symbol(ARCTAN));
  const ka = atan && divide(G, atan);
  let H = subtract(G, F);
  if (t0 && freeOf(k, x, y)) {
    H = multiply(expOf(divide(G, k), x, y), exponential(negate(divide(F, k))));
  }
  let C = conds.length === 0 ? constant(1) : initialConstant(H, y, x, conds);
  if (!t0 && atan && freeOf(ka, x, y)) {
    // an arbitrary constant stays one when divided by ka
    const angle = conds.length === 0 ? add(divide(F, ka), C) : divide(add(F, C), ka);
    H = subtract(cadr(atan), Eval(makeCall(TAN, angle)));
    C = Constants.zero;
  }
  return { H, C };
}

// (c+1/y^2)^(-1/2) as y*(c*y^2+1)^(-1/2) where y is known to be positive
function overRoot(p: U): U {
  if (!iscons(p)) {
    return p;
  }
  const q = Eval(p.map(overRoot));
  if (car(q) !== symbol(POWER) || !isadd(cadr(q))) {
    return q;
  }
  const b = rationalize(cadr(q));
  const D = denominator(b);
  return isPositive(D)
    ? multiply(power(numerator(b), caddr(q)), power(D, negate(caddr(q))))
    : q;
}

// H(x, y) = C solved for y: linear, a polynomial in y, or by inverting
// functions, exp(y) = x+C1 is y = log(x+C1)
function explicit(H: U, C: U, y: U, x: U, conds: Condition[], Y: U): U[] {
  const lin = linear(H, y);
  let sols: U[];
  if (lin !== null && !isZero(lin[0])) {
    sols = [divide(subtract(C, lin[1]), lin[0])];
  } else {
    const E = subtract(H, C);
    const p = numerator(E);
    if (!ispolyexpandedform(p, y)) {
      // solve takes minutes with 34-24*2^(1/2) for C
      const K = isadd(C) && Find(C, symbol(POWER)) ? usr_symbol('$K') : C;
      sols = keepSatisfying(
        solvedFor(subtract(H, K), y).map((sol) =>
          onBranch(realRoots(simplify(Eval(subst(sol, K, C)))), E, y, x, conds)
        ),
        x,
        conds
      );
      if (sols.length === 0) {
        stop('dsolve: can only give the implicit solution ' + Eval(subst(H, y, Y)) + ' = ' + C);
      }
      return sols;
    }
    if (!isSolvable(p, y, x)) {
      const R = rationalize(H); // (x-y)^3/(x+y)
      const shown = divide(factor(numerator(R), y), factor(denominator(R), y));
      stop('dsolve: can only give the implicit solution ' + subst(shown, y, Y) + ' = ' + C);
    }
    sols = polyRoots(p, y);
  }
  return keepSatisfying(sols.map(simplify), x, conds);
}

// Cardano's formula for x+y = C1*(x-y)^3 fills pages, and simplify needs
// minutes for it; y^3+3*y = x+C1 is all right
function isSolvable(p: U, y: U, x: U): boolean {
  return factors(factor(p, y)).every((q) => {
    const cs = coeff(car(q) === symbol(POWER) ? cadr(q) : q, y);
    const n = cs.length - 1;
    return n < 3 || cs.slice(1, n).every(isZero) || freeOf(build_tensor(cs.slice(1)), x, constant(1));
  });
}

// i*(x^2-1)^(1/2) as (1-x^2)^(1/2), real where the solution is; the other
// sign is another solution
function realRoots(p: U): U {
  if (!Find(p, Constants.imaginaryunit)) {
    return p;
  }
  const fs = factors(p);
  const root = fs.find((q) => car(q) === symbol(POWER) && isadd(cadr(q)) && equal(caddr(q), rational(1, 2)));
  return root && fs.some((q) => equal(q, Constants.imaginaryunit))
    ? multiply(multiply(divide(p, root), Constants.imaginaryunit), power(negate(cadr(root)), rational(1, 2)))
    : iscons(p) && !equal(p, Constants.imaginaryunit) ? Eval(p.map(realRoots)) : p;
}

// tan(y) = x with y(0) = pi is y = arctan(x)+pi: the inverse functions give
// one of the solutions, the others are a constant apart
function onBranch(sol: U, E: U, y: U, x: U, conds: Condition[]): U {
  if (conds.length !== 1) {
    return sol;
  }
  const shifted = add(sol, subtract(conds[0].value, atOrder(sol, x, conds[0])));
  return isZero(simplify(Eval(subst(E, y, shifted)))) ? simplify(shifted) : sol;
}

// y' = a(x) y + b(x) y^k: v = y^(1-k) solves v' = (1-k)(a v + b)
function bernoulli(f: U, y: U, x: U, conds: Condition[]): U[] | null {
  let k: U = null;
  let a: U = Constants.zero;
  let b: U = Constants.zero;
  for (const t of terms(f)) {
    const e = Eval(divide(multiply(y, derivative(t, y)), t));
    if (!freeOf(e, x, y) || isZero(e)) {
      return null;
    }
    if (isZero(subtract(e, Constants.one))) {
      a = add(a, divide(t, y));
    } else if (k === null || isZero(subtract(e, k))) {
      k = e;
      b = add(b, divide(t, power(y, k)));
    } else {
      return null;
    }
  }
  if (k === null) {
    return null;
  }
  // y = 0 is the solution for k > 1, where v = y^(1-k) has no value
  if (isPositive(subtract(k, Constants.one)) && conds.length === 1 && conds[0].order === 0 && isZero(conds[0].value)) {
    return [Constants.zero];
  }
  if (Find(b, y)) {
    // (x*y)^(1/2) is x^(1/2)*y^(1/2) for y > 0
    if (conds.some((c) => isNegative(c.value))) {
      return null;
    }
    b = Eval(subst(b, y, Constants.one));
  }
  const m = subtract(Constants.one, k); // v = y^m
  const vconds = conds.map((c) => {
    if (c.order > 0) {
      stop('dsolve: initial conditions of a Bernoulli equation must look like y(0)=1');
    }
    return { ...c, value: power(c.value, m) };
  });
  const vs = firstOrderLinear(add(multiply(multiply(m, a), y), multiply(m, b)), y, x, vconds);
  if (vs.length === 0) {
    return [];
  }
  const root = power(vs[0], divide(Constants.one, m));
  const sols = iseveninteger(m) ? [negate(root), root] : [root];
  return keepSatisfying(sols, x, conds);
}

// y' = F(y/x): y = v x gives the separable x v' = F(v) - v
function homogeneous(f: U, y: U, x: U, conds: Condition[], Y: U): U[] | null {
  const v = usr_symbol('$v');
  const F = simplify(Eval(subst(f, y, multiply(v, x))));
  if (Find(F, x)) {
    return null;
  }
  const vconds = conds.map((c) => (c.order > 0 ? c : { ...c, value: divide(c.value, c.at) }));
  const rel = separableRelation(divide(simplify(subtract(F, v)), x), v, x, vconds);
  return rel && explicit(Eval(subst(rel.H, v, divide(y, x))), rel.C, y, x, conds, Y);
}

// y' = F((y-y0)/(x-x0)), also as (x+y-3)/(x-y-1): f is constant on the lines
// through (x0, y0), so x0 f_x + y0 f_y = x f_x + y f_y at any two points
function shiftedHomogeneous(f: U, y: U, x: U, conds: Condition[], Y: U): U[] | null {
  const slopes = [derivative(f, x), derivative(f, y)];
  const rows: U[][] = [];
  for (const [p, q] of [[1, 3], [2, -5], [-4, 7], [5, 2]].map((r) => r.map(integer))) {
    try {
      const [a, b] = slopes.map((s) => Eval(subst(subst(s, x, p), y, q)));
      rows.push([a, b, add(multiply(a, p), multiply(b, q))]);
    } catch (e) {
      // a pole
    }
  }
  if (rows.length < 2) {
    return null;
  }
  const [r, s] = rows;
  const minor = (i: number, j: number) => subtract(multiply(r[i], s[j]), multiply(r[j], s[i]));
  const D = simplify(minor(0, 1));
  if (isZeroAtomOrTensor(D)) {
    return null;
  }
  const [x0, y0] = [minor(2, 1), minor(0, 2)].map((m) => simplify(divide(m, D)));
  // symbols with these names keep the message in x-x0 and y(x)-y0
  const [z, Z] = [[x, x0], [Y, y0]].map(([p, p0]) =>
    isZeroAtomOrTensor(p0) ? p : usr_symbol(`(${subtract(p, p0)})`)
  );
  const centred = Eval(subst(subst(f, y, add(y, y0)), x, add(z, x0)));
  const vconds = conds.map((c) => ({
    ...c, at: subtract(c.at, x0), value: c.order > 0 ? c.value : subtract(c.value, y0)
  }));
  const sols = homogeneous(centred, y, z, vconds, Z);
  return sols && sols.map((sol) => simplify(add(Eval(subst(sol, z, subtract(x, x0))), y0)));
}

// M + N y' = 0 with dM/dy = dN/dx: Psi(x, y) = C for
// Psi = integral(M, x) + integral(N - d(integral(M, x), y), y)
function exact(M: U, N: U, y: U, x: U, conds: Condition[], Y: U): U[] | null {
  if (!isZero(subtract(derivative(M, y), derivative(N, x)))) {
    return null;
  }
  const P = tryIntegral(M, x);
  const rest = P && simplify(subtract(N, derivative(P, y)));
  const R = rest && !Find(rest, x) ? tryIntegral(rest, y) : null;
  if (R === null) {
    return null;
  }
  const Psi = add(P, R);
  const C = conds.length === 0 ? constant(1) : initialConstant(Psi, y, x, conds);
  return explicit(Psi, C, y, x, conds, Y);
}

// M + N y' = 0 made exact by a factor that depends on x or on y alone
function integratingFactor(l: [U, U] | null, y: U, x: U, conds: Condition[], Y: U): U[] | null {
  if (l === null) {
    return null;
  }
  const [N, M] = l;
  const d = subtract(derivative(M, y), derivative(N, x));
  for (const [v, other, g] of [[x, y, divide(d, N)], [y, x, divide(negate(d), M)]]) {
    const slope = simplify(g);
    const I = Find(slope, other) ? null : tryIntegral(slope, v);
    if (I !== null) {
      const mu = expOf(I, x, y);
      return exact(simplify(multiply(mu, M)), simplify(multiply(mu, N)), y, x, conds, Y);
    }
  }
  return null;
}

// ------------------------------------------------------ linear, any order

// E = sum a_k vars[k] - q with a_k and q free of vars, else null
function linearCoefficients(E: U, vars: U[]): { a: U[]; q: U } | null {
  const a: U[] = [];
  let rest = E;
  for (const v of vars) {
    const lin = linear(rest, v);
    if (lin === null || !freeOf(lin[0], ...vars)) {
      return null;
    }
    a.push(lin[0]);
    rest = lin[1];
  }
  return freeOf(rest, ...vars) ? { a, q: negate(rest) } : null;
}

// sum a_k y^(k) = q(x) with constant a_k
function constantCoefficients(a: U[], q: U, x: U): U | null {
  if (!freeOf(build_tensor(a), x)) {
    return null;
  }
  const r = usr_symbol('$r');
  return characteristic(characteristicPolynomial(a, r), r, a.length - 1, q, x);
}

const characteristicPolynomial = (a: U[], r: U): U =>
  a.reduce((acc: U, ak, k) => add(acc, multiply(ak, power(r, integer(k)))), Constants.zero);

// All n >= 3 initial values at one point: without equations for the constants
// of sol
function withInitialValues(a: U[], sol: U, x: U, conds: Condition[]): U[] | null {
  const n = a.length - 1;
  const ordered = [...conds].sort((c, d) => c.order - d.order);
  if (
    n < 3 ||
    conds.length !== n ||
    !ordered.every((c, j) => c.order === j && equal(c.at, conds[0].at)) ||
    !freeOf(build_tensor(a), x)
  ) {
    return null;
  }
  const r = usr_symbol('$r');
  const P = characteristicPolynomial(a, r);
  const particular = a
    .slice(1)
    .reduce((acc, _, i) => Eval(subst(acc, constant(i + 1), Constants.zero)), sol);
  const w = ordered.map((c) => simplify(subtract(c.value, atOrder(particular, x, c))));
  const y = initialValueSolution(P, r, w, conds[0].at, x);
  return y && [add(particular, y)];
}

// sum a_k x^k y^(k) = q(x), up to a common factor of the a_k: with
// x = exp(t) it has constant coefficients in t, the characteristic
// polynomial is sum a_k r (r-1) ... (r-k+1)
function eulerCauchy(a: U[], q: U, x: U): U | null {
  const n = a.length - 1;
  const lead = divide(a[n], power(x, integer(n))); // the common factor
  const b = a.map((ak, k) => simplify(divide(ak, multiply(lead, power(x, integer(k))))));
  if (!freeOf(build_tensor(b), x)) {
    return null;
  }
  const r = usr_symbol('$r');
  const t = usr_symbol('$t');
  let falling: U = Constants.one; // r (r-1) ... (r-k+1)
  let P: U = Constants.zero;
  b.forEach((bk, k) => {
    P = add(P, multiply(bk, falling));
    falling = multiply(falling, subtract(r, integer(k)));
  });
  const qt = Eval(subst(divide(q, lead), x, exponential(t)));
  const sol = characteristic(P, r, n, qt, t, divide(q, lead));
  return Eval(subst(sol, t, makeCall(LOG, x)));
}

// sum a_k (x-x0)^k y^(k) = q: Euler-Cauchy in z = x-x0, d/dz = d/dx. x0 is
// the n-fold root of a_n = c (x-x0)^n, x - a_n^(n-1)/a_n^(n).
function shiftedEulerCauchy(a: U[], q: U, x: U): U | null {
  const n = a.length - 1;
  const ds = [a[n]];
  for (let k = 1; k <= n; k++) {
    ds.push(derivative(ds[k - 1], x));
  }
  if (isZero(ds[n]) || !freeOf(ds[n], x)) {
    return null;
  }
  const x0 = simplify(subtract(x, divide(ds[n - 1], ds[n])));
  if (!freeOf(x0, x) || isZero(x0)) {
    return null;
  }
  const z = usr_symbol('$z');
  const shift = (p: U) => Eval(subst(p, x, add(z, x0)));
  const sol = eulerCauchy(a.map(shift), shift(q), z);
  return sol && Eval(subst(sol, z, subtract(x, x0)));
}

// general solution of P(d/dx) y = q for the polynomial P(r) of degree n:
// exp(r x) for the roots r of P, times x^j for a root of multiplicity > j,
// plus a particular solution from invlaplace(laplace(q)/P(s)), from
// undetermined coefficients or from variation of parameters. rightSide is q for the message.
function characteristic(P: U, r: U, n: number, q: U, x: U, rightSide = q): U {
  const cubic = irreducibleCubic(P, r);
  const radical = cubic && cubic.roots.length === 1;
  const easy = radical ? cubic.rest : P;
  const basis: U[] = [];
  for (const root of Find(easy, r) ? rootsList(easy, r) : []) {
    const m = multiplicity(P, r, root);
    const im = imag(root);
    let fs: U[];
    if (isNegative(im) && isReal(real(root))) {
      continue; // its conjugate gives the real pair
    }
    if (isPositive(im) && isReal(real(root))) {
      const e = exponential(multiply(real(root), x));
      const wx = multiply(im, x);
      fs = [multiply(e, Eval(makeCall(COS, wx))), multiply(e, Eval(makeCall(SIN, wx)))];
    } else {
      fs = [exponential(multiply(root, x))];
    }
    for (let j = 0; j < m; j++) {
      for (const f of fs) {
        basis.push(multiply(power(x, integer(j)), f));
      }
    }
  }
  if (radical) {
    basis.push(...cubicBasis(cubic, x));
  }
  if (basis.length !== n) {
    stop('dsolve: could not find all roots of ' + P);
  }

  const sol = basis.reduce((acc: U, f, i) => add(acc, multiply(constant(i + 1), f)), Constants.zero);
  if (isZero(q)) {
    return sol;
  }
  const s = usr_symbol('$s');
  // P(d/dx) t = 0
  const isHomogeneous = (t: U) => {
    if (steps(t, x).length) {
      return false; // floor(x)*cos(x) has another factor after each jump
    }
    let d = t;
    let total: U = Constants.zero;
    for (const c of coeff(P, r)) {
      total = add(total, multiply(c, d));
      d = derivative(d, x);
    }
    return isZero(total);
  };
  const particularFor = (g: U): U | null => {
    const x0 = startOf([g], x);
    const G = x0 && laplace(shifted(g, x, x0), x, s);
    const y = G && invlaplace(divide(G, Eval(subst(P, r, s))), s, x);
    return !y || Find(y, symbol(LAPLACE)) || Find(y, symbol(INVLAPLACE))
      ? undeterminedCoefficients(P, r, g, x) ||
          variationOfParameters(basis, divide(g, coeff(P, r)[n]), x)
      : isZeroAtomOrTensor(x0)
      ? y
      : terms(shifted(y, x, negate(x0))).filter((t) => !isHomogeneous(t)).reduce(add, Constants.zero);
  };
  let yp = particularFor(q);
  if (yp === null && isadd(q)) {
    // one term may need laplace and another one the integrals
    const parts = q.tail().map(particularFor);
    yp = parts.includes(null) ? null : parts.reduce(add);
  }
  if (yp === null) {
    stop('dsolve: no particular solution for the right side ' + rightSide);
  }
  // terms of yp that solve the homogeneous equation go into the constants
  const particular = terms(yp).filter((t) => !basis.some((b) => freeOf(divide(t, b), x)));
  return particular.reduce(add, sol);
}

const shifted = (p: U, x: U, by: U) => Eval(subst(p, x, add(x, by)));

// the u = a*x + c in sgn(u), abs(u) and dirac(u)
function jumpArguments(p: U, x: U): U[] {
  if (!iscons(p)) {
    return [];
  }
  const isJump = [SGN, ABS, DIRAC].some((name) => car(p) === symbol(name));
  const lin = isJump ? linear(cadr(p), x) : null;
  return lin && !isZeroAtomOrTensor(lin[0]) ? [cadr(p)] : [...p].reduce((acc: U[], q) => [...acc, ...jumpArguments(q, x)], []);
}

// laplace only sees x >= 0: the point to start from instead, before the first
// jump of the qs when one is at 0 or earlier. null: before 0, but not a number.
function startOf(qs: U[], x: U): U | null {
  const jumps = qs
    .reduce((acc: U[], q) => [...acc, ...argumentsOf([SGN, ABS, DIRAC], extremaAsAbs(q, x), x)], [])
    // laplace only takes those with trig functions when they are periodic, and
    // floor(x/T) in the solution goes on before 0
    .map((u) => zeros(u, x, negate(symbol(INF)), Constants.zero) ?? (hasTrig(u, x) ? [] : null));
  if (jumps.includes(null)) {
    return null;
  }
  const early = jumps
    .reduce((acc, z) => [...acc, ...z], [])
    .filter((x0) => isZeroAtomOrTensor(x0) || isNegative(x0) === true)
    .map(zzfloat);
  if (!early.every(isdouble)) {
    return null;
  }
  return integer(early.length ? Math.floor(Math.min(...early.map((v) => (v as Double).d))) - 1 : 0);
}

// y^(n) + ... = g: yp = sum y_i integral(W_i/W) with the Wronskian W of the
// basis y_i and W_i the same determinant with column i replaced by
// (0, ..., 0, g) (Cramer's rule for the u_i' of yp = sum u_i y_i)
function variationOfParameters(basis: U[], g: U, x: U): U | null {
  const n = basis.length;
  const rows = [basis];
  for (let k = 1; k < n; k++) {
    rows.push(rows[k - 1].map((f) => derivative(f, x)));
  }
  const W = simplify(det(matrix(rows)));
  const overW = simplify(divide(g, W));
  let yp: U = Constants.zero;
  for (let i = 0; i < n; i++) {
    const Wi = rows.map((row, k) =>
      row.map((f, j) => (j !== i ? f : integer(k === n - 1 ? 1 : 0)))
    );
    const I = tryIntegral(simplify(multiply(overW, det(matrix(Wi)))), x);
    if (I === null) {
      return null;
    }
    yp = add(yp, multiply(basis[i], realLogs(I, x)));
  }
  return Eval(yp);
}

// a0 y + a1 y' + a2 y'' = q with coefficients that depend on x
function variableCoefficients(a: U[], q: U, x: U): U | null {
  const basis = variableBasis(a, x);
  if (basis === null) {
    return null;
  }
  const yp = isZero(q)
    ? Constants.zero
    : polynomialParticular(a, q, x) ??
      variationOfParameters(basis, simplify(divide(q, a[2])), x);
  if (yp === null) {
    stop('dsolve: no particular solution for the right side ' + q);
  }
  return basis.reduce((acc: U, f, i) => add(acc, multiply(constant(i + 1), f)), simplify(yp));
}

function variableBasis(a: U[], x: U): U[] | null {
  const [y1, y2] = exponentialPolynomials(a, x);
  if (y2) {
    return [y1, y2];
  }
  if (y1) {
    // reduction of order: y2 = y1 integral(W/y1^2) with the Wronskian W
    const A = tryIntegral(simplify(divide(a[1], a[2])), x);
    const W = A && expOf(negate(A), x);
    const I = W && tryIntegral(simplify(divide(W, multiply(y1, y1))), x);
    if (I) {
      return [y1, simplify(multiply(y1, I))];
    }
  }
  const form = normalForm(a, x);
  if (form) {
    const b = [form.I, Constants.zero, Constants.one];
    const u =
      constantCoefficients(b, Constants.zero, x) ??
      eulerCauchy(b, Constants.zero, x) ??
      shiftedEulerCauchy(b, Constants.zero, x);
    const basis = u ? [1, 2].map((i) => derivative(u, constant(i))) : besselBasis(form.I, x);
    if (basis) {
      return basis.map((f) => simplify(multiply(form.s, f)));
    }
  }
  if (y1) {
    stop(`dsolve: can only give the solutions C1*(${y1}), no integral for a second one`);
  }
  return null;
}

// ---------------------------------------------------------------- systems

// sum_j m_ij y_j' + a_ij y_j = q_i(t) with constant m_ij, a_ij. The laplace
// transform sum_j m_ij (s Y_j - y_j(0)) + a_ij Y_j = Q_i is linear in the
// Y_j; the constants are the values at 0, Cj = y_j(0).
function system(odes: U[], Ys: U[], conds: Condition[]): U[] {
  const n = Ys.length;
  const t = cadr(Ys[0]);
  if (odes.length !== n || !Ys.every((F) => cadr(F) === t)) {
    stop('dsolve: a system takes as many equations as functions like x(t), y(t) of one variable');
  }
  const s = usr_symbol('$s');
  const ys = Ys.map((_, j) => usr_symbol('$y' + (j + 1)));
  const ds = Ys.map((_, j) => usr_symbol('$d' + (j + 1)));
  const transforms = Ys.map((_, j) => usr_symbol('$Y' + (j + 1)));
  const lins = odes.map((ode) => {
    let E = ode;
    Ys.forEach((F, j) => {
      const dF = new Cons(symbol(DERIVATIVE), new Cons(F, new Cons(t, symbol(NIL))));
      E = subst(subst(E, dF, ds[j]), F, ys[j]);
    });
    const lin = linearCoefficients(Eval(E), [...ys, ...ds]);
    if (
      lin === null ||
      !freeOf(build_tensor(lin.a), t) ||
      Ys.some((F) => order(ode, F, t) > 1 || Find(lin.q, car(F)))
    ) {
      stop('dsolve: only first-order linear systems with constant coefficients are supported');
    }
    return lin;
  });
  const x0 = startOf(lins.map((lin) => lin.q), t);
  if (x0 === null) {
    stop('dsolve: the position of a jump before ' + t + ' = 0 must be a number');
  }
  const eqs = lins.map((lin) =>
    transforms.reduce((acc: U, Yj, j) => {
      const dYj = subtract(multiply(s, Yj), constant(j + 1));
      return add(acc, add(multiply(lin.a[n + j], dYj), multiply(lin.a[j], Yj)));
    }, negate(laplace(shifted(lin.q, t, x0), t, s)))
  );
  const solved = solveLinearSystem(build_tensor(eqs), build_tensor(transforms) as Tensor);
  if (transforms.some((Yj) => Find(solved, Yj))) {
    stop('dsolve: system has no unique solution');
  }
  const sol = build_tensor((solved as Tensor).elem.map((Yj) => invlaplace(Yj, s, t)));
  if (Find(sol, symbol(LAPLACE)) || Find(sol, symbol(INVLAPLACE))) {
    stop('dsolve: the laplace transform does not solve this system');
  }
  return fitAll([shifted(sol, t, negate(x0))], t, n, conds);
}

// number of successive derivatives of P, P itself first, that vanish at root
function multiplicity(P: U, r: U, root: U): number {
  let m = 0;
  for (let p = P; isZero(Eval(subst(p, r, root))); p = derivative(p, r)) {
    m++;
  }
  return Math.max(m, 1);
}

// ------------------------------------------------------------- helpers

const isLog = (p: U) => car(p) === symbol(LOG);

// p as it is just before x0 when it jumps there: y(0) = 0 is the state that
// dirac(x) finds
function beforeJump(p: U, x: U, x0: U): U {
  return jumpArguments(p, x)
    .filter((u) => isZero(Eval(subst(u, x, x0))))
    .reduce((acc, u) => {
      const a = derivative(u, x);
      const sign = isPositive(a) ? -1 : isNegative(a) ? 1 : 0;
      const put = (q: U, name: string, value: U) => subst(q, makeList(symbol(name), u), value);
      return sign
        ? Eval(
            put(put(put(acc, SGN, integer(sign)), ABS, multiply(integer(sign), u)), DIRAC, Constants.zero)
          )
        : acc;
    }, p);
}

// p = 0 at y = y0; a p without value there does not vanish
function vanishes(p: U, y: U, y0: U): boolean {
  try {
    return isZero(Eval(subst(p, y, y0)));
  } catch (e) {
    return false;
  }
}

// integral() stops when it finds none
function tryIntegral(f: U, x: U): U | null {
  // simplify leaves (1+x)*exp(-x) as a product, which has no rule
  const expanded = Eval(f);
  for (const g of equal(expanded, f) ? [f] : [f, expanded]) {
    try {
      return integral(g, x);
    } catch (e) {
      // the next form
    }
  }
  return null;
}

// real roots for c y^n + d, roots() writes y^2 = x^2 + C as
// y = i (-x^2 - C)^(1/2)
function polyRoots(p: U, y: U): U[] {
  const cs = coeff(p, y);
  const n = cs.length - 1;
  if (n > 1 && cs.slice(1, n).every(isZero)) {
    let root = power(negate(divide(cs[0], cs[n])), rational(1, n));
    if (n % 2 === 0) {
      // y^2 = u^2: -abs(u) and abs(u) are -u and u
      root = factors(root).reduce((acc, q) => multiply(acc, car(q) === symbol(ABS) ? cadr(q) : q), Constants.one);
      return [negate(root), root];
    }
    return [root];
  }
  const r = roots(p, y);
  return istensor(r) ? r.tensor.elem : [r];
}

// exp(I), with each term k log(u), k free of vars, as u^k
// ponytail: abs(u) in the log is dropped, the sign is constant where the
// solution lives and the constant C absorbs it
function expOf(I: U, ...vars: U[]): U {
  return terms(I).reduce((acc: U, t) => {
    const log = factors(t).find(isLog);
    const k = log && divide(t, log);
    return multiply(acc, log && freeOf(k, ...vars) ? power(stripAbs(cadr(log)), k) : exponential(t));
  }, Constants.one);
}

const makeCall = (name: string, arg: U): U =>
  new Cons(symbol(name), new Cons(arg, symbol(NIL)));

export function stripAbs(p: U): U {
  const strip = (q: U): U =>
    car(q) === symbol(ABS) ? strip(cadr(q)) : iscons(q) ? new Cons(strip(car(q)), strip(cdr(q))) : q;
  return Eval(strip(p));
}

// The constants C1..Cn of each solution fitted to the conditions one by
// one: a condition is solved for a constant, linearly if possible, else by
// solve, where several values give several solutions. The constants that
// stay are renumbered from C1. A solution the conditions contradict drops
// out.
function fitAll(sols: U[], x: U, n: number, conds: Condition[]): U[] {
  if (conds.length === 0) {
    return sols;
  }
  const Cs = Array.from({ length: n }, (_, i) => constant(i + 1));
  const fitted = sols.reduce((acc: U[], sol) => acc.concat(fit(sol, x, Cs, conds)), []);
  return fitted.map((sol) => {
    Cs.filter((C) => Find(sol, C)).forEach((C, i) => {
      sol = subst(sol, C, constant(i + 1));
    });
    return simplify(Eval(sol));
  });
}

function fit(sol: U, x: U, Cs: U[], conds: Condition[]): U[] {
  if (conds.length === 0) {
    return [sol];
  }
  let eq: U;
  try {
    eq = subtract(atOrder(sol, x, conds[0]), conds[0].value);
  } catch (e) {
    stop('dsolve: the solution ' + sol + ' has no value at ' + x + ' = ' + conds[0].at);
  }
  if (isZero(eq)) {
    return fit(sol, x, Cs, conds.slice(1));
  }
  const open = Cs.filter((C) => Find(eq, C));
  for (const solveFor of [linearConstant, solvedFor]) {
    for (const C of open) {
      const values = solveFor(eq, C);
      if (values.length > 0) {
        return values.reduce(
          (acc: U[], v) => acc.concat(fit(Eval(subst(sol, C, v)), x, Cs, conds.slice(1))),
          []
        );
      }
    }
  }
  if (open.length > 0) {
    stop('dsolve: cannot fit the constants to the condition at ' + conds[0].at);
  }
  return [];
}

function linearConstant(eq: U, C: U): U[] {
  const lin = linear(eq, C);
  return lin === null || isZero(lin[0]) ? [] : [divide(negate(lin[1]), lin[0])];
}

function solvedFor(eq: U, C: U): U[] {
  try {
    return tidySolutions(solveEquation(eq, C));
  } catch (e) {
    return [];
  }
}

// C1 = H(x0, y0) for the relation H(x, y) = C1 of a separable equation
function initialConstant(H: U, y: U, x: U, conds: Condition[]): U {
  if (conds.length !== 1 || conds[0].order !== 0) {
    stop('dsolve: a first-order equation takes one initial condition y(x0)=y0');
  }
  return Eval(subst(subst(H, y, conds[0].value), x, conds[0].at));
}

// the branches that meet the conditions
function keepSatisfying(sols: U[], x: U, conds: Condition[]): U[] {
  return sols.filter((sol) =>
    conds.every((c) => {
      const d = subtract(atOrder(sol, x, c), c.value);
      return isZero(d) || constantSign(d) === 0; // log(...) of nested roots
    })
  );
}

function atOrder(sol: U, x: U, c: Condition): U {
  let d = istensor(sol) ? sol.tensor.elem[c.index] : sol; // a system
  d = beforeJump(d, x, c.at);
  // constant beside x0, the jumps of the terms cancel there
  d = Eval(steps(d, x).reduce((p, step) => subst(p, step, Eval(subst(step, x, c.at))), d));
  for (let i = 0; i < c.order; i++) {
    d = derivative(d, x);
  }
  return at(d, x, c.at);
}
