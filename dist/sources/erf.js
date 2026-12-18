"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Eval_erf = void 0;
const defs_1 = require("../runtime/defs");
const symbol_1 = require("../runtime/symbol");
const bignum_1 = require("./bignum");
const erfc_1 = require("./erfc");
const eval_1 = require("./eval");
const float_1 = require("./float");
const is_1 = require("./is");
const list_1 = require("./list");
const multiply_1 = require("./multiply");
const misc_1 = require("./misc");
/* erf =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Authors
-------
philippe.billet@noos.fr

Parameters
----------
x

General description
-------------------
Error function erf(x).
erf(-x)=erf(x)

*/
function Eval_erf(p1) {
    misc_1.checkArgCount(p1, 1);
    return yerf(eval_1.Eval(defs_1.cadr(p1)));
}
exports.Eval_erf = Eval_erf;
function yerf(p1) {
    if (defs_1.isdouble(p1)) {
        return bignum_1.double(1.0 - erfc_1.erfc(p1.d));
    }
    if (is_1.isZeroAtomOrTensor(p1)) {
        return defs_1.Constants.zero;
    }
    if (is_1.isnegativeterm(p1)) {
        return multiply_1.negate(list_1.makeList(symbol_1.symbol(defs_1.ERF), multiply_1.negate(p1)));
    }
    // erf(i*y) = i*erfi(y)
    if (defs_1.defs.evaluatingAsFloats || is_1.isfloating(p1)) {
        const y = float_1.zzfloat(multiply_1.divide(p1, defs_1.Constants.imaginaryunit));
        if (defs_1.isdouble(y)) {
            return multiply_1.multiply(bignum_1.double(erfi(y.d)), defs_1.Constants.imaginaryunit);
        }
    }
    return list_1.makeList(symbol_1.symbol(defs_1.ERF), p1);
}
// 2/sqrt(pi) * sum y^(2k+1)/(k!*(2k+1)), all terms of one sign
function erfi(y) {
    let term = y;
    let sum = y;
    for (let k = 1; isFinite(sum) && Math.abs(term) > 1e-17 * Math.abs(sum); k++) {
        term *= (y * y) / k;
        sum += term / (2 * k + 1);
    }
    return (2 / Math.sqrt(Math.PI)) * sum;
}
