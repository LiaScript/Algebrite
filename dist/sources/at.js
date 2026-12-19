"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.primeCall = exports.primeName = exports.primeOrder = exports.primeVariable = exports.makeAt = exports.canRename = exports.at = exports.evalTransform = exports.evalFreeThenAt = exports.evalRest = exports.variablesToFree = exports.evalFree = exports.evalAtValue = exports.boundToValue = exports.Eval_at = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const misc_1 = require("./misc");
const symbol_1 = require("../runtime/symbol");
const eval_1 = require("./eval");
const guess_1 = require("./guess");
const is_1 = require("./is");
const list_1 = require("./list");
const subst_1 = require("./subst");
/* at =====================================================================

at(expr, x, value) is expr at x = value, the substitution done after
differentiating: at(d(y(t),t),t,0) is y'(0).

It stays unevaluated while expr has a derivative with respect to x that
can't be computed (an unknown function). For an unknown function of the
variable alone, d(...d(y(x),x)...,x), it prints as y'(value), y''(value),
..., and y'(value) can be typed in.

*/
function Eval_at(p1) {
    const x = defs_1.issymbol(defs_1.caddr(p1)) ? defs_1.caddr(p1) : eval_1.Eval(defs_1.caddr(p1));
    const value = eval_1.Eval(defs_1.cadddr(p1));
    const result = () => at(eval_1.Eval(defs_1.cadr(p1)), x, value);
    return symbol_1.withFreeVariables(defs_1.issymbol(x) ? [x] : [], result);
}
exports.Eval_at = Eval_at;
// The variables among ps that have a value (x=2). One that stands for another
// symbol or a list of them (v=x, X=[x,y]) only names these and is replaced.
function boundToValue(ps) {
    const names = (v) => defs_1.issymbol(v) || (defs_1.istensor(v) && v.tensor.elem.some(defs_1.issymbol));
    return ps.filter((p) => defs_1.issymbol(p) && p !== symbol_1.symbol(defs_1.NIL) && !names(eval_1.Eval(p)));
}
exports.boundToValue = boundToValue;
// d(f,x) and integral(f,x) after x=2: the result in x, then its value at 2.
function evalAtValue(p1, evaluate) {
    const arg = defs_1.caddr(p1) === symbol_1.symbol(defs_1.NIL) ? guess_1.guess(defs_1.cadr(p1)) : defs_1.caddr(p1);
    const later = defs_1.iscons(p1) ? boundToValue(p1.tail().slice(2)) : [];
    const xs = boundToValue(listed(arg)).concat(laterVariables(defs_1.cadr(p1), later));
    return evalFreeThenAt(xs, () => evaluate(p1));
}
exports.evalAtValue = evalAtValue;
// In d(f,x,y) a symbol with a number may be the next variable or the order n
// of d(f,x,n). x, y, z, t, s are variables, i to n orders as in d(x^n,x,n),
// any other name is a variable when f depends on it.
function laterVariables(f, later) {
    if (later.length === 0) {
        return later;
    }
    const F = symbol_1.withFreeVariables(later, () => eval_1.Eval(f));
    const isOrder = (s) => defs_1.isNumericAtom(eval_1.Eval(s)) &&
        !variableNames().includes(s) &&
        (/^[i-n]$/.test(s.printname) || !find_1.Find(F, s));
    return later.filter((s) => !isOrder(s));
}
// the names guess() knows
const variableNames = () => [defs_1.SYMBOL_X, defs_1.SYMBOL_Y, defs_1.SYMBOL_Z, defs_1.SYMBOL_T, defs_1.SYMBOL_S].map(symbol_1.symbol);
// solve(f,x,...) after x=2: x is free in f, the result does not depend on its
// value.
function evalFree(p1, evaluate) {
    const xs = variablesToFree(defs_1.cadr(p1), defs_1.caddr(p1));
    const call = xs.length > 0 ? evalRest(p1) : p1;
    return symbol_1.withFreeVariables(xs, () => evaluate(call));
}
exports.evalFree = evalFree;
// The variables given as arg that have a value. Without arg the variable is
// guessed: after x=2 as y in solve(x+y=5).
function variablesToFree(f, arg) {
    if (arg === symbol_1.symbol(defs_1.NIL)) {
        if (variableNames().some((s) => find_1.Find(f, s) && symbol_1.get_binding(s) === s)) {
            return [];
        }
        arg = guess_1.guess(f);
    }
    return boundToValue(listed(arg));
}
exports.variablesToFree = variablesToFree;
// the arguments after f and x (start value, expansion point) evaluated: they
// see the value of x
function evalRest(p1) {
    return defs_1.iscons(p1)
        ? list_1.makeList(defs_1.car(p1), ...p1.tail().map((p, i) => (i < 2 ? p : eval_1.Eval(p))))
        : p1;
}
exports.evalRest = evalRest;
// [x,y], also through X=[x,y]
function listed(arg) {
    const list = defs_1.issymbol(arg) ? symbol_1.get_binding(arg) : arg;
    return defs_1.istensor(list) ? list.tensor.elem : [arg];
}
// evaluate() with the variables xs free, then their values in the result
function evalFreeThenAt(xs, evaluate) {
    if (xs.length === 0) {
        return evaluate();
    }
    const values = xs.map(eval_1.Eval);
    return symbol_1.withFreeVariables(xs, () => xs.reduce((p, x, i) => at(p, x, values[i]), evaluate()));
}
exports.evalFreeThenAt = evalFreeThenAt;
// laplace(f,t,s), fourier(f,x,w) and their inverses, with the default names x
// and y: the variable is free in f, also after t=2. A target that is no symbol
// (s=3) goes in at the end, the rules differentiate with respect to it.
function evalTransform(p1, x, y, transform) {
    const variable = defs_1.caddr(p1) === symbol_1.symbol(defs_1.NIL) ? x : defs_1.caddr(p1);
    const target = eval_1.Eval(defs_1.cadddr(p1) === symbol_1.symbol(defs_1.NIL) ? y : defs_1.cadddr(p1));
    return symbol_1.withFreeVariables(boundToValue([variable]), () => {
        const f = eval_1.Eval(defs_1.cadr(p1));
        const X = eval_1.Eval(variable);
        if (!defs_1.issymbol(target)) {
            const z = symbol_1.usr_symbol('$z'); // the parser can't produce it
            const F = transform(f, X, z);
            // not transform(f, X, target): the rules differentiate with respect to
            // it. An open call with another f ends here in the next round.
            return defs_1.car(F) === defs_1.car(p1) && misc_1.equal(defs_1.cadr(F), f)
                ? list_1.makeList(defs_1.car(p1), f, X, target)
                : eval_1.Eval(subst_1.subst(F, z, target));
        }
        return transform(f, X, target);
    });
}
exports.evalTransform = evalTransform;
function at(expr, x, value) {
    // subst turns each derivative with respect to x into an at(); for expr
    // itself that must not be evaluated again, it would come back here
    const open = defs_1.car(expr) === symbol_1.symbol(defs_1.DERIVATIVE) || defs_1.car(expr) === symbol_1.symbol(defs_1.INTEGRAL);
    if (open && defs_1.caddr(expr) === x) {
        return makeAt(expr, x, value);
    }
    return eval_1.Eval(subst_1.subst(expr, x, value));
}
exports.at = at;
// Substituting a free symbol not already in expr just renames the
// variable: at(d(y(t),t),t,a) is d(y(a),a).
function canRename(expr, value) {
    return symbol_1.is_usr_symbol(value) && !find_1.Find(expr, value);
}
exports.canRename = canRename;
// The unevaluated at(), in canonical form: primes use a fixed variable, so
// y'(0) from subst, from laplace and typed in are the same expression.
function makeAt(expr, x, value) {
    if (isAwayFromImpulse(expr, x, value)) {
        return defs_1.Constants.zero;
    }
    if (canRename(expr, value)) {
        return eval_1.Eval(subst_1.subst(expr, x, value));
    }
    if (primeOrder(expr, x) > 0 && x !== primeVariable()) {
        return makeAt(subst_1.subst(expr, x, primeVariable()), primeVariable(), value);
    }
    return list_1.makeList(symbol_1.symbol(defs_1.AT), expr, x, value);
}
exports.makeAt = makeAt;
// dirac'(-1): the derivatives of an impulse are 0 beside it, like dirac(-1)
function isAwayFromImpulse(expr, x, value) {
    while (defs_1.car(expr) === symbol_1.symbol(defs_1.DERIVATIVE) && defs_1.caddr(expr) === x) {
        expr = defs_1.cadr(expr);
    }
    return defs_1.car(expr) === symbol_1.symbol(defs_1.DIRAC) && is_1.isZeroAtomOrTensor(eval_1.Eval(subst_1.subst(expr, x, value)));
}
// placeholder variable of the prime notation, the parser can't produce it
function primeVariable() {
    return symbol_1.usr_symbol('$x');
}
exports.primeVariable = primeVariable;
// n for d(...d(y(x),x)...,x) with y a function of x alone, else 0
function primeOrder(expr, x) {
    let n = 0;
    while (defs_1.car(expr) === symbol_1.symbol(defs_1.DERIVATIVE) && defs_1.caddr(expr) === x) {
        expr = defs_1.cadr(expr);
        n++;
    }
    const isCallOfXAlone = defs_1.iscons(expr) &&
        defs_1.issymbol(defs_1.car(expr)) &&
        defs_1.cadr(expr) === x &&
        defs_1.cddr(expr) === symbol_1.symbol(defs_1.NIL);
    return isCallOfXAlone ? n : 0;
}
exports.primeOrder = primeOrder;
// "y''(0)" for at(d(d(y(x),x),x),x,0), else null
function primeName(p) {
    if (defs_1.car(p) !== symbol_1.symbol(defs_1.AT)) {
        return null;
    }
    const expr = defs_1.cadr(p);
    const n = primeOrder(expr, defs_1.caddr(p));
    if (n === 0) {
        return null;
    }
    let f = expr;
    while (defs_1.car(f) === symbol_1.symbol(defs_1.DERIVATIVE)) {
        f = defs_1.cadr(f);
    }
    return defs_1.car(f).toString() + "'".repeat(n);
}
exports.primeName = primeName;
// y'(value) typed in: at(d(y(x),x),x,value) with the prime variable
function primeCall(name, order, value) {
    const x = primeVariable();
    let expr = list_1.makeList(symbol_1.usr_symbol(name), x);
    for (let i = 0; i < order; i++) {
        expr = list_1.makeList(symbol_1.symbol(defs_1.DERIVATIVE), expr, x);
    }
    return list_1.makeList(symbol_1.symbol(defs_1.AT), expr, x, value);
}
exports.primeCall = primeCall;
