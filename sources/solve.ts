import {
  cadddr,
  caddr,
  cadr,
  car,
  Constants,
  doexpand,
  iscons,
  isdouble,
  isNumericAtom,
  issymbol,
  istensor,
  NIL,
  Tensor,
  TESTEQ,
  TESTGE,
  TESTGT,
  TESTLE,
  TESTLT,
  U
} from '../runtime/defs';
import { alloc_tensor } from '../runtime/alloc';
import { check_esc_flag, stop } from '../runtime/run';
import { Find } from '../runtime/find';
import { collectUserSymbols, is_usr_symbol, symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { evalFree } from './at';
import { derivative } from './derivative';
import { withDecimals } from './decimals';
import { det } from './det';
import { Eval } from './eval';
import { evalExactly } from './float';
import { inner } from './inner';
import { inv } from './inv';
import { ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { gcd } from './gcd';
import { divide, multiply, negate } from './multiply';
import { constantSign, hasSymbol, violatesAssumptions } from './assume';
import { coeff } from './coeff';
import { cmp_expr } from './misc';
import { resultant } from './resultant';
import {
  equationToExpr,
  keepAssumedRoots,
  normalizeEquation,
  roots,
  rootsList
} from './roots';
import { matrix, rowReduce } from './rref';
import { build_tensor } from './scan';
import { simplify } from './simplify';
import { solveInequalities, solveInequality, solveIntervals, solveStep, solveStepIntervals } from './solve_inequality';
import { holds, solveEquation, solveWithFamily, tidySolutions } from './solve_transcendental';
import { subst } from './subst';
import { guess } from './guess';
import { check_tensor_dimensions } from './tensor';

// solve(expr, x) / solve(lhs == rhs, x): polynomial equations go to roots()
// (see roots.ts), everything else to solveEquation (solve_transcendental.ts)
// and inequalities to solveInequality (solve_inequality.ts).
//
// solve([eq1, eq2, ...], [x, y, ...]): linear system, see solveLinearSystem,
// or polynomial system, see solvePolySystem. Equations may use = or ==;
// without the variable list the variables are collected from the equations
// in order of first appearance.
// float(solve(...)) solves exactly and converts the solutions afterwards:
// the polynomial routines cannot work with float coefficients
export function Eval_solve(p1: U) {
  return evalFree(p1, (p) => evalExactly(withDecimals(solve), p));
}

function solve(p1: U): U {
  // A literal list of equations is converted element-wise before anything is
  // evaluated: Eval of [x+y=3] would treat x+y=3 as a function definition.
  const eqsArg = cadr(p1);
  const vars = Eval(caddr(p1));
  if (isInequality(eqsArg)) {
    const x =
      vars === symbol(NIL)
        ? guess(subtract(Eval(cadr(eqsArg)), Eval(caddr(eqsArg))))
        : vars;
    return solveInequality(eqsArg, x, integerOfFamily(p1, eqsArg));
  }
  // a list of inequalities in one variable: where all of them hold
  if (istensor(eqsArg) && eqsArg.elem.length > 0 && eqsArg.elem.every(isInequality)) {
    const first = eqsArg.elem[0];
    const x =
      vars === symbol(NIL)
        ? guess(subtract(Eval(cadr(first)), Eval(caddr(first))))
        : vars;
    return solveInequalities(eqsArg.elem, x, integerOfFamily(p1, eqsArg));
  }
  if (istensor(eqsArg) || istensor(vars)) {
    const one = istensor(eqsArg) ? undefined : equationToExpr(eqsArg);
    const eqs = istensor(eqsArg)
      ? build_tensor(eqsArg.elem.map(equationToExpr))
      : istensor(one)
      ? one
      : build_tensor([one]);
    return solveLinearSystem(
      eqs,
      istensor(vars)
        ? vars
        : build_tensor(vars === symbol(NIL) ? freeSymbols(eqs) : [vars])
    );
  }

  const [POLY1, X1] = normalizeEquation(p1);

  if (!Find(POLY1, X1)) {
    stop('solve: 1st argument does not contain the variable ' + X1);
  }
  if (ispolyexpandedform(POLY1, X1)) {
    return keepAssumedRoots(roots(POLY1, X1), X1, 'solve');
  }
  const family = integerOfFamily(p1, POLY1);
  // floor(x) = 2 holds on an interval
  const step = solveStep(POLY1, X1);
  if (step) {
    return step;
  }
  const intervals = solveStepIntervals(POLY1, X1, family) || solveIntervals(POLY1, X1);
  if (intervals) {
    return intervals;
  }
  const sols = tidySolutions(solveWithFamily(POLY1, X1, family), family);
  if (sols.length === 0) {
    stop('solve: no solution');
  }
  return keepAssumedRoots(
    sols.length === 1 ? sols[0] : build_tensor(sols),
    X1,
    'solve'
  );
}

function isInequality(p: U): boolean {
  return (
    iscons(p) &&
    [TESTLT, TESTLE, TESTGT, TESTGE].some((op) => car(p) === symbol(op))
  );
}

// Variables in order of first appearance.
// solve(eq, x, n): n names the integer of a periodic solution family
function integerOfFamily(p1: U, E: U): U | undefined {
  if (cadddr(p1) === symbol(NIL)) {
    return undefined;
  }
  const n = Eval(cadddr(p1));
  if (!is_usr_symbol(n)) {
    stop('solve: 3rd argument must be a symbol');
  }
  if (Find(E, n)) {
    stop(`solve: the parameter ${n} occurs in the equation`);
  }
  return n;
}

function freeSymbols(p: U): U[] {
  const acc: U[] = [];
  collectUserSymbols(p, acc);
  return acc;
}

// Returns the solution vector in variable order. Coefficients come from the
// derivatives, constants from the equations at all-zero variables; rebuilding
// each equation from those and comparing catches any nonlinear term, which
// hands the system to solvePolySystem.
export function solveLinearSystem(eqs: Tensor, vars: Tensor): U {
  const n = vars.nelem;
  if (!vars.elem.every(issymbol) || new Set(vars.elem).size !== n) {
    stop('solve: variables must be distinct symbols');
  }
  const m = eqs.nelem;
  const A = alloc_tensor(m * n);
  A.ndim = 2;
  A.dim = [m, n];
  const b = alloc_tensor(m);
  b.ndim = 1;
  b.dim = [m];

  const exprs = eqs.elem.map((e) =>
    car(e) === symbol(TESTEQ) ? subtract(cadr(e), caddr(e)) : e
  );
  let linear = true;
  exprs.forEach((eq, i) => {
    let rebuilt = Eval(
      vars.elem.reduce((acc, v) => subst(acc, v, Constants.zero), eq)
    );
    b.elem[i] = negate(rebuilt);
    vars.elem.forEach((v, j) => {
      const c = derivative(eq, v);
      A.elem[i * n + j] = c;
      rebuilt = add(rebuilt, multiply(c, v));
    });
    linear = linear && isZeroAtomOrTensor(simplify(subtract(rebuilt, eq)));
  });
  if (!linear) {
    return solvePolySystemMatrix(exprs, vars.elem);
  }
  check_tensor_dimensions(A);
  check_tensor_dimensions(b);

  // det of a singular matrix of floats may be 1e-18
  const floats = A.elem.every(isNumericAtom) && A.elem.some(isdouble);
  const solution =
    m === n && !floats && !isZeroAtomOrTensor(det(A))
      ? (inner(inv(A), b) as Tensor)
      : solveByElimination(A, b, vars);
  vars.elem.forEach((v, i) => {
    if (violatesAssumptions(solution.elem[i], v)) {
      stop(`solve: no solution satisfies the assumptions about ${v}`);
    }
  });
  return solution;
}

// Any number of equations: a variable without a pivot is free and stands for
// itself, x+y = 1 for [x,y] gives [1-y,y].
function solveByElimination(A: Tensor, b: Tensor, vars: Tensor): Tensor {
  const [m, n] = A.dim;
  const [rows, pivots] = rowReduce(
    matrix(b.elem.map((bi, i) => [...A.elem.slice(i * n, (i + 1) * n), bi]))
  );
  if (pivots.includes(n)) {
    stopUnsolvable([...A.elem, ...b.elem].some(hasSymbol));
  }
  const free = vars.elem.map((_, j) => j).filter((j) => !pivots.includes(j));
  return build_tensor(
    vars.elem.map((v, j) => {
      const row = rows[pivots.indexOf(j)];
      return free.includes(j)
        ? v
        : free.reduce((acc: U, k) => subtract(acc, multiply(row[k], vars.elem[k])), row[n]);
    })
  ) as Tensor;
}

// x+y = a, x+y = b is solvable for a = b, which is not known
function stopUnsolvable(hasParameters: boolean): never {
  stop(`solve: system has no solution${hasParameters ? ' for general parameters' : ''}`);
}

// Solutions as a matrix, one row per solution, even for a single one.
function solvePolySystemMatrix(eqs: U[], vars: U[]): U {
  const rows = (isPolySystem(eqs, vars) ? solvePolySystem : solveMixedSystem)(eqs, vars)
    .sort(cmpRows)
    .filter((r, i, all) => i === 0 || cmpRows(r, all[i - 1]) !== 0);
  if (rows.length === 0) {
    stopUnsolvable(freeSymbols(build_tensor(eqs)).some((s) => !vars.includes(s)));
  }
  const kept = rows.filter(
    (r) => !r.some((value, i) => violatesAssumptions(value, vars[i]))
  );
  if (kept.length === 0) {
    stop('solve: no solution satisfies the assumptions about ' + vars.join(','));
  }
  return matrix(kept);
}

function isPolySystem(eqs: U[], vars: U[]): boolean {
  return eqs.every((e) => vars.every((v) => !Find(e, v) || ispolyexpandedform(e, v)));
}

// Equations with exp(x), sin(x), ...: one equation is solved for one variable,
// the result is put into the others, until a polynomial system is left. First
// equations in a single variable, then those linear in one, then any.
// shortcut: sin, cos, tan give their principal solutions only, solve with the
// family integer n here when all solutions of a period are needed.
function solveMixedSystem(system: U[], vars: U[]): U[][] {
  const eqs = system.filter((e) => vars.some((v) => Find(e, v)) || !vanishes(e));
  if (eqs.some((e) => !vars.some((v) => Find(e, v)))) {
    return [];
  }
  if (eqs.length === 0) {
    if (vars.length > 0) {
      stop('solve: system has infinitely many solutions');
    }
    return [[]];
  }
  if (isPolySystem(eqs, vars)) {
    return solvePolySystem(eqs, vars);
  }

  // the rows of the system without eq, with value in place of v
  const replace = (eq: U, v: U, value: U): U[][] => {
    const others = eqs.filter((e) => e !== eq).map((e) => Eval(subst(e, v, value)));
    const rest = vars.filter((w) => w !== v);
    return solveMixedSystem(others, rest).map((row) => {
      const full = [...row];
      const own = rest.reduce((acc, w, i) => subst(acc, w, row[i]), value);
      full.splice(vars.indexOf(v), 0, simplify(Eval(own)));
      return full;
    });
  };
  const attempts: (() => U[][])[] = [];
  const solved = (eq: U, v: U) => () =>
    solveEquation(eq, v).reduce<U[][]>((acc, s) => acc.concat(replace(eq, v, s)), []);
  const inVars = (p: U) => vars.filter((v) => Find(p, v));
  eqs.filter((e) => inVars(e).length === 1).forEach((e) => attempts.push(solved(e, inVars(e)[0])));
  const linear: (() => U[][])[] = [];
  eqs.forEach((e) =>
    inVars(e).forEach((v) => {
      const c = derivative(e, v);
      if (Find(c, v)) {
        return;
      }
      const rest = Eval(subst(e, v, Constants.zero));
      const value = () => replace(e, v, negate(divide(rest, c)));
      if (inVars(c).length === 0) {
        attempts.push(value);
      } else {
        // c*v + rest = 0 also holds for c = rest = 0
        linear.push(() =>
          value().concat(solveMixedSystem([c, rest, ...eqs.filter((q) => q !== e)], vars))
        );
      }
    })
  );
  attempts.push(...linear);
  eqs.forEach((e) => inVars(e).forEach((v) => attempts.push(solved(e, v))));

  for (const attempt of attempts) {
    let rows: U[][];
    try {
      rows = attempt();
    } catch (e) {
      check_esc_flag(); // the time limit is no reason to try the next one
      continue;
    }
    return rows.filter((row) =>
      eqs.every((e) => {
        const at = vars.reduce((acc, w, i) => subst(acc, w, row[i]), e);
        return holds(at, vars[0], row[0]);
      })
    );
  }
  return stop(
    eqs.length < vars.length
      ? 'solve: system has infinitely many solutions'
      : 'solve: cannot solve the system'
  );
}

function cmpRows(a: U[], b: U[]): number {
  for (let i = 0; i < a.length; i++) {
    const c = cmp_expr(a[i], b[i]);
    if (c !== 0) {
      return c;
    }
  }
  return 0;
}

// Rows of values in variable order. The last variable is eliminated with
// resultants against the equation of lowest degree in it, the smaller system
// is solved recursively, then each of its solutions is substituted back and
// the roots in the last variable that satisfy every equation are kept:
// the resultant can have roots that extend to no common solution.
function solvePolySystem(eqs: U[], vars: U[]): U[][] {
  const v = vars[vars.length - 1];
  const rest = vars.slice(0, -1);
  const split = splitByCommonFactor(eqs, v);
  if (split) {
    return solvePolySystem(split[0], vars).concat(solvePolySystem(split[1], vars));
  }
  const partials = rest.length === 0 ? [[]] : solvePolySystem(eliminate(eqs, v), rest);
  const elim = pivotFor(eqs, v);
  const leading = elim === undefined ? undefined : coeff(elim, v).slice(-1)[0];
  const rows: U[][] = [];
  for (const partial of partials) {
    const sub = eqs.map((e) =>
      Eval(rest.reduce((acc, w, i) => subst(acc, w, partial[i]), e))
    );
    const pivot = pivotFor(sub, v);
    if (pivot === undefined) {
      if (sub.every((e) => isZeroAtomOrTensor(simplify(e)))) {
        stop('solve: system has infinitely many solutions');
      }
      continue;
    }
    // The resultants of elim vanish at partial and elim keeps its degree in v
    // there (number as leading coefficient): elim shares a root with every
    // other equation, so a single root is a solution without a back check.
    // That check fails for nested radicals of negative numbers, which
    // neither simplify nor the certified (real) digits can bring to 0.
    if (rest.length && leading && isNumericAtom(leading) && !isZeroAtomOrTensor(leading)) {
      const only = rootsList(sub[eqs.indexOf(elim!)], v);
      if (only.length === 1) {
        rows.push([...partial, only[0]]);
        continue;
      }
    }
    // the roots of pivot need no check against pivot itself
    for (const r of rootsList(pivot, v)) {
      if (sub.every((e) => e === pivot || vanishes(Eval(subst(e, v, r))))) {
        rows.push([...partial, r]);
      }
    }
  }
  return rows;
}

// A real constant by its certified digits, simplify reaches 0 only for the
// nested radicals it can denest. A wrong 0 would need an algebraic number of
// the resultant's small degree within 10^-100 of 0. Complex values and
// parameters: simplify.
function vanishes(e: U): boolean {
  const sign = hasSymbol(e) ? undefined : constantSign(e);
  return sign !== undefined ? sign === 0 : isZeroAtomOrTensor(simplify(e));
}

function eliminate(eqs: U[], v: U): U[] {
  const pivot = pivotFor(eqs, v);
  return eqs
    .filter((e) => e !== pivot)
    .map((g) => {
      if (!Find(g, v)) {
        return g;
      }
      return resultant(pivot, g, v);
    });
}

// Two equations p = 0, q = 0 with a common factor h in v have no useful
// resultant. Either h = 0 or p/h = q/h = 0: two smaller systems.
function splitByCommonFactor(eqs: U[], v: U): [U[], U[]] | undefined {
  const p = pivotFor(eqs, v);
  const q = eqs.find((e) => e !== p && Find(e, v) && isZeroAtomOrTensor(resultant(p, e, v)));
  if (q === undefined) {
    return undefined;
  }
  const h = gcd(p, q);
  if (!Find(h, v)) {
    stop('solve: cannot separate the equations of the system');
  }
  const others = eqs.filter((e) => e !== p && e !== q);
  const over = (e: U) => doexpand(Eval, simplify(divide(e, h)));
  return [
    [...others, h],
    [...others, over(p), over(q)]
  ];
}

// The equation of lowest degree in v, undefined if none contains v.
function pivotFor(eqs: U[], v: U): U | undefined {
  const degree = (e: U) => coeff(e, v).length;
  return eqs
    .filter((e) => Find(e, v))
    .reduce<U | undefined>((best, e) => (best === undefined || degree(e) < degree(best) ? e : best), undefined);
}
