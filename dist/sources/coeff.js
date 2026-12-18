"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.coeff = exports.Eval_coeff = void 0;
const defs_1 = require("../runtime/defs");
const symbol_1 = require("../runtime/symbol");
const at_1 = require("./at");
const is_1 = require("./is");
const add_1 = require("./add");
const eval_1 = require("./eval");
const filter_1 = require("./filter");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const subst_1 = require("./subst");
/* coeff =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
p,x,n

General description
-------------------
Returns the coefficient of x^n in polynomial p. The x argument can be omitted for polynomials in x.

*/
function Eval_coeff(p1) {
    // coeff(p,n) is coeff(p,x,n)
    const two = defs_1.cadddr(p1) === symbol_1.symbol(defs_1.NIL);
    const variable = two ? symbol_1.symbol(defs_1.SYMBOL_X) : defs_1.caddr(p1);
    const N = eval_1.Eval(two ? defs_1.caddr(p1) : defs_1.cadddr(p1));
    // divide p by x^n, keep the constant part
    return symbol_1.withFreeVariables(at_1.boundToValue([variable]), () => {
        const X = eval_1.Eval(variable);
        return filter_1.filter(multiply_1.divide(eval_1.Eval(defs_1.cadr(p1)), power_1.power(X, N)), X);
    });
}
exports.Eval_coeff = Eval_coeff;
//-----------------------------------------------------------------------------
//
//  Get polynomial coefficients
//
//  Input:  p(x) (the polynomial)
//
//          x (the variable)
//
//  Output:    Returns the array of coefficients:
//
//      [Coefficient of x^0, ..., Coefficient of x^(n-1)]
//
//-----------------------------------------------------------------------------
function coeff(p, x) {
    const coefficients = [];
    // each c is evaluated, so p must be too, else p - c may not cancel
    // structurally (-(-1)^(5/6) vs its evaluated rectangular form) and the
    // loop divides by x until subst(p, x, 0) divides by zero. x stays free.
    p = symbol_1.inChildScope(() => {
        symbol_1.set_binding(x, x);
        return eval_1.Eval(p);
    });
    while (true) {
        const c = eval_1.Eval(subst_1.subst(p, x, defs_1.Constants.zero));
        coefficients.push(c);
        p = add_1.subtract(p, c);
        // a tensor of zeros too: x-[1,2] is [x-1,x-2], and the loop ran forever
        if (is_1.isZeroAtomOrTensor(p)) {
            return coefficients;
        }
        p = defs_1.doexpand(multiply_1.divide, p, x);
    }
}
exports.coeff = coeff;
