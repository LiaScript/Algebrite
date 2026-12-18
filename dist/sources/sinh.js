"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ysinh = exports.Eval_sinh = void 0;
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
//            exp(x) - exp(-x)
//  sinh(x) = ----------------
//                   2
function Eval_sinh(p1) {
    return ysinh(quantity_1.requireDimensionless(eval_1.Eval(defs_1.cadr(p1)), 'sinh'));
}
exports.Eval_sinh = Eval_sinh;
function ysinh(p1) {
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.ARCSINH)) {
        return defs_1.cadr(p1);
    }
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.ARCCOSH)) {
        return power_1.power(add_1.subtract(power_1.power(defs_1.cadr(p1), bignum_1.integer(2)), defs_1.Constants.one), bignum_1.rational(1, 2));
    }
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.ARCTANH)) {
        return multiply_1.divide(defs_1.cadr(p1), sin_1.rootOneMinusSquare(defs_1.cadr(p1)));
    }
    if (defs_1.isdouble(p1)) {
        return bignum_1.double(Math.sinh(p1.d));
    }
    if (is_1.isZeroAtomOrTensor(p1)) {
        return defs_1.Constants.zero;
    }
    if (is_1.isnegative(p1) && !is_1.isnegative(multiply_1.negate(p1))) {
        return multiply_1.negate(list_1.makeList(symbol_1.symbol(defs_1.SINH), multiply_1.negate(p1)));
    }
    return list_1.makeList(symbol_1.symbol(defs_1.SINH), p1);
}
exports.ysinh = ysinh;
