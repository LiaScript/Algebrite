"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stripAbs = exports.dsolve = exports.Eval_dsolve = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const at_1 = require("./at");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const denominator_1 = require("./denominator");
const det_1 = require("./det");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const dsolve_ansatz_1 = require("./dsolve_ansatz");
const dsolve_order2_1 = require("./dsolve_order2");
const factor_1 = require("./factor");
const float_1 = require("./float");
const imag_1 = require("./imag");
const fourier_1 = require("./fourier");
const integral_1 = require("./integral");
const assume_1 = require("./assume");
const is_1 = require("./is");
const laplace_1 = require("./laplace");
const lcm_1 = require("./lcm");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const piecewise_1 = require("./piecewise");
const power_1 = require("./power");
const rationalize_1 = require("./rationalize");
const real_1 = require("./real");
const resultant_1 = require("./resultant");
const roots_1 = require("./roots");
const rref_1 = require("./rref");
const scan_1 = require("./scan");
const simplify_1 = require("./simplify");
const solve_1 = require("./solve");
const solve_transcendental_1 = require("./solve_transcendental");
const subst_1 = require("./subst");
function Eval_dsolve(p1) {
    // after x=2 the value y(2) of the solution; y itself may have a value too
    const Y = defs_1.caddr(p1);
    const calls = (defs_1.istensor(Y) ? Y.tensor.elem : [Y]).filter(defs_1.iscons);
    const names = at_1.boundToValue(calls.map(defs_1.car).filter(symbol_1.is_usr_symbol));
    const bound = at_1.boundToValue(calls.map(defs_1.cadr));
    return symbol_1.withFreeVariables(names, () => at_1.evalFreeThenAt(bound, () => float_1.evalExactly((p) => evalDsolve(p, bound), p1)));
}
exports.Eval_dsolve = Eval_dsolve;
function evalDsolve(p1, bound) {
    const used = [];
    symbol_1.collectUserSymbols(p1, used);
    takenConstants = used.map((v) => /^C(\d+)$/.exec(v.toString())).map((m) => (m ? +m[1] : 0));
    const Y = eval_1.Eval(defs_1.caddr(p1));
    const Ys = defs_1.istensor(Y) ? Y.tensor.elem : [Y];
    if (!Ys.every((F) => defs_1.iscons(F) && defs_1.issymbol(defs_1.cadr(F)) && defs_1.cddr(F) === symbol_1.symbol(defs_1.NIL))) {
        run_1.stop('dsolve: 2nd argument must be a function call like y(x)');
    }
    const conds = [];
    for (let p = defs_1.cdddr(p1); defs_1.iscons(p); p = defs_1.cdr(p)) {
        const ics = defs_1.car(p);
        conds.push(...(defs_1.istensor(ics) ? ics.tensor.elem : [ics]).map((e) => condition(e, Ys, bound)));
    }
    // the equations unevaluated: Eval would take x' = y as a definition
    const eqs = defs_1.cadr(p1);
    const sols = defs_1.istensor(Y)
        ? system((defs_1.istensor(eqs) ? eqs.tensor.elem : [eqs]).map(roots_1.equationToExpr), Ys, conds)
        : dsolve(roots_1.equationToExpr(eqs), Y, conds);
    if (sols.length === 0) {
        run_1.stop('dsolve: no solution satisfies the conditions');
    }
    return sols.length === 1 ? sols[0] : scan_1.build_tensor(sols);
}
// y(0)=1, y'(0)=0 or d(y(x),x)(0)=0, read without Eval: y(0)=1 would define y
function condition(e, Ys, bound) {
    const Y = Ys[0];
    const isEquation = defs_1.car(e) === symbol_1.symbol(defs_1.SETQ) || defs_1.car(e) === symbol_1.symbol(defs_1.TESTEQ);
    // the parser reads d(y(x),x)(0) as the call eval(d(y(x),x))(0)
    const callee = defs_1.car(defs_1.cadr(e));
    let lhs = defs_1.car(callee) === symbol_1.symbol(defs_1.EVAL) && defs_1.cddr(defs_1.cadr(e)) === symbol_1.symbol(defs_1.NIL)
        ? at_1.at(eval_1.Eval(defs_1.cadr(callee)), defs_1.cadr(Y), eval_1.Eval(defs_1.cadr(defs_1.cadr(e))))
        : eval_1.Eval(defs_1.cadr(e));
    let x0 = defs_1.cadr(lhs);
    let order = 0;
    if (defs_1.car(lhs) === symbol_1.symbol(defs_1.AT)) {
        order = at_1.primeOrder(defs_1.cadr(lhs), defs_1.caddr(lhs));
        x0 = defs_1.cadddr(lhs);
        lhs = defs_1.cadr(lhs);
    }
    else if (defs_1.car(lhs) === symbol_1.symbol(defs_1.DERIVATIVE)) {
        order = at_1.primeOrder(lhs, defs_1.caddr(lhs)); // y'(a) is d(y(a),a)
        x0 = defs_1.caddr(lhs);
    }
    for (let i = 0; i < order; i++) {
        lhs = defs_1.cadr(lhs);
    }
    const index = Ys.findIndex((F) => defs_1.car(F) === defs_1.car(lhs));
    if (!isEquation || index < 0 || defs_1.cddr(lhs) !== symbol_1.symbol(defs_1.NIL)) {
        run_1.stop("dsolve: conditions must look like y(0)=1, y'(0)=1 or d(y(x),x,2)(0)=1");
    }
    // d(y(x),x)=0 names a point only after x=2, else C1 would depend on x
    if (find_1.Find(x0, defs_1.cadr(Y)) && !bound.includes(defs_1.cadr(Y))) {
        run_1.stop(`dsolve: a condition needs a point, like y(0)=1 or y'(0)=1`);
    }
    return { index, order, at: x0, value: eval_1.Eval(defs_1.caddr(e)) };
}
// the i-th of the names C1, C2, ... that the input does not use itself
let takenConstants = [];
const constant = (i) => {
    let k = 0;
    for (let free = 0; free < i;) {
        free += takenConstants.includes(++k) ? 0 : 1;
    }
    return symbol_1.usr_symbol('C' + k);
};
const terms = (p) => (defs_1.isadd(p) ? p.tail() : [p]);
const factors = (p) => (defs_1.ismultiply(p) ? p.tail() : [p]);
const isZero = (p) => is_1.isZeroAtomOrTensor(simplify_1.simplify(p));
const freeOf = (p, ...xs) => xs.every((x) => !find_1.Find(p, x));
function dsolve(ode, Y, conds) {
    const x = defs_1.cadr(Y);
    const n = order(ode, Y, x);
    if (n === 0) {
        run_1.stop('dsolve: 1st argument has no derivative of ' + Y);
    }
    // placeholders the parser can't produce: $y for y(x), $dk for its
    // k-th derivative, highest first so y(x) inside them is still intact
    const y = symbol_1.usr_symbol('$y');
    const ds = Array.from({ length: n }, (_, k) => symbol_1.usr_symbol('$d' + (k + 1)));
    let E = ode;
    let dY = Y;
    const dYs = ds.map(() => (dY = new defs_1.Cons(symbol_1.symbol(defs_1.DERIVATIVE), new defs_1.Cons(dY, new defs_1.Cons(x, symbol_1.symbol(defs_1.NIL))))));
    for (let k = n; k >= 1; k--) {
        E = subst_1.subst(E, dYs[k - 1], ds[k - 1]);
    }
    E = eval_1.Eval(subst_1.subst(E, Y, y));
    if (find_1.Find(E, defs_1.car(Y))) {
        run_1.stop('dsolve: ' + defs_1.car(Y) + ' must only appear as ' + Y + ' and its derivatives');
    }
    const sols = solveOrder(E, [y, ...ds], x, conds, [Y, ...dYs]);
    if (sols === null) {
        run_1.stop('dsolve: unsupported equation. Supported: first order separable, linear, ' +
            "Bernoulli, homogeneous y'=F((y-b)/(x-a)), y'=F(a*x+b*y), exact, also with an integrating " +
            'factor in x or in y, Riccati, Clairaut; linear with constant coefficients; Euler-Cauchy, ' +
            'also in (x-x0); order 2 with a solution exp(k*x)*polynomial or Bessel functions; ' +
            "y''=f(x,y'), y''=f(y,y')");
    }
    if (linearCoefficients(E, [y, ...ds])) {
        return sols;
    }
    return sols.filter((sol, i) => sols.findIndex((s) => misc_1.equal(s, sol)) === i && fulfils(sol, E, [y, ...ds], x, conds));
}
exports.dsolve = dsolve;
// A root that was squared on the way gives solutions of the equation with the
// other sign, too: y'' = -(1+y'^2)^(1/2). False when sol certainly does not
// solve E = 0 beside x0 or, without conditions, at any of some points for any
// of some values of the constants.
function fulfils(sol, E, vars, x, conds) {
    const solves = (p, at) => {
        try {
            const residual = vars.reduce((acc, v, k) => subst_1.subst(acc, v, atOrder(p, x, { index: 0, order: k, at, value: at })), subst_1.subst(E, x, at));
            const sign = assume_1.constantSign(eval_1.Eval(residual));
            return sign !== 1 && sign !== -1;
        }
        catch (e) {
            return true; // a pole
        }
    };
    if (conds.length > 0) {
        return [1, -1].some((side) => solves(sol, add_1.add(conds[0].at, bignum_1.rational(side, 100))));
    }
    return [[2, 3], [-2, -3], [2, -3], [-2, 3]].some((values) => {
        const p = vars.slice(1).reduce((acc, _, i) => {
            return subst_1.subst(acc, constant(i + 1), bignum_1.rational(values[i % 2], 5));
        }, sol);
        return [1, -1, 4].some((k) => solves(eval_1.Eval(p), bignum_1.rational(k, 2)));
    });
}
// near x0 y has the sign of y(x0): (y^4)^(1/2) is y^2
function near(y, y0, f) {
    return assume_1.isPositive(y0)
        ? assume_1.withSign(y, 'positive', f)
        : assume_1.isNegative(y0) ? assume_1.withSign(y, 'negative', f) : f();
}
// E = 0 in vars = [y, y', ..., y^(n)]; Ys are their names for messages
function solveOrder(E, vars, x, conds, Ys) {
    var _a, _b;
    const n = vars.length - 1;
    if (n === 1) {
        const sols = firstOrder(E, vars[0], vars[1], x, conds, Ys[0]);
        if (sols !== null) {
            return sols;
        }
    }
    const lin = linearCoefficients(E, vars);
    const sol = lin &&
        ((_b = (_a = constantCoefficients(lin.a, lin.q, x)) !== null && _a !== void 0 ? _a : eulerCauchy(lin.a, lin.q, x)) !== null && _b !== void 0 ? _b : shiftedEulerCauchy(lin.a, lin.q, x));
    if (sol) {
        return withInitialValues(lin.a, sol, x, conds) || fitAll([sol], x, n, conds);
    }
    // without y: one order lower in p = y', then y = integral(p) + Cn
    if (n > 1 && !find_1.Find(E, vars[0])) {
        const Ep = vars.slice(1).reduce((acc, v, k) => subst_1.subst(acc, v, vars[k]), E);
        // the constant of p from y'(x0): p' = 1-p^2 has tanh(x+C) as its general
        // solution, which is never 2
        const slope = n === 2 && conds.find((c) => c.order === 1);
        const lower = slope ? [Object.assign(Object.assign({}, slope), { order: 0 })] : [];
        const ps = solveOrder(Ep, vars.slice(0, n), x, lower, Ys.slice(1));
        if (ps !== null) {
            const sols = ps.map((p) => {
                const I = tryIntegral(p, x);
                if (I === null) {
                    run_1.stop('dsolve: no integral of ' + Ys[1] + ' = ' + p);
                }
                return add_1.add(I, constant(n - lower.length));
            });
            return fitAll(sols, x, n - lower.length, conds.filter((c) => c !== slope));
        }
    }
    // without x, order 2: p = y' as a function of y, y'' = p dp/dy, first
    // order in p; then the separable y' = p(y). The constant of p is C2.
    if (n === 2 && !find_1.Find(E, x)) {
        const [p, dp, Yv] = [symbol_1.usr_symbol('$p'), symbol_1.usr_symbol('$dp'), symbol_1.usr_symbol('$Y')];
        const Ep = eval_1.Eval(subst_1.subst(subst_1.subst(subst_1.subst(E, vars[2], multiply_1.multiply(p, dp)), vars[1], p), vars[0], Yv));
        // with y(x0) and y'(x0) the constant of p is known at once, and
        // p = (y^4+C)^(1/2) with C = 0 has an integral
        const [c0, c1] = [...conds].sort((c, d) => c.order - d.order);
        const initial = conds.length === 2 && c0.order === 0 && c1.order === 1 && misc_1.equal(c0.at, c1.at);
        if (initial) {
            const rest = [c0.value, c1.value, defs_1.Constants.zero];
            if (isZero(c1.value) && isZero(eval_1.Eval(vars.reduce((acc, v, k) => subst_1.subst(acc, v, rest[k]), E)))) {
                return [c0.value]; // at rest
            }
            const ps = near(Yv, c0.value, () => firstOrder(Ep, p, dp, Yv, [Object.assign(Object.assign({}, c0), { at: c0.value, value: c1.value })], Ys[1]));
            const sols = near(vars[0], c0.value, () => (ps || []).reduce((acc, P) => {
                var _a;
                const f = eval_1.Eval(subst_1.subst(P, Yv, vars[0]));
                return acc.concat((_a = separable(f, vars[0], x, [c0], Ys[0], false)) !== null && _a !== void 0 ? _a : []);
            }, []));
            if (sols.length > 0) {
                return sols;
            }
        }
        const ps = firstOrder(Ep, p, dp, Yv, [], Ys[1]);
        if (ps !== null) {
            const sols = ps.reduce((acc, P) => {
                var _a;
                const f = eval_1.Eval(subst_1.subst(subst_1.subst(P, constant(1), constant(2)), Yv, vars[0]));
                const found = (_a = separable(f, vars[0], x, [], Ys[0])) !== null && _a !== void 0 ? _a : assume_1.withSign(vars[0], 'positive', () => separable(f, vars[0], x, [], Ys[0]));
                return acc.concat(found !== null && found !== void 0 ? found : []);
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
function order(p, Y, x) {
    if (defs_1.car(p) === symbol_1.symbol(defs_1.DERIVATIVE)) {
        const k = at_1.primeOrder(p, x);
        let inner = p;
        for (let i = 0; i < k; i++) {
            inner = defs_1.cadr(inner);
        }
        if (k > 0 && defs_1.car(inner) === defs_1.car(Y)) {
            return k;
        }
    }
    return defs_1.iscons(p) ? Math.max(0, ...p.tail().map((q) => order(q, Y, x)), order(defs_1.car(p), Y, x)) : 0;
}
// ---------------------------------------------------------------- order 1
function firstOrder(E, y, d1, x, conds, Y) {
    var _a, _b;
    const lin = laplace_1.linear(E, d1);
    if (lin === null) {
        return ((_b = (_a = clairaut(E, y, d1, x, conds)) !== null && _a !== void 0 ? _a : nonlinearInSlope(E, y, d1, x, conds, Y)) !== null && _b !== void 0 ? _b : lagrange(E, y, d1, x, conds));
    }
    if (isZero(lin[0])) {
        return null;
    }
    const f = multiply_1.divide(multiply_1.negate(lin[1]), lin[0]); // y' = f(x, y)
    const tryExact = (l) => l && exact(l[1], l[0], y, x, conds, Y);
    const methods = [
        () => firstOrderLinear(f, y, x, conds),
        () => separable(f, y, x, conds, Y),
        () => bernoulli(f, y, x, conds),
        () => homogeneous(f, y, x, conds, Y),
        () => tryExact(lin),
        () => tryExact(laplace_1.linear(numerator_1.numerator(E), d1)),
        () => linearArgument(f, y, d1, x, conds, Y),
        () => shiftedHomogeneous(f, y, x, conds, Y),
        () => integratingFactor(lin, y, x, conds, Y),
        () => integratingFactor(laplace_1.linear(numerator_1.numerator(E), d1), y, x, conds, Y),
        () => riccati(f, y, x, conds),
    ];
    let implicit = null;
    for (const method of methods) {
        try {
            const sols = method();
            if (sols !== null) {
                return sols;
            }
        }
        catch (e) {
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
function nonlinearInSlope(E, y, d1, x, conds, Y) {
    var _a;
    const p = numerator_1.numerator(E);
    const slopes = (is_1.ispolyexpandedform(p, d1) ? polyRoots(p, d1) : solvedFor(E, d1))
        .map(realRoots)
        .filter((f) => assume_1.isReal(f) !== false && !find_1.Find(f, defs_1.Constants.imaginaryunit) && !find_1.Find(f, d1));
    if (slopes.length === 0) {
        return null;
    }
    const pair = slopes.length === 2 && isZero(add_1.add(slopes[0], slopes[1]));
    let sols = [];
    for (const f of slopes) {
        const solve = () => solveOrder(add_1.subtract(d1, f), [y, d1], x, conds, [Y]);
        // what is right for y' = f and y > 0 is so for y' = -f and y < 0
        const found = (_a = solve()) !== null && _a !== void 0 ? _a : (pair ? assume_1.withSign(y, 'positive', solve) : null);
        if (found === null) {
            return null; // an incomplete list would pass for all solutions
        }
        sols = sols.concat(found);
    }
    // 1/4*(x-C1)^2 is 1/4*(x+C1)^2 and -sin(x-C1) is sin(x+C1) for another C1
    const C = constant(1);
    const others = [C, multiply_1.negate(C), add_1.subtract(defs_1.Constants.Pi(), C), add_1.add(defs_1.Constants.Pi(), C)];
    const same = (s, t) => others.some((c) => isZero(add_1.subtract(eval_1.Eval(subst_1.subst(s, C, c)), t)));
    sols = sols.filter((s, i) => !sols.slice(i + 1).some((t) => same(s, t)));
    return sols;
}
// y = x y' + g(y'): the lines y = C1 x + g(C1) and their envelope
function clairaut(E, y, p, x, conds) {
    const families = solvedForY(E, y);
    const gs = families.map((R) => simplify_1.simplify(add_1.subtract(R, multiply_1.multiply(x, p))));
    if (gs.length === 0 || gs.some((g) => find_1.Find(g, x))) {
        return null;
    }
    const lines = gs.map((g) => eval_1.Eval(subst_1.subst(add_1.add(multiply_1.multiply(x, p), g), p, constant(1))));
    // the slope p is a double zero of E there, or the zero of x + g'(p)
    const N = numerator_1.numerator(withoutRoot(E, p));
    const D = is_1.ispolyexpandedform(N, p) ? factor_1.factor(resultant_1.resultant(N, derivative_1.derivative(N, p), p), y) : null;
    const envelopes = D
        ? factors(D).reduce((acc, q) => acc.concat(find_1.Find(q, y) ? solvedForY(q, y) : []), [])
        : gs.reduce((acc, g, i) => acc.concat(solvedFor(add_1.add(x, derivative_1.derivative(g, p)), p).map((q) => simplify_1.simplify(eval_1.Eval(subst_1.subst(families[i], p, realRoots(q)))))), []);
    // without the root there is an envelope of y = x y' - (1+y'^2)^(1/2), too
    const solves = (sol) => {
        const residual = eval_1.Eval(subst_1.subst(subst_1.subst(E, p, derivative_1.derivative(sol, x)), y, sol));
        const signs = [1, -1, 8, -8].map((k) => {
            const [value, rest] = [sol, residual].map((q) => assume_1.constantSign(eval_1.Eval(subst_1.subst(q, x, bignum_1.rational(k, 2)))));
            return value === undefined ? undefined : rest; // not real there
        });
        return signs.includes(0) || signs.every((s) => s === undefined);
    };
    return [...fitAll(lines, x, 1, conds), ...keepSatisfying(envelopes.filter(solves), x, conds)].filter((sol) => !find_1.Find(sol, defs_1.Constants.imaginaryunit));
}
// a r + b = 0 with r = (1+p^2)^(1/2) as a^2 (1+p^2) - b^2 = 0
function withoutRoot(E, p) {
    const r = symbol_1.usr_symbol('$r');
    const find = (q) => !defs_1.iscons(q) || !find_1.Find(q, p)
        ? undefined
        : defs_1.car(q) === symbol_1.symbol(defs_1.POWER) && misc_1.equal(defs_1.caddr(q), bignum_1.rational(1, 2)) ? q : q.tail().map(find).find((f) => f);
    const root = find(E);
    const lin = root && laplace_1.linear(subst_1.subst(E, root, r), r);
    return lin && !find_1.Find(lin[0], r)
        ? add_1.subtract(multiply_1.multiply(multiply_1.multiply(lin[0], lin[0]), defs_1.cadr(root)), multiply_1.multiply(lin[1], lin[1]))
        : E;
}
// y = x f(y') + g(y'): x as a function of p = y' solves the linear
// (p - f) x' = f' x + g'. Eliminating p is left to the reader.
function lagrange(E, y, p, x, conds) {
    const Rs = solvedForY(E, y);
    const lin = Rs.length === 1 ? laplace_1.linear(Rs[0], x) : null;
    if (lin === null || !freeOf(lin[0], x) || conds.length > 0) {
        return null;
    }
    const slope = multiply_1.divide(add_1.add(multiply_1.multiply(derivative_1.derivative(lin[0], p), x), derivative_1.derivative(lin[1], p)), add_1.subtract(p, lin[0]));
    let X;
    try {
        [X] = firstOrderLinear(slope, x, p, []);
    }
    catch (e) {
        return null; // no integral
    }
    const show = (q) => subst_1.subst(simplify_1.simplify(q), p, symbol_1.usr_symbol('p'));
    run_1.stop(`dsolve: can only give the parametric solution x = ${show(X)}, ` +
        `y = ${show(eval_1.Eval(subst_1.subst(Rs[0], x, X)))} with p = y'`);
}
function solvedForY(E, y) {
    const p = numerator_1.numerator(E);
    if (!is_1.ispolyexpandedform(p, y)) {
        return [];
    }
    // about the mean of the roots a quadratic has no linear term
    const cs = coeff_1.coeff(p, y);
    const n = cs.length - 1;
    const mean = simplify_1.simplify(multiply_1.negate(multiply_1.divide(cs[n - 1], multiply_1.multiply(bignum_1.integer(n), cs[n]))));
    return polyRoots(simplify_1.simplify(eval_1.Eval(subst_1.subst(p, y, add_1.add(y, mean)))), y).map((r) => simplify_1.simplify(add_1.add(r, mean)));
}
// y' = F(k x + y): u = k x + y solves u' = F(u) + k
function linearArgument(f, y, d1, x, conds, Y) {
    const fy = derivative_1.derivative(f, y);
    const k = isZero(fy) ? defs_1.Constants.zero : simplify_1.simplify(multiply_1.divide(simplify_1.simplify(derivative_1.derivative(f, x)), simplify_1.simplify(fy)));
    if (isZero(k) || !freeOf(k, x, y)) {
        return null;
    }
    const F = simplify_1.simplify(eval_1.Eval(subst_1.subst(f, y, add_1.subtract(y, multiply_1.multiply(k, x)))));
    if (find_1.Find(F, x)) {
        return null;
    }
    const shifted = conds.map((c) => (Object.assign(Object.assign({}, c), { value: add_1.add(c.value, multiply_1.multiply(k, c.at)) })));
    const us = firstOrder(add_1.subtract(d1, add_1.add(F, k)), y, d1, x, shifted, add_1.add(Y, multiply_1.multiply(k, x)));
    return us && us.map((u) => simplify_1.simplify(add_1.subtract(u, multiply_1.multiply(k, x))));
}
// y' = q0 + q1 y + q2 y^2: y = -u'/(q2 u) for the linear
// q2 u'' - (q1 q2 + q2') u' + q2^2 q0 u = 0. Only the ratio of the
// constants of u = C1 u1 + C2 u2 matters: without a condition C2 = 1 (the
// solution u = u2 alone, C1 -> inf, is not given), with y(x0) = y0 the
// ratio from u'(x0) + q2(x0) y0 u(x0) = 0, which may need C2 = 0.
function riccati(f, y, x, conds) {
    if (!is_1.ispolyexpandedform(f, y)) {
        return null;
    }
    const q = coeff_1.coeff(f, y);
    if (q.length !== 3 || !freeOf(scan_1.build_tensor(q), y)) {
        return null;
    }
    const [q0, q1, q2] = q;
    const us = [symbol_1.usr_symbol('$u'), symbol_1.usr_symbol('$du'), symbol_1.usr_symbol('$d2u')];
    const E = eval_1.Eval(add_1.add(add_1.add(multiply_1.multiply(q2, us[2]), multiply_1.multiply(multiply_1.negate(add_1.add(multiply_1.multiply(q1, q2), derivative_1.derivative(q2, x))), us[1])), multiply_1.multiply(multiply_1.multiply(q2, multiply_1.multiply(q2, q0)), us[0])));
    let sols;
    try {
        sols = solveOrder(E, us, x, [], us);
    }
    catch (e) {
        return null; // e.g. no roots of the characteristic polynomial
    }
    if (sols === null || sols.length !== 1) {
        return null;
    }
    const [K1, K2] = [constant(1), constant(2)];
    const y_ = (u) => simplify_1.simplify(multiply_1.divide(multiply_1.negate(derivative_1.derivative(u, x)), multiply_1.multiply(q2, u)));
    let u = eval_1.Eval(subst_1.subst(sols[0], K2, defs_1.Constants.one));
    if (conds.length === 0) {
        return [y_(u)];
    }
    if (conds.length !== 1 || conds[0].order !== 0) {
        run_1.stop('dsolve: a first-order equation takes one initial condition y(x0)=y0');
    }
    const { at: x0, value: y0 } = conds[0];
    const eq = add_1.add(at_1.at(derivative_1.derivative(u, x), x, x0), multiply_1.multiply(multiply_1.multiply(at_1.at(q2, x, x0), y0), at_1.at(u, x, x0)));
    const lin = laplace_1.linear(eval_1.Eval(eq), K1); // a C1 + b
    if (lin === null) {
        return null;
    }
    u = isZero(lin[0])
        ? eval_1.Eval(subst_1.subst(subst_1.subst(sols[0], K2, defs_1.Constants.zero), K1, defs_1.Constants.one))
        : eval_1.Eval(subst_1.subst(u, K1, multiply_1.divide(multiply_1.negate(lin[1]), lin[0])));
    return [y_(u)];
}
// y' = a(x) y + b(x): y = (integral(mu b) + C1)/mu with mu = exp(-integral(a))
function firstOrderLinear(f, y, x, conds) {
    const lin = laplace_1.linear(f, y);
    if (lin === null) {
        return null;
    }
    const [a, b] = lin;
    const mu = expOf(integral_1.integral(multiply_1.negate(a), x), x);
    const I = tryIntegral(multiply_1.multiply(mu, b), x);
    // abs(sin(x)), floor(x): through laplace
    const sol = I || find_1.Find(a, x) || !(fourier_1.kinks(b, x).length || fourier_1.steps(b, x).length || piecewise_1.hasExtremum(b, x))
        ? multiply_1.divide(add_1.add(I || integral_1.integral(multiply_1.multiply(mu, b), x), constant(1)), mu)
        : constantCoefficients([multiply_1.negate(a), defs_1.Constants.one], b, x);
    return fitAll([sol], x, 1, conds);
}
// y' = g(x) h(y)
function separable(f, y, x, conds, Y, constants = true) {
    const rel = separableRelation(f, y, x, conds, constants);
    return rel && explicit(rel.H, rel.C, y, x, conds, Y);
}
// y' = g(x) h(y): integral(1/h, y) = integral(g, x) + C as H(x, y) = C
function separableRelation(f, y, x, conds, constants = true) {
    var _a, _b;
    let g = null;
    let h = null;
    for (const x0 of [1, 2, 3]) {
        h = eval_1.Eval(subst_1.subst(f, x, bignum_1.integer(x0)));
        if (!isZero(h)) {
            g = simplify_1.simplify(multiply_1.divide(f, h));
            break;
        }
    }
    // simplify does not cancel (y^2+1)/(1/2*y^2+1/2): g from a value of y,
    // checked by f = g h
    for (const y0 of g !== null && find_1.Find(g, y) ? [1, 2, 3] : []) {
        const at = (p) => eval_1.Eval(subst_1.subst(p, y, bignum_1.integer(y0)));
        try {
            const g0 = simplify_1.simplify(multiply_1.divide(at(f), at(h)));
            if (isZero(add_1.subtract(f, multiply_1.multiply(g0, h)))) {
                g = g0;
                break;
            }
        }
        catch (e) {
            // no value at this y0
        }
    }
    if (g === null || find_1.Find(g, y)) {
        return null;
    }
    // the constant solution y = y0 for h(y0) = 0, where 1/h has no integral
    if (constants && conds.length === 1 && conds[0].order === 0 && vanishes(h, y, conds[0].value)) {
        return { H: y, C: conds[0].value };
    }
    const over = (p) => simplify_1.simplify(multiply_1.divide(defs_1.Constants.one, p));
    let G = (_a = tryIntegral(multiply_1.divide(defs_1.Constants.one, h), y)) !== null && _a !== void 0 ? _a : tryIntegral(over(h), y);
    if (G === null) {
        const I = tryIntegral(over(multiply_1.negate(h)), y); // h = -(y+4)*log(y+4)
        G = I && multiply_1.negate(I);
    }
    // 1/(2+1/y) is y/(2*y+1)
    G =
        (_b = G !== null && G !== void 0 ? G : tryIntegral(rationalize_1.rationalize(multiply_1.divide(defs_1.Constants.one, rationalize_1.rationalize(h))), y)) !== null && _b !== void 0 ? _b : near(y, conds.length ? conds[0].value : y, () => tryIntegral(overRoot(over(h)), y));
    const F = tryIntegral(g, x);
    if (G === null || F === null) {
        return null;
    }
    // With logs, k (log|u| + c log|v| + ...) = F + C is
    // u v^c ... exp(-F/k) = C, the signs and exp(C/k) go into the constant;
    // k arctan(u) = F + C is u = tan((F + C)/k).
    const t0 = terms(G).find((t) => factors(t).some(isLog));
    let k = t0 && multiply_1.divide(t0, factors(t0).find(isLog));
    if (t0 && terms(G).every((t) => factors(t).some(isLog))) {
        // (x+y)^(1/3)/(x-y) = C is a polynomial equation when cubed
        const exponents = terms(G).map((t) => multiply_1.divide(multiply_1.divide(t, factors(t).find(isLog)), k));
        k = multiply_1.divide(k, exponents.filter(defs_1.isrational).map(denominator_1.denominator).reduce(lcm_1.lcm, defs_1.Constants.one));
    }
    const atan = factors(G).find((p) => defs_1.car(p) === symbol_1.symbol(defs_1.ARCTAN));
    const ka = atan && multiply_1.divide(G, atan);
    let H = add_1.subtract(G, F);
    if (t0 && freeOf(k, x, y)) {
        H = multiply_1.multiply(expOf(multiply_1.divide(G, k), x, y), misc_1.exponential(multiply_1.negate(multiply_1.divide(F, k))));
    }
    let C = conds.length === 0 ? constant(1) : initialConstant(H, y, x, conds);
    if (!t0 && atan && freeOf(ka, x, y)) {
        // an arbitrary constant stays one when divided by ka
        const angle = conds.length === 0 ? add_1.add(multiply_1.divide(F, ka), C) : multiply_1.divide(add_1.add(F, C), ka);
        H = add_1.subtract(defs_1.cadr(atan), eval_1.Eval(makeCall(defs_1.TAN, angle)));
        C = defs_1.Constants.zero;
    }
    return { H, C };
}
// (c+1/y^2)^(-1/2) as y*(c*y^2+1)^(-1/2) where y is known to be positive
function overRoot(p) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    const q = eval_1.Eval(p.map(overRoot));
    if (defs_1.car(q) !== symbol_1.symbol(defs_1.POWER) || !defs_1.isadd(defs_1.cadr(q))) {
        return q;
    }
    const b = rationalize_1.rationalize(defs_1.cadr(q));
    const D = denominator_1.denominator(b);
    return assume_1.isPositive(D)
        ? multiply_1.multiply(power_1.power(numerator_1.numerator(b), defs_1.caddr(q)), power_1.power(D, multiply_1.negate(defs_1.caddr(q))))
        : q;
}
// H(x, y) = C solved for y: linear, a polynomial in y, or by inverting
// functions, exp(y) = x+C1 is y = log(x+C1)
function explicit(H, C, y, x, conds, Y) {
    const lin = laplace_1.linear(H, y);
    let sols;
    if (lin !== null && !isZero(lin[0])) {
        sols = [multiply_1.divide(add_1.subtract(C, lin[1]), lin[0])];
    }
    else {
        const E = add_1.subtract(H, C);
        const p = numerator_1.numerator(E);
        if (!is_1.ispolyexpandedform(p, y)) {
            // solve takes minutes with 34-24*2^(1/2) for C
            const K = defs_1.isadd(C) && find_1.Find(C, symbol_1.symbol(defs_1.POWER)) ? symbol_1.usr_symbol('$K') : C;
            sols = keepSatisfying(solvedFor(add_1.subtract(H, K), y).map((sol) => onBranch(realRoots(simplify_1.simplify(eval_1.Eval(subst_1.subst(sol, K, C)))), E, y, x, conds)), x, conds);
            if (sols.length === 0) {
                run_1.stop('dsolve: can only give the implicit solution ' + eval_1.Eval(subst_1.subst(H, y, Y)) + ' = ' + C);
            }
            return sols;
        }
        if (!isSolvable(p, y, x)) {
            const R = rationalize_1.rationalize(H); // (x-y)^3/(x+y)
            const shown = multiply_1.divide(factor_1.factor(numerator_1.numerator(R), y), factor_1.factor(denominator_1.denominator(R), y));
            run_1.stop('dsolve: can only give the implicit solution ' + subst_1.subst(shown, y, Y) + ' = ' + C);
        }
        sols = polyRoots(p, y);
    }
    return keepSatisfying(sols.map(simplify_1.simplify), x, conds);
}
// Cardano's formula for x+y = C1*(x-y)^3 fills pages, and simplify needs
// minutes for it; y^3+3*y = x+C1 is all right
function isSolvable(p, y, x) {
    return factors(factor_1.factor(p, y)).every((q) => {
        const cs = coeff_1.coeff(defs_1.car(q) === symbol_1.symbol(defs_1.POWER) ? defs_1.cadr(q) : q, y);
        const n = cs.length - 1;
        return n < 3 || cs.slice(1, n).every(isZero) || freeOf(scan_1.build_tensor(cs.slice(1)), x, constant(1));
    });
}
// i*(x^2-1)^(1/2) as (1-x^2)^(1/2), real where the solution is; the other
// sign is another solution
function realRoots(p) {
    if (!find_1.Find(p, defs_1.Constants.imaginaryunit)) {
        return p;
    }
    const fs = factors(p);
    const root = fs.find((q) => defs_1.car(q) === symbol_1.symbol(defs_1.POWER) && defs_1.isadd(defs_1.cadr(q)) && misc_1.equal(defs_1.caddr(q), bignum_1.rational(1, 2)));
    return root && fs.some((q) => misc_1.equal(q, defs_1.Constants.imaginaryunit))
        ? multiply_1.multiply(multiply_1.multiply(multiply_1.divide(p, root), defs_1.Constants.imaginaryunit), power_1.power(multiply_1.negate(defs_1.cadr(root)), bignum_1.rational(1, 2)))
        : defs_1.iscons(p) && !misc_1.equal(p, defs_1.Constants.imaginaryunit) ? eval_1.Eval(p.map(realRoots)) : p;
}
// tan(y) = x with y(0) = pi is y = arctan(x)+pi: the inverse functions give
// one of the solutions, the others are a constant apart
function onBranch(sol, E, y, x, conds) {
    if (conds.length !== 1) {
        return sol;
    }
    const shifted = add_1.add(sol, add_1.subtract(conds[0].value, atOrder(sol, x, conds[0])));
    return isZero(simplify_1.simplify(eval_1.Eval(subst_1.subst(E, y, shifted)))) ? simplify_1.simplify(shifted) : sol;
}
// y' = a(x) y + b(x) y^k: v = y^(1-k) solves v' = (1-k)(a v + b)
function bernoulli(f, y, x, conds) {
    let k = null;
    let a = defs_1.Constants.zero;
    let b = defs_1.Constants.zero;
    for (const t of terms(f)) {
        const e = eval_1.Eval(multiply_1.divide(multiply_1.multiply(y, derivative_1.derivative(t, y)), t));
        if (!freeOf(e, x, y) || isZero(e)) {
            return null;
        }
        if (isZero(add_1.subtract(e, defs_1.Constants.one))) {
            a = add_1.add(a, multiply_1.divide(t, y));
        }
        else if (k === null || isZero(add_1.subtract(e, k))) {
            k = e;
            b = add_1.add(b, multiply_1.divide(t, power_1.power(y, k)));
        }
        else {
            return null;
        }
    }
    if (k === null) {
        return null;
    }
    // y = 0 is the solution for k > 1, where v = y^(1-k) has no value
    if (assume_1.isPositive(add_1.subtract(k, defs_1.Constants.one)) && conds.length === 1 && conds[0].order === 0 && isZero(conds[0].value)) {
        return [defs_1.Constants.zero];
    }
    if (find_1.Find(b, y)) {
        // (x*y)^(1/2) is x^(1/2)*y^(1/2) for y > 0
        if (conds.some((c) => assume_1.isNegative(c.value))) {
            return null;
        }
        b = eval_1.Eval(subst_1.subst(b, y, defs_1.Constants.one));
    }
    const m = add_1.subtract(defs_1.Constants.one, k); // v = y^m
    const vconds = conds.map((c) => {
        if (c.order > 0) {
            run_1.stop('dsolve: initial conditions of a Bernoulli equation must look like y(0)=1');
        }
        return Object.assign(Object.assign({}, c), { value: power_1.power(c.value, m) });
    });
    const vs = firstOrderLinear(add_1.add(multiply_1.multiply(multiply_1.multiply(m, a), y), multiply_1.multiply(m, b)), y, x, vconds);
    if (vs.length === 0) {
        return [];
    }
    const root = power_1.power(vs[0], multiply_1.divide(defs_1.Constants.one, m));
    const sols = is_1.iseveninteger(m) ? [multiply_1.negate(root), root] : [root];
    return keepSatisfying(sols, x, conds);
}
// y' = F(y/x): y = v x gives the separable x v' = F(v) - v
function homogeneous(f, y, x, conds, Y) {
    const v = symbol_1.usr_symbol('$v');
    const F = simplify_1.simplify(eval_1.Eval(subst_1.subst(f, y, multiply_1.multiply(v, x))));
    if (find_1.Find(F, x)) {
        return null;
    }
    const vconds = conds.map((c) => (c.order > 0 ? c : Object.assign(Object.assign({}, c), { value: multiply_1.divide(c.value, c.at) })));
    const rel = separableRelation(multiply_1.divide(simplify_1.simplify(add_1.subtract(F, v)), x), v, x, vconds);
    return rel && explicit(eval_1.Eval(subst_1.subst(rel.H, v, multiply_1.divide(y, x))), rel.C, y, x, conds, Y);
}
// y' = F((y-y0)/(x-x0)), also as (x+y-3)/(x-y-1): f is constant on the lines
// through (x0, y0), so x0 f_x + y0 f_y = x f_x + y f_y at any two points
function shiftedHomogeneous(f, y, x, conds, Y) {
    const slopes = [derivative_1.derivative(f, x), derivative_1.derivative(f, y)];
    const rows = [];
    for (const [p, q] of [[1, 3], [2, -5], [-4, 7], [5, 2]].map((r) => r.map(bignum_1.integer))) {
        try {
            const [a, b] = slopes.map((s) => eval_1.Eval(subst_1.subst(subst_1.subst(s, x, p), y, q)));
            rows.push([a, b, add_1.add(multiply_1.multiply(a, p), multiply_1.multiply(b, q))]);
        }
        catch (e) {
            // a pole
        }
    }
    if (rows.length < 2) {
        return null;
    }
    const [r, s] = rows;
    const minor = (i, j) => add_1.subtract(multiply_1.multiply(r[i], s[j]), multiply_1.multiply(r[j], s[i]));
    const D = simplify_1.simplify(minor(0, 1));
    if (is_1.isZeroAtomOrTensor(D)) {
        return null;
    }
    const [x0, y0] = [minor(2, 1), minor(0, 2)].map((m) => simplify_1.simplify(multiply_1.divide(m, D)));
    // symbols with these names keep the message in x-x0 and y(x)-y0
    const [z, Z] = [[x, x0], [Y, y0]].map(([p, p0]) => is_1.isZeroAtomOrTensor(p0) ? p : symbol_1.usr_symbol(`(${add_1.subtract(p, p0)})`));
    const centred = eval_1.Eval(subst_1.subst(subst_1.subst(f, y, add_1.add(y, y0)), x, add_1.add(z, x0)));
    const vconds = conds.map((c) => (Object.assign(Object.assign({}, c), { at: add_1.subtract(c.at, x0), value: c.order > 0 ? c.value : add_1.subtract(c.value, y0) })));
    const sols = homogeneous(centred, y, z, vconds, Z);
    return sols && sols.map((sol) => simplify_1.simplify(add_1.add(eval_1.Eval(subst_1.subst(sol, z, add_1.subtract(x, x0))), y0)));
}
// M + N y' = 0 with dM/dy = dN/dx: Psi(x, y) = C for
// Psi = integral(M, x) + integral(N - d(integral(M, x), y), y)
function exact(M, N, y, x, conds, Y) {
    if (!isZero(add_1.subtract(derivative_1.derivative(M, y), derivative_1.derivative(N, x)))) {
        return null;
    }
    const P = tryIntegral(M, x);
    const rest = P && simplify_1.simplify(add_1.subtract(N, derivative_1.derivative(P, y)));
    const R = rest && !find_1.Find(rest, x) ? tryIntegral(rest, y) : null;
    if (R === null) {
        return null;
    }
    const Psi = add_1.add(P, R);
    const C = conds.length === 0 ? constant(1) : initialConstant(Psi, y, x, conds);
    return explicit(Psi, C, y, x, conds, Y);
}
// M + N y' = 0 made exact by a factor that depends on x or on y alone
function integratingFactor(l, y, x, conds, Y) {
    if (l === null) {
        return null;
    }
    const [N, M] = l;
    const d = add_1.subtract(derivative_1.derivative(M, y), derivative_1.derivative(N, x));
    for (const [v, other, g] of [[x, y, multiply_1.divide(d, N)], [y, x, multiply_1.divide(multiply_1.negate(d), M)]]) {
        const slope = simplify_1.simplify(g);
        const I = find_1.Find(slope, other) ? null : tryIntegral(slope, v);
        if (I !== null) {
            const mu = expOf(I, x, y);
            return exact(simplify_1.simplify(multiply_1.multiply(mu, M)), simplify_1.simplify(multiply_1.multiply(mu, N)), y, x, conds, Y);
        }
    }
    return null;
}
// ------------------------------------------------------ linear, any order
// E = sum a_k vars[k] - q with a_k and q free of vars, else null
function linearCoefficients(E, vars) {
    const a = [];
    let rest = E;
    for (const v of vars) {
        const lin = laplace_1.linear(rest, v);
        if (lin === null || !freeOf(lin[0], ...vars)) {
            return null;
        }
        a.push(lin[0]);
        rest = lin[1];
    }
    return freeOf(rest, ...vars) ? { a, q: multiply_1.negate(rest) } : null;
}
// sum a_k y^(k) = q(x) with constant a_k
function constantCoefficients(a, q, x) {
    if (!freeOf(scan_1.build_tensor(a), x)) {
        return null;
    }
    const r = symbol_1.usr_symbol('$r');
    return characteristic(characteristicPolynomial(a, r), r, a.length - 1, q, x);
}
const characteristicPolynomial = (a, r) => a.reduce((acc, ak, k) => add_1.add(acc, multiply_1.multiply(ak, power_1.power(r, bignum_1.integer(k)))), defs_1.Constants.zero);
// All n >= 3 initial values at one point: without equations for the constants
// of sol
function withInitialValues(a, sol, x, conds) {
    const n = a.length - 1;
    const ordered = [...conds].sort((c, d) => c.order - d.order);
    if (n < 3 ||
        conds.length !== n ||
        !ordered.every((c, j) => c.order === j && misc_1.equal(c.at, conds[0].at)) ||
        !freeOf(scan_1.build_tensor(a), x)) {
        return null;
    }
    const r = symbol_1.usr_symbol('$r');
    const P = characteristicPolynomial(a, r);
    const particular = a
        .slice(1)
        .reduce((acc, _, i) => eval_1.Eval(subst_1.subst(acc, constant(i + 1), defs_1.Constants.zero)), sol);
    const w = ordered.map((c) => simplify_1.simplify(add_1.subtract(c.value, atOrder(particular, x, c))));
    const y = dsolve_ansatz_1.initialValueSolution(P, r, w, conds[0].at, x);
    return y && [add_1.add(particular, y)];
}
// sum a_k x^k y^(k) = q(x), up to a common factor of the a_k: with
// x = exp(t) it has constant coefficients in t, the characteristic
// polynomial is sum a_k r (r-1) ... (r-k+1)
function eulerCauchy(a, q, x) {
    const n = a.length - 1;
    const lead = multiply_1.divide(a[n], power_1.power(x, bignum_1.integer(n))); // the common factor
    const b = a.map((ak, k) => simplify_1.simplify(multiply_1.divide(ak, multiply_1.multiply(lead, power_1.power(x, bignum_1.integer(k))))));
    if (!freeOf(scan_1.build_tensor(b), x)) {
        return null;
    }
    const r = symbol_1.usr_symbol('$r');
    const t = symbol_1.usr_symbol('$t');
    let falling = defs_1.Constants.one; // r (r-1) ... (r-k+1)
    let P = defs_1.Constants.zero;
    b.forEach((bk, k) => {
        P = add_1.add(P, multiply_1.multiply(bk, falling));
        falling = multiply_1.multiply(falling, add_1.subtract(r, bignum_1.integer(k)));
    });
    const qt = eval_1.Eval(subst_1.subst(multiply_1.divide(q, lead), x, misc_1.exponential(t)));
    const sol = characteristic(P, r, n, qt, t, multiply_1.divide(q, lead));
    return eval_1.Eval(subst_1.subst(sol, t, makeCall(defs_1.LOG, x)));
}
// sum a_k (x-x0)^k y^(k) = q: Euler-Cauchy in z = x-x0, d/dz = d/dx. x0 is
// the n-fold root of a_n = c (x-x0)^n, x - a_n^(n-1)/a_n^(n).
function shiftedEulerCauchy(a, q, x) {
    const n = a.length - 1;
    const ds = [a[n]];
    for (let k = 1; k <= n; k++) {
        ds.push(derivative_1.derivative(ds[k - 1], x));
    }
    if (isZero(ds[n]) || !freeOf(ds[n], x)) {
        return null;
    }
    const x0 = simplify_1.simplify(add_1.subtract(x, multiply_1.divide(ds[n - 1], ds[n])));
    if (!freeOf(x0, x) || isZero(x0)) {
        return null;
    }
    const z = symbol_1.usr_symbol('$z');
    const shift = (p) => eval_1.Eval(subst_1.subst(p, x, add_1.add(z, x0)));
    const sol = eulerCauchy(a.map(shift), shift(q), z);
    return sol && eval_1.Eval(subst_1.subst(sol, z, add_1.subtract(x, x0)));
}
// general solution of P(d/dx) y = q for the polynomial P(r) of degree n:
// exp(r x) for the roots r of P, times x^j for a root of multiplicity > j,
// plus a particular solution from invlaplace(laplace(q)/P(s)), from
// undetermined coefficients or from variation of parameters. rightSide is q for the message.
function characteristic(P, r, n, q, x, rightSide = q) {
    const cubic = dsolve_ansatz_1.irreducibleCubic(P, r);
    const radical = cubic && cubic.roots.length === 1;
    const easy = radical ? cubic.rest : P;
    const basis = [];
    for (const root of find_1.Find(easy, r) ? roots_1.rootsList(easy, r) : []) {
        const m = multiplicity(P, r, root);
        const im = imag_1.imag(root);
        let fs;
        if (assume_1.isNegative(im) && assume_1.isReal(real_1.real(root))) {
            continue; // its conjugate gives the real pair
        }
        if (assume_1.isPositive(im) && assume_1.isReal(real_1.real(root))) {
            const e = misc_1.exponential(multiply_1.multiply(real_1.real(root), x));
            const wx = multiply_1.multiply(im, x);
            fs = [multiply_1.multiply(e, eval_1.Eval(makeCall(defs_1.COS, wx))), multiply_1.multiply(e, eval_1.Eval(makeCall(defs_1.SIN, wx)))];
        }
        else {
            fs = [misc_1.exponential(multiply_1.multiply(root, x))];
        }
        for (let j = 0; j < m; j++) {
            for (const f of fs) {
                basis.push(multiply_1.multiply(power_1.power(x, bignum_1.integer(j)), f));
            }
        }
    }
    if (radical) {
        basis.push(...dsolve_ansatz_1.cubicBasis(cubic, x));
    }
    if (basis.length !== n) {
        run_1.stop('dsolve: could not find all roots of ' + P);
    }
    const sol = basis.reduce((acc, f, i) => add_1.add(acc, multiply_1.multiply(constant(i + 1), f)), defs_1.Constants.zero);
    if (isZero(q)) {
        return sol;
    }
    const s = symbol_1.usr_symbol('$s');
    // P(d/dx) t = 0
    const isHomogeneous = (t) => {
        if (fourier_1.steps(t, x).length) {
            return false; // floor(x)*cos(x) has another factor after each jump
        }
        let d = t;
        let total = defs_1.Constants.zero;
        for (const c of coeff_1.coeff(P, r)) {
            total = add_1.add(total, multiply_1.multiply(c, d));
            d = derivative_1.derivative(d, x);
        }
        return isZero(total);
    };
    const particularFor = (g) => {
        const x0 = startOf([g], x);
        const G = x0 && laplace_1.laplace(shifted(g, x, x0), x, s);
        const y = G && laplace_1.invlaplace(multiply_1.divide(G, eval_1.Eval(subst_1.subst(P, r, s))), s, x);
        return !y || find_1.Find(y, symbol_1.symbol(defs_1.LAPLACE)) || find_1.Find(y, symbol_1.symbol(defs_1.INVLAPLACE))
            ? dsolve_ansatz_1.undeterminedCoefficients(P, r, g, x) ||
                variationOfParameters(basis, multiply_1.divide(g, coeff_1.coeff(P, r)[n]), x)
            : is_1.isZeroAtomOrTensor(x0)
                ? y
                : terms(shifted(y, x, multiply_1.negate(x0))).filter((t) => !isHomogeneous(t)).reduce(add_1.add, defs_1.Constants.zero);
    };
    let yp = particularFor(q);
    if (yp === null && defs_1.isadd(q)) {
        // one term may need laplace and another one the integrals
        const parts = q.tail().map(particularFor);
        yp = parts.includes(null) ? null : parts.reduce(add_1.add);
    }
    if (yp === null) {
        run_1.stop('dsolve: no particular solution for the right side ' + rightSide);
    }
    // terms of yp that solve the homogeneous equation go into the constants
    const particular = terms(yp).filter((t) => !basis.some((b) => freeOf(multiply_1.divide(t, b), x)));
    return particular.reduce(add_1.add, sol);
}
const shifted = (p, x, by) => eval_1.Eval(subst_1.subst(p, x, add_1.add(x, by)));
// the u = a*x + c in sgn(u), abs(u) and dirac(u)
function jumpArguments(p, x) {
    if (!defs_1.iscons(p)) {
        return [];
    }
    const isJump = [defs_1.SGN, defs_1.ABS, defs_1.DIRAC].some((name) => defs_1.car(p) === symbol_1.symbol(name));
    const lin = isJump ? laplace_1.linear(defs_1.cadr(p), x) : null;
    return lin && !is_1.isZeroAtomOrTensor(lin[0]) ? [defs_1.cadr(p)] : [...p].reduce((acc, q) => [...acc, ...jumpArguments(q, x)], []);
}
// laplace only sees x >= 0: the point to start from instead, before the first
// jump of the qs when one is at 0 or earlier. null: before 0, but not a number.
function startOf(qs, x) {
    const jumps = qs
        .reduce((acc, q) => [...acc, ...fourier_1.argumentsOf([defs_1.SGN, defs_1.ABS, defs_1.DIRAC], piecewise_1.extremaAsAbs(q, x), x)], [])
        // laplace only takes those with trig functions when they are periodic, and
        // floor(x/T) in the solution goes on before 0
        .map((u) => { var _a; return (_a = fourier_1.zeros(u, x, multiply_1.negate(symbol_1.symbol(defs_1.INF)), defs_1.Constants.zero)) !== null && _a !== void 0 ? _a : (fourier_1.hasTrig(u, x) ? [] : null); });
    if (jumps.includes(null)) {
        return null;
    }
    const early = jumps
        .reduce((acc, z) => [...acc, ...z], [])
        .filter((x0) => is_1.isZeroAtomOrTensor(x0) || assume_1.isNegative(x0) === true)
        .map(float_1.zzfloat);
    if (!early.every(defs_1.isdouble)) {
        return null;
    }
    return bignum_1.integer(early.length ? Math.floor(Math.min(...early.map((v) => v.d))) - 1 : 0);
}
// y^(n) + ... = g: yp = sum y_i integral(W_i/W) with the Wronskian W of the
// basis y_i and W_i the same determinant with column i replaced by
// (0, ..., 0, g) (Cramer's rule for the u_i' of yp = sum u_i y_i)
function variationOfParameters(basis, g, x) {
    const n = basis.length;
    const rows = [basis];
    for (let k = 1; k < n; k++) {
        rows.push(rows[k - 1].map((f) => derivative_1.derivative(f, x)));
    }
    const W = simplify_1.simplify(det_1.det(rref_1.matrix(rows)));
    const overW = simplify_1.simplify(multiply_1.divide(g, W));
    let yp = defs_1.Constants.zero;
    for (let i = 0; i < n; i++) {
        const Wi = rows.map((row, k) => row.map((f, j) => (j !== i ? f : bignum_1.integer(k === n - 1 ? 1 : 0))));
        const I = tryIntegral(simplify_1.simplify(multiply_1.multiply(overW, det_1.det(rref_1.matrix(Wi)))), x);
        if (I === null) {
            return null;
        }
        yp = add_1.add(yp, multiply_1.multiply(basis[i], integral_1.realLogs(I, x)));
    }
    return eval_1.Eval(yp);
}
// a0 y + a1 y' + a2 y'' = q with coefficients that depend on x
function variableCoefficients(a, q, x) {
    var _a;
    const basis = variableBasis(a, x);
    if (basis === null) {
        return null;
    }
    const yp = isZero(q)
        ? defs_1.Constants.zero
        : (_a = dsolve_order2_1.polynomialParticular(a, q, x)) !== null && _a !== void 0 ? _a : variationOfParameters(basis, simplify_1.simplify(multiply_1.divide(q, a[2])), x);
    if (yp === null) {
        run_1.stop('dsolve: no particular solution for the right side ' + q);
    }
    return basis.reduce((acc, f, i) => add_1.add(acc, multiply_1.multiply(constant(i + 1), f)), simplify_1.simplify(yp));
}
function variableBasis(a, x) {
    var _a, _b;
    const [y1, y2] = dsolve_order2_1.exponentialPolynomials(a, x);
    if (y2) {
        return [y1, y2];
    }
    if (y1) {
        // reduction of order: y2 = y1 integral(W/y1^2) with the Wronskian W
        const A = tryIntegral(simplify_1.simplify(multiply_1.divide(a[1], a[2])), x);
        const W = A && expOf(multiply_1.negate(A), x);
        const I = W && tryIntegral(simplify_1.simplify(multiply_1.divide(W, multiply_1.multiply(y1, y1))), x);
        if (I) {
            return [y1, simplify_1.simplify(multiply_1.multiply(y1, I))];
        }
    }
    const form = dsolve_order2_1.normalForm(a, x);
    if (form) {
        const b = [form.I, defs_1.Constants.zero, defs_1.Constants.one];
        const u = (_b = (_a = constantCoefficients(b, defs_1.Constants.zero, x)) !== null && _a !== void 0 ? _a : eulerCauchy(b, defs_1.Constants.zero, x)) !== null && _b !== void 0 ? _b : shiftedEulerCauchy(b, defs_1.Constants.zero, x);
        const basis = u ? [1, 2].map((i) => derivative_1.derivative(u, constant(i))) : dsolve_order2_1.besselBasis(form.I, x);
        if (basis) {
            return basis.map((f) => simplify_1.simplify(multiply_1.multiply(form.s, f)));
        }
    }
    if (y1) {
        run_1.stop(`dsolve: can only give the solutions C1*(${y1}), no integral for a second one`);
    }
    return null;
}
// ---------------------------------------------------------------- systems
// sum_j m_ij y_j' + a_ij y_j = q_i(t) with constant m_ij, a_ij. The laplace
// transform sum_j m_ij (s Y_j - y_j(0)) + a_ij Y_j = Q_i is linear in the
// Y_j; the constants are the values at 0, Cj = y_j(0).
function system(odes, Ys, conds) {
    const n = Ys.length;
    const t = defs_1.cadr(Ys[0]);
    if (odes.length !== n || !Ys.every((F) => defs_1.cadr(F) === t)) {
        run_1.stop('dsolve: a system takes as many equations as functions like x(t), y(t) of one variable');
    }
    const s = symbol_1.usr_symbol('$s');
    const ys = Ys.map((_, j) => symbol_1.usr_symbol('$y' + (j + 1)));
    const ds = Ys.map((_, j) => symbol_1.usr_symbol('$d' + (j + 1)));
    const transforms = Ys.map((_, j) => symbol_1.usr_symbol('$Y' + (j + 1)));
    const lins = odes.map((ode) => {
        let E = ode;
        Ys.forEach((F, j) => {
            const dF = new defs_1.Cons(symbol_1.symbol(defs_1.DERIVATIVE), new defs_1.Cons(F, new defs_1.Cons(t, symbol_1.symbol(defs_1.NIL))));
            E = subst_1.subst(subst_1.subst(E, dF, ds[j]), F, ys[j]);
        });
        const lin = linearCoefficients(eval_1.Eval(E), [...ys, ...ds]);
        if (lin === null ||
            !freeOf(scan_1.build_tensor(lin.a), t) ||
            Ys.some((F) => order(ode, F, t) > 1 || find_1.Find(lin.q, defs_1.car(F)))) {
            run_1.stop('dsolve: only first-order linear systems with constant coefficients are supported');
        }
        return lin;
    });
    const x0 = startOf(lins.map((lin) => lin.q), t);
    if (x0 === null) {
        run_1.stop('dsolve: the position of a jump before ' + t + ' = 0 must be a number');
    }
    const eqs = lins.map((lin) => transforms.reduce((acc, Yj, j) => {
        const dYj = add_1.subtract(multiply_1.multiply(s, Yj), constant(j + 1));
        return add_1.add(acc, add_1.add(multiply_1.multiply(lin.a[n + j], dYj), multiply_1.multiply(lin.a[j], Yj)));
    }, multiply_1.negate(laplace_1.laplace(shifted(lin.q, t, x0), t, s))));
    const solved = solve_1.solveLinearSystem(scan_1.build_tensor(eqs), scan_1.build_tensor(transforms));
    if (transforms.some((Yj) => find_1.Find(solved, Yj))) {
        run_1.stop('dsolve: system has no unique solution');
    }
    const sol = scan_1.build_tensor(solved.elem.map((Yj) => laplace_1.invlaplace(Yj, s, t)));
    if (find_1.Find(sol, symbol_1.symbol(defs_1.LAPLACE)) || find_1.Find(sol, symbol_1.symbol(defs_1.INVLAPLACE))) {
        run_1.stop('dsolve: the laplace transform does not solve this system');
    }
    return fitAll([shifted(sol, t, multiply_1.negate(x0))], t, n, conds);
}
// number of successive derivatives of P, P itself first, that vanish at root
function multiplicity(P, r, root) {
    let m = 0;
    for (let p = P; isZero(eval_1.Eval(subst_1.subst(p, r, root))); p = derivative_1.derivative(p, r)) {
        m++;
    }
    return Math.max(m, 1);
}
// ------------------------------------------------------------- helpers
const isLog = (p) => defs_1.car(p) === symbol_1.symbol(defs_1.LOG);
// p as it is just before x0 when it jumps there: y(0) = 0 is the state that
// dirac(x) finds
function beforeJump(p, x, x0) {
    return jumpArguments(p, x)
        .filter((u) => isZero(eval_1.Eval(subst_1.subst(u, x, x0))))
        .reduce((acc, u) => {
        const a = derivative_1.derivative(u, x);
        const sign = assume_1.isPositive(a) ? -1 : assume_1.isNegative(a) ? 1 : 0;
        const put = (q, name, value) => subst_1.subst(q, list_1.makeList(symbol_1.symbol(name), u), value);
        return sign
            ? eval_1.Eval(put(put(put(acc, defs_1.SGN, bignum_1.integer(sign)), defs_1.ABS, multiply_1.multiply(bignum_1.integer(sign), u)), defs_1.DIRAC, defs_1.Constants.zero))
            : acc;
    }, p);
}
// p = 0 at y = y0; a p without value there does not vanish
function vanishes(p, y, y0) {
    try {
        return isZero(eval_1.Eval(subst_1.subst(p, y, y0)));
    }
    catch (e) {
        return false;
    }
}
// integral() stops when it finds none
function tryIntegral(f, x) {
    // simplify leaves (1+x)*exp(-x) as a product, which has no rule
    const expanded = eval_1.Eval(f);
    for (const g of misc_1.equal(expanded, f) ? [f] : [f, expanded]) {
        try {
            return integral_1.integral(g, x);
        }
        catch (e) {
            // the next form
        }
    }
    return null;
}
// real roots for c y^n + d, roots() writes y^2 = x^2 + C as
// y = i (-x^2 - C)^(1/2)
function polyRoots(p, y) {
    const cs = coeff_1.coeff(p, y);
    const n = cs.length - 1;
    if (n > 1 && cs.slice(1, n).every(isZero)) {
        let root = power_1.power(multiply_1.negate(multiply_1.divide(cs[0], cs[n])), bignum_1.rational(1, n));
        if (n % 2 === 0) {
            // y^2 = u^2: -abs(u) and abs(u) are -u and u
            root = factors(root).reduce((acc, q) => multiply_1.multiply(acc, defs_1.car(q) === symbol_1.symbol(defs_1.ABS) ? defs_1.cadr(q) : q), defs_1.Constants.one);
            return [multiply_1.negate(root), root];
        }
        return [root];
    }
    const r = roots_1.roots(p, y);
    return defs_1.istensor(r) ? r.tensor.elem : [r];
}
// exp(I), with each term k log(u), k free of vars, as u^k
// ponytail: abs(u) in the log is dropped, the sign is constant where the
// solution lives and the constant C absorbs it
function expOf(I, ...vars) {
    return terms(I).reduce((acc, t) => {
        const log = factors(t).find(isLog);
        const k = log && multiply_1.divide(t, log);
        return multiply_1.multiply(acc, log && freeOf(k, ...vars) ? power_1.power(stripAbs(defs_1.cadr(log)), k) : misc_1.exponential(t));
    }, defs_1.Constants.one);
}
const makeCall = (name, arg) => new defs_1.Cons(symbol_1.symbol(name), new defs_1.Cons(arg, symbol_1.symbol(defs_1.NIL)));
function stripAbs(p) {
    const strip = (q) => defs_1.car(q) === symbol_1.symbol(defs_1.ABS) ? strip(defs_1.cadr(q)) : defs_1.iscons(q) ? new defs_1.Cons(strip(defs_1.car(q)), strip(defs_1.cdr(q))) : q;
    return eval_1.Eval(strip(p));
}
exports.stripAbs = stripAbs;
// The constants C1..Cn of each solution fitted to the conditions one by
// one: a condition is solved for a constant, linearly if possible, else by
// solve, where several values give several solutions. The constants that
// stay are renumbered from C1. A solution the conditions contradict drops
// out.
function fitAll(sols, x, n, conds) {
    if (conds.length === 0) {
        return sols;
    }
    const Cs = Array.from({ length: n }, (_, i) => constant(i + 1));
    const fitted = sols.reduce((acc, sol) => acc.concat(fit(sol, x, Cs, conds)), []);
    return fitted.map((sol) => {
        Cs.filter((C) => find_1.Find(sol, C)).forEach((C, i) => {
            sol = subst_1.subst(sol, C, constant(i + 1));
        });
        return simplify_1.simplify(eval_1.Eval(sol));
    });
}
function fit(sol, x, Cs, conds) {
    if (conds.length === 0) {
        return [sol];
    }
    let eq;
    try {
        eq = add_1.subtract(atOrder(sol, x, conds[0]), conds[0].value);
    }
    catch (e) {
        run_1.stop('dsolve: the solution ' + sol + ' has no value at ' + x + ' = ' + conds[0].at);
    }
    if (isZero(eq)) {
        return fit(sol, x, Cs, conds.slice(1));
    }
    const open = Cs.filter((C) => find_1.Find(eq, C));
    for (const solveFor of [linearConstant, solvedFor]) {
        for (const C of open) {
            const values = solveFor(eq, C);
            if (values.length > 0) {
                return values.reduce((acc, v) => acc.concat(fit(eval_1.Eval(subst_1.subst(sol, C, v)), x, Cs, conds.slice(1))), []);
            }
        }
    }
    if (open.length > 0) {
        run_1.stop('dsolve: cannot fit the constants to the condition at ' + conds[0].at);
    }
    return [];
}
function linearConstant(eq, C) {
    const lin = laplace_1.linear(eq, C);
    return lin === null || isZero(lin[0]) ? [] : [multiply_1.divide(multiply_1.negate(lin[1]), lin[0])];
}
function solvedFor(eq, C) {
    try {
        return solve_transcendental_1.tidySolutions(solve_transcendental_1.solveEquation(eq, C));
    }
    catch (e) {
        return [];
    }
}
// C1 = H(x0, y0) for the relation H(x, y) = C1 of a separable equation
function initialConstant(H, y, x, conds) {
    if (conds.length !== 1 || conds[0].order !== 0) {
        run_1.stop('dsolve: a first-order equation takes one initial condition y(x0)=y0');
    }
    return eval_1.Eval(subst_1.subst(subst_1.subst(H, y, conds[0].value), x, conds[0].at));
}
// the branches that meet the conditions
function keepSatisfying(sols, x, conds) {
    return sols.filter((sol) => conds.every((c) => {
        const d = add_1.subtract(atOrder(sol, x, c), c.value);
        return isZero(d) || assume_1.constantSign(d) === 0; // log(...) of nested roots
    }));
}
function atOrder(sol, x, c) {
    let d = defs_1.istensor(sol) ? sol.tensor.elem[c.index] : sol; // a system
    d = beforeJump(d, x, c.at);
    // constant beside x0, the jumps of the terms cancel there
    d = eval_1.Eval(fourier_1.steps(d, x).reduce((p, step) => subst_1.subst(p, step, eval_1.Eval(subst_1.subst(step, x, c.at))), d));
    for (let i = 0; i < c.order; i++) {
        d = derivative_1.derivative(d, x);
    }
    return at_1.at(d, x, c.at);
}
