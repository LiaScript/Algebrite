"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Eval_ceiling = void 0;
const assume_1 = require("./assume");
const defs_1 = require("../runtime/defs");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const is_1 = require("./is");
const list_1 = require("./list");
const mmul_1 = require("./mmul");
const floor_1 = require("./floor");
const multiply_1 = require("./multiply");
const quantity_1 = require("./quantity");
/* ceiling =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
x

General description
-------------------

Returns the smallest integer not less than x.

*/
function Eval_ceiling(p1) {
    const arg = eval_1.Eval(defs_1.cadr(p1));
    return quantity_1.mapQuantity(arg, ceiling) || ceiling(arg);
}
exports.Eval_ceiling = Eval_ceiling;
function ceiling(p1) {
    return yyceiling(p1);
}
function yyceiling(p1) {
    if (!defs_1.isNumericAtom(p1)) {
        // an integer by the assumptions, e.g. n or n^2+1 for integer n
        if (assume_1.isInteger(p1)) {
            return p1;
        }
        const n = floor_1.constantFloor(multiply_1.negate(p1));
        return n ? multiply_1.negate(n) : list_1.makeList(symbol_1.symbol(defs_1.CEILING), p1);
    }
    if (defs_1.isdouble(p1)) {
        return bignum_1.double(Math.ceil(p1.d));
    }
    if (is_1.isinteger(p1)) {
        return p1;
    }
    let result = new defs_1.Num(mmul_1.mdiv(p1.q.a, p1.q.b));
    if (!is_1.isnegativenumber(p1)) {
        result = add_1.add(result, defs_1.Constants.one);
    }
    return result;
}
