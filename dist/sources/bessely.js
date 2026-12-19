"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bessely = exports.Eval_bessely = void 0;
const defs_1 = require("../runtime/defs");
const run_1 = require("../runtime/run");
const otherCFunctions_1 = require("../runtime/otherCFunctions");
const symbol_1 = require("../runtime/symbol");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const infinity_1 = require("./infinity");
const is_1 = require("./is");
const list_1 = require("./list");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const misc_1 = require("./misc");
/* bessely =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
n,x

General description
-------------------

Bessel function of second kind.

*/
function Eval_bessely(p1) {
    misc_1.checkArgCount(p1, 2);
    // bessely(n, x): order first, then the argument
    return bessely(eval_1.Eval(defs_1.caddr(p1)), eval_1.Eval(defs_1.cadr(p1)));
}
exports.Eval_bessely = Eval_bessely;
function bessely(p1, p2) {
    return yybessely(p1, p2);
}
exports.bessely = bessely;
function yybessely(X, N) {
    const n = bignum_1.nativeInt(N);
    if (defs_1.isdouble(X) && (!isNaN(n) || (defs_1.isNumericAtom(N) && X.d > 0))) {
        return bignum_1.double(otherCFunctions_1.yn(bignum_1.nativeDouble(N), X.d));
    }
    // the pole, like bessely(0,0.0): left symbolic, x*bessely(1,x) was 0 at 0
    if (is_1.isZeroAtomOrTensor(X) && (!isNaN(n) || is_1.ispositivenumber(N))) {
        run_1.stop('bessely: x must be positive');
    }
    if (defs_1.isrational(N) && infinity_1.infinitySign(X) > 0) {
        return defs_1.Constants.zero;
    }
    if (is_1.isnegativeterm(N) && assume_1.isInteger(N) === true) {
        return multiply_1.multiply(power_1.power(defs_1.Constants.negOne, N), list_1.makeList(symbol_1.symbol(defs_1.BESSELY), multiply_1.negate(N), X));
    }
    return list_1.makeList(symbol_1.symbol(defs_1.BESSELY), N, X);
}
