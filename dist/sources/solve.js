"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.solveLinearSystem = exports.Eval_solve = void 0;
const defs_1 = require("../runtime/defs");
const alloc_1 = require("../runtime/alloc");
const run_1 = require("../runtime/run");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const at_1 = require("./at");
const derivative_1 = require("./derivative");
const decimals_1 = require("./decimals");
const det_1 = require("./det");
const eval_1 = require("./eval");
const float_1 = require("./float");
const inner_1 = require("./inner");
const inv_1 = require("./inv");
const is_1 = require("./is");
const gcd_1 = require("./gcd");
const multiply_1 = require("./multiply");
const assume_1 = require("./assume");
const coeff_1 = require("./coeff");
const misc_1 = require("./misc");
const resultant_1 = require("./resultant");
const roots_1 = require("./roots");
const rref_1 = require("./rref");
const scan_1 = require("./scan");
const simplify_1 = require("./simplify");
const solve_inequality_1 = require("./solve_inequality");
const solve_transcendental_1 = require("./solve_transcendental");
const subst_1 = require("./subst");
const guess_1 = require("./guess");
const tensor_1 = require("./tensor");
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
function Eval_solve(p1) {
    return at_1.evalFree(p1, (p) => float_1.evalExactly(decimals_1.withDecimals(solve), p));
}
exports.Eval_solve = Eval_solve;
function solve(p1) {
    // A literal list of equations is converted element-wise before anything is
    // evaluated: Eval of [x+y=3] would treat x+y=3 as a function definition.
    const eqsArg = defs_1.cadr(p1);
    const vars = eval_1.Eval(defs_1.caddr(p1));
    if (isInequality(eqsArg)) {
        const x = vars === symbol_1.symbol(defs_1.NIL)
            ? guess_1.guess(add_1.subtract(eval_1.Eval(defs_1.cadr(eqsArg)), eval_1.Eval(defs_1.caddr(eqsArg))))
            : vars;
        return solve_inequality_1.solveInequality(eqsArg, x, integerOfFamily(p1, eqsArg));
    }
    // a list of inequalities in one variable: where all of them hold
    if (defs_1.istensor(eqsArg) && eqsArg.elem.length > 0 && eqsArg.elem.every(isInequality)) {
        const first = eqsArg.elem[0];
        const x = vars === symbol_1.symbol(defs_1.NIL)
            ? guess_1.guess(add_1.subtract(eval_1.Eval(defs_1.cadr(first)), eval_1.Eval(defs_1.caddr(first))))
            : vars;
        return solve_inequality_1.solveInequalities(eqsArg.elem, x, integerOfFamily(p1, eqsArg));
    }
    if (defs_1.istensor(eqsArg) || defs_1.istensor(vars)) {
        const one = defs_1.istensor(eqsArg) ? undefined : roots_1.equationToExpr(eqsArg);
        const eqs = defs_1.istensor(eqsArg)
            ? scan_1.build_tensor(eqsArg.elem.map(roots_1.equationToExpr))
            : defs_1.istensor(one)
                ? one
                : scan_1.build_tensor([one]);
        return solveLinearSystem(eqs, defs_1.istensor(vars)
            ? vars
            : scan_1.build_tensor(vars === symbol_1.symbol(defs_1.NIL) ? freeSymbols(eqs) : [vars]));
    }
    const [POLY1, X1] = roots_1.normalizeEquation(p1);
    if (!find_1.Find(POLY1, X1)) {
        run_1.stop('solve: 1st argument does not contain the variable ' + X1);
    }
    if (is_1.ispolyexpandedform(POLY1, X1)) {
        return roots_1.keepAssumedRoots(roots_1.roots(POLY1, X1), X1, 'solve');
    }
    const family = integerOfFamily(p1, POLY1);
    // floor(x) = 2 holds on an interval
    const step = solve_inequality_1.solveStep(POLY1, X1);
    if (step) {
        return step;
    }
    const intervals = solve_inequality_1.solveStepIntervals(POLY1, X1, family) || solve_inequality_1.solveIntervals(POLY1, X1);
    if (intervals) {
        return intervals;
    }
    const sols = solve_transcendental_1.tidySolutions(solve_transcendental_1.solveWithFamily(POLY1, X1, family), family);
    if (sols.length === 0) {
        run_1.stop('solve: no solution');
    }
    return roots_1.keepAssumedRoots(sols.length === 1 ? sols[0] : scan_1.build_tensor(sols), X1, 'solve');
}
function isInequality(p) {
    return (defs_1.iscons(p) &&
        [defs_1.TESTLT, defs_1.TESTLE, defs_1.TESTGT, defs_1.TESTGE].some((op) => defs_1.car(p) === symbol_1.symbol(op)));
}
// Variables in order of first appearance.
// solve(eq, x, n): n names the integer of a periodic solution family
function integerOfFamily(p1, E) {
    if (defs_1.cadddr(p1) === symbol_1.symbol(defs_1.NIL)) {
        return undefined;
    }
    const n = eval_1.Eval(defs_1.cadddr(p1));
    if (!symbol_1.is_usr_symbol(n)) {
        run_1.stop('solve: 3rd argument must be a symbol');
    }
    if (find_1.Find(E, n)) {
        run_1.stop(`solve: the parameter ${n} occurs in the equation`);
    }
    return n;
}
function freeSymbols(p) {
    const acc = [];
    symbol_1.collectUserSymbols(p, acc);
    return acc;
}
// Returns the solution vector in variable order. Coefficients come from the
// derivatives, constants from the equations at all-zero variables; rebuilding
// each equation from those and comparing catches any nonlinear term, which
// hands the system to solvePolySystem.
function solveLinearSystem(eqs, vars) {
    const n = vars.nelem;
    if (!vars.elem.every(defs_1.issymbol) || new Set(vars.elem).size !== n) {
        run_1.stop('solve: variables must be distinct symbols');
    }
    const m = eqs.nelem;
    const A = alloc_1.alloc_tensor(m * n);
    A.ndim = 2;
    A.dim = [m, n];
    const b = alloc_1.alloc_tensor(m);
    b.ndim = 1;
    b.dim = [m];
    const exprs = eqs.elem.map((e) => defs_1.car(e) === symbol_1.symbol(defs_1.TESTEQ) ? add_1.subtract(defs_1.cadr(e), defs_1.caddr(e)) : e);
    let linear = true;
    exprs.forEach((eq, i) => {
        let rebuilt = eval_1.Eval(vars.elem.reduce((acc, v) => subst_1.subst(acc, v, defs_1.Constants.zero), eq));
        b.elem[i] = multiply_1.negate(rebuilt);
        vars.elem.forEach((v, j) => {
            const c = derivative_1.derivative(eq, v);
            A.elem[i * n + j] = c;
            rebuilt = add_1.add(rebuilt, multiply_1.multiply(c, v));
        });
        linear = linear && is_1.isZeroAtomOrTensor(simplify_1.simplify(add_1.subtract(rebuilt, eq)));
    });
    if (!linear) {
        return solvePolySystemMatrix(exprs, vars.elem);
    }
    tensor_1.check_tensor_dimensions(A);
    tensor_1.check_tensor_dimensions(b);
    // det of a singular matrix of floats may be 1e-18
    const floats = A.elem.every(defs_1.isNumericAtom) && A.elem.some(defs_1.isdouble);
    const solution = m === n && !floats && !is_1.isZeroAtomOrTensor(det_1.det(A))
        ? inner_1.inner(inv_1.inv(A), b)
        : solveByElimination(A, b, vars);
    vars.elem.forEach((v, i) => {
        if (assume_1.violatesAssumptions(solution.elem[i], v)) {
            run_1.stop(`solve: no solution satisfies the assumptions about ${v}`);
        }
    });
    return solution;
}
exports.solveLinearSystem = solveLinearSystem;
// Any number of equations: a variable without a pivot is free and stands for
// itself, x+y = 1 for [x,y] gives [1-y,y].
function solveByElimination(A, b, vars) {
    const [m, n] = A.dim;
    const [rows, pivots] = rref_1.rowReduce(rref_1.matrix(b.elem.map((bi, i) => [...A.elem.slice(i * n, (i + 1) * n), bi])));
    if (pivots.includes(n)) {
        stopUnsolvable([...A.elem, ...b.elem].some(assume_1.hasSymbol));
    }
    const free = vars.elem.map((_, j) => j).filter((j) => !pivots.includes(j));
    return scan_1.build_tensor(vars.elem.map((v, j) => {
        const row = rows[pivots.indexOf(j)];
        return free.includes(j)
            ? v
            : free.reduce((acc, k) => add_1.subtract(acc, multiply_1.multiply(row[k], vars.elem[k])), row[n]);
    }));
}
// x+y = a, x+y = b is solvable for a = b, which is not known
function stopUnsolvable(hasParameters) {
    run_1.stop(`solve: system has no solution${hasParameters ? ' for general parameters' : ''}`);
}
// Solutions as a matrix, one row per solution, even for a single one.
function solvePolySystemMatrix(eqs, vars) {
    const rows = (isPolySystem(eqs, vars) ? solvePolySystem : solveMixedSystem)(eqs, vars)
        .sort(cmpRows)
        .filter((r, i, all) => i === 0 || cmpRows(r, all[i - 1]) !== 0);
    if (rows.length === 0) {
        stopUnsolvable(freeSymbols(scan_1.build_tensor(eqs)).some((s) => !vars.includes(s)));
    }
    const kept = rows.filter((r) => !r.some((value, i) => assume_1.violatesAssumptions(value, vars[i])));
    if (kept.length === 0) {
        run_1.stop('solve: no solution satisfies the assumptions about ' + vars.join(','));
    }
    return rref_1.matrix(kept);
}
function isPolySystem(eqs, vars) {
    return eqs.every((e) => vars.every((v) => !find_1.Find(e, v) || is_1.ispolyexpandedform(e, v)));
}
// Equations with exp(x), sin(x), ...: one equation is solved for one variable,
// the result is put into the others, until a polynomial system is left. First
// equations in a single variable, then those linear in one, then any.
// shortcut: sin, cos, tan give their principal solutions only, solve with the
// family integer n here when all solutions of a period are needed.
function solveMixedSystem(system, vars) {
    const eqs = system.filter((e) => vars.some((v) => find_1.Find(e, v)) || !vanishes(e));
    if (eqs.some((e) => !vars.some((v) => find_1.Find(e, v)))) {
        return [];
    }
    if (eqs.length === 0) {
        if (vars.length > 0) {
            run_1.stop('solve: system has infinitely many solutions');
        }
        return [[]];
    }
    if (isPolySystem(eqs, vars)) {
        return solvePolySystem(eqs, vars);
    }
    // the rows of the system without eq, with value in place of v
    const replace = (eq, v, value) => {
        const others = eqs.filter((e) => e !== eq).map((e) => eval_1.Eval(subst_1.subst(e, v, value)));
        const rest = vars.filter((w) => w !== v);
        return solveMixedSystem(others, rest).map((row) => {
            const full = [...row];
            const own = rest.reduce((acc, w, i) => subst_1.subst(acc, w, row[i]), value);
            full.splice(vars.indexOf(v), 0, simplify_1.simplify(eval_1.Eval(own)));
            return full;
        });
    };
    const attempts = [];
    const solved = (eq, v) => () => solve_transcendental_1.solveEquation(eq, v).reduce((acc, s) => acc.concat(replace(eq, v, s)), []);
    const inVars = (p) => vars.filter((v) => find_1.Find(p, v));
    eqs.filter((e) => inVars(e).length === 1).forEach((e) => attempts.push(solved(e, inVars(e)[0])));
    const linear = [];
    eqs.forEach((e) => inVars(e).forEach((v) => {
        const c = derivative_1.derivative(e, v);
        if (find_1.Find(c, v)) {
            return;
        }
        const rest = eval_1.Eval(subst_1.subst(e, v, defs_1.Constants.zero));
        const value = () => replace(e, v, multiply_1.negate(multiply_1.divide(rest, c)));
        if (inVars(c).length === 0) {
            attempts.push(value);
        }
        else {
            // c*v + rest = 0 also holds for c = rest = 0
            linear.push(() => value().concat(solveMixedSystem([c, rest, ...eqs.filter((q) => q !== e)], vars)));
        }
    }));
    attempts.push(...linear);
    eqs.forEach((e) => inVars(e).forEach((v) => attempts.push(solved(e, v))));
    for (const attempt of attempts) {
        let rows;
        try {
            rows = attempt();
        }
        catch (e) {
            run_1.check_esc_flag(); // the time limit is no reason to try the next one
            continue;
        }
        return rows.filter((row) => eqs.every((e) => {
            const at = vars.reduce((acc, w, i) => subst_1.subst(acc, w, row[i]), e);
            return solve_transcendental_1.holds(at, vars[0], row[0]);
        }));
    }
    return run_1.stop(eqs.length < vars.length
        ? 'solve: system has infinitely many solutions'
        : 'solve: cannot solve the system');
}
function cmpRows(a, b) {
    for (let i = 0; i < a.length; i++) {
        const c = misc_1.cmp_expr(a[i], b[i]);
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
function solvePolySystem(eqs, vars) {
    const v = vars[vars.length - 1];
    const rest = vars.slice(0, -1);
    const split = splitByCommonFactor(eqs, v);
    if (split) {
        return solvePolySystem(split[0], vars).concat(solvePolySystem(split[1], vars));
    }
    const partials = rest.length === 0 ? [[]] : solvePolySystem(eliminate(eqs, v), rest);
    const elim = pivotFor(eqs, v);
    const leading = elim === undefined ? undefined : coeff_1.coeff(elim, v).slice(-1)[0];
    const rows = [];
    for (const partial of partials) {
        const sub = eqs.map((e) => eval_1.Eval(rest.reduce((acc, w, i) => subst_1.subst(acc, w, partial[i]), e)));
        const pivot = pivotFor(sub, v);
        if (pivot === undefined) {
            if (sub.every((e) => is_1.isZeroAtomOrTensor(simplify_1.simplify(e)))) {
                run_1.stop('solve: system has infinitely many solutions');
            }
            continue;
        }
        // The resultants of elim vanish at partial and elim keeps its degree in v
        // there (number as leading coefficient): elim shares a root with every
        // other equation, so a single root is a solution without a back check.
        // That check fails for nested radicals of negative numbers, which
        // neither simplify nor the certified (real) digits can bring to 0.
        if (rest.length && leading && defs_1.isNumericAtom(leading) && !is_1.isZeroAtomOrTensor(leading)) {
            const only = roots_1.rootsList(sub[eqs.indexOf(elim)], v);
            if (only.length === 1) {
                rows.push([...partial, only[0]]);
                continue;
            }
        }
        // the roots of pivot need no check against pivot itself
        for (const r of roots_1.rootsList(pivot, v)) {
            if (sub.every((e) => e === pivot || vanishes(eval_1.Eval(subst_1.subst(e, v, r))))) {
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
function vanishes(e) {
    const sign = assume_1.hasSymbol(e) ? undefined : assume_1.constantSign(e);
    return sign !== undefined ? sign === 0 : is_1.isZeroAtomOrTensor(simplify_1.simplify(e));
}
function eliminate(eqs, v) {
    const pivot = pivotFor(eqs, v);
    return eqs
        .filter((e) => e !== pivot)
        .map((g) => {
        if (!find_1.Find(g, v)) {
            return g;
        }
        return resultant_1.resultant(pivot, g, v);
    });
}
// Two equations p = 0, q = 0 with a common factor h in v have no useful
// resultant. Either h = 0 or p/h = q/h = 0: two smaller systems.
function splitByCommonFactor(eqs, v) {
    const p = pivotFor(eqs, v);
    const q = eqs.find((e) => e !== p && find_1.Find(e, v) && is_1.isZeroAtomOrTensor(resultant_1.resultant(p, e, v)));
    if (q === undefined) {
        return undefined;
    }
    const h = gcd_1.gcd(p, q);
    if (!find_1.Find(h, v)) {
        run_1.stop('solve: cannot separate the equations of the system');
    }
    const others = eqs.filter((e) => e !== p && e !== q);
    const over = (e) => defs_1.doexpand(eval_1.Eval, simplify_1.simplify(multiply_1.divide(e, h)));
    return [
        [...others, h],
        [...others, over(p), over(q)]
    ];
}
// The equation of lowest degree in v, undefined if none contains v.
function pivotFor(eqs, v) {
    const degree = (e) => coeff_1.coeff(e, v).length;
    return eqs
        .filter((e) => find_1.Find(e, v))
        .reduce((best, e) => (best === undefined || degree(e) < degree(best) ? e : best), undefined);
}
