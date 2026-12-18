"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.conjugate = exports.splitNegatives = exports.conj = exports.Eval_conj = void 0;
const add_1 = require("./add");
const assume_1 = require("./assume");
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const clock_1 = require("./clock");
const eval_1 = require("./eval");
const is_1 = require("./is");
const log_1 = require("./log");
const multiply_1 = require("./multiply");
const polar_1 = require("./polar");
const power_1 = require("./power");
const subst_1 = require("./subst");
const list_1 = require("./list");
const symbol_1 = require("../runtime/symbol");
const quantity_1 = require("./quantity");
/* conj =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
z

General description
-------------------
Returns the complex conjugate of z.

*/
function Eval_conj(p1) {
    return conj(eval_1.Eval(defs_1.cadr(p1)));
}
exports.Eval_conj = Eval_conj;
// conjugate of an evaluated expression
function conj(p1) {
    p1 = splitNegatives(p1);
    // Symbols are real, so only powers of -1 (i is (-1)^(1/2)) are complex.
    // Without any, the value is real: going through polar would lose the
    // sign, since arg() assumes symbols positive (conj(a-b) gave abs(a-b)).
    if (!hasPowerOfMinusOne(p1)) {
        return assume_1.allSymbolsReal(p1) ? p1 : list_1.makeList(symbol_1.symbol(defs_1.CONJ), p1);
    }
    if (!find_1.Find(p1, defs_1.Constants.imaginaryunit)) {
        // example: (-1)^(1/3)
        return clock_1.clockform(conjugate(polar_1.polar(p1)));
    }
    else {
        return conjugate(p1);
    }
}
exports.conj = conj;
// (1-5^(1/2))^(1/3) looks real and is not: (-1)^(1/3)*(-1+5^(1/2))^(1/3), as
// the evaluator writes it for the base -5. Likewise the log of such a number.
function splitNegatives(p) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    const args = p.tail();
    const split = args.map(splitNegatives);
    if (split.some((a, i) => a !== args[i])) {
        p = eval_1.Eval(list_1.makeList(defs_1.car(p), ...split));
    }
    if (defs_1.ispower(p) && !is_1.isinteger(defs_1.caddr(p)) && !is_1.isminusone(defs_1.cadr(p)) && assume_1.isNegative(defs_1.cadr(p)) && assume_1.isReal(defs_1.caddr(p))) {
        return multiply_1.multiply(power_1.power(defs_1.Constants.negOne, defs_1.caddr(p)), power_1.power(multiply_1.negate(defs_1.cadr(p)), defs_1.caddr(p)));
    }
    if (defs_1.car(p) === symbol_1.symbol(defs_1.LOG) && assume_1.isNegative(defs_1.cadr(p))) {
        return add_1.add(log_1.logarithm(multiply_1.negate(defs_1.cadr(p))), multiply_1.multiply(defs_1.Constants.imaginaryunit, defs_1.Constants.Pi()));
    }
    return p;
}
exports.splitNegatives = splitNegatives;
function hasPowerOfMinusOne(p) {
    if (defs_1.ispower(p) && is_1.isminusone(defs_1.cadr(p))) {
        return true;
    }
    if (defs_1.istensor(p)) {
        return p.tensor.elem.some(hasPowerOfMinusOne);
    }
    return defs_1.iscons(p) && p.tail().some(hasPowerOfMinusOne);
}
// careful is you pass this one an expression with
// i (instead of (-1)^(1/2)) then this doesn't work!
function conjugate(p1) {
    const q = quantity_1.mapQuantity(p1, conjugate);
    if (q) {
        return q;
    }
    // flipping the sign of i conjugates only when the symbols are real
    if (!assume_1.allSymbolsReal(p1)) {
        return list_1.makeList(symbol_1.symbol(defs_1.CONJ), p1);
    }
    return eval_1.Eval(subst_1.subst(p1, defs_1.Constants.imaginaryunit, multiply_1.negate(defs_1.Constants.imaginaryunit)));
}
exports.conjugate = conjugate;
