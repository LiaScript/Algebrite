"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ycosh = exports.Eval_cosh = void 0;
const defs_1 = require("../runtime/defs");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const is_1 = require("./is");
const list_1 = require("./list");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const quantity_1 = require("./quantity");
const sin_1 = require("./sin");
/* cosh =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
x

General description
-------------------
Returns the hyperbolic cosine of x

```
            exp(x) + exp(-x)
  cosh(x) = ----------------
                   2
```

*/
function Eval_cosh(p1) {
    return ycosh(quantity_1.requireDimensionless(eval_1.Eval(defs_1.cadr(p1)), 'cosh'));
}
exports.Eval_cosh = Eval_cosh;
function ycosh(p1) {
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.ARCCOSH)) {
        return defs_1.cadr(p1);
    }
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.ARCSINH)) {
        return power_1.power(add_1.add(power_1.power(defs_1.cadr(p1), bignum_1.integer(2)), defs_1.Constants.one), bignum_1.rational(1, 2));
    }
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.ARCTANH)) {
        return multiply_1.divide(defs_1.Constants.one, sin_1.rootOneMinusSquare(defs_1.cadr(p1)));
    }
    if (defs_1.isdouble(p1)) {
        let d = Math.cosh(p1.d);
        if (Math.abs(d) < 1e-10) {
            d = 0.0;
        }
        return bignum_1.double(d);
    }
    if (is_1.isZeroAtomOrTensor(p1)) {
        return defs_1.Constants.one;
    }
    return list_1.makeList(symbol_1.symbol(defs_1.COSH), is_1.isnegative(p1) && !is_1.isnegative(multiply_1.negate(p1)) ? multiply_1.negate(p1) : p1);
}
exports.ycosh = ycosh;
