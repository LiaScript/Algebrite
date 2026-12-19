"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Eval_round = void 0;
const assume_1 = require("./assume");
const defs_1 = require("../runtime/defs");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const bignum_1 = require("./bignum");
const decimals_1 = require("./decimals");
const eval_1 = require("./eval");
const float_1 = require("./float");
const floor_1 = require("./floor");
const is_1 = require("./is");
const list_1 = require("./list");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const quantity_1 = require("./quantity");
function Eval_round(p1) {
    const arg = eval_1.Eval(defs_1.cadr(p1));
    const digits = eval_1.Eval(defs_1.caddr(p1));
    if (digits === symbol_1.symbol(defs_1.NIL)) {
        return quantity_1.mapQuantity(arg, yround) || yround(arg);
    }
    const n = defs_1.isNumericAtom(digits) ? bignum_1.nativeInt(digits) : NaN;
    if (isNaN(n)) {
        run_1.stop('round: the number of digits must be an integer');
    }
    const round = (p) => roundDigits(p, n);
    return quantity_1.mapQuantity(arg, round) || round(arg);
}
exports.Eval_round = Eval_round;
// round(2.567,2) = 2.57 in exact arithmetic: 2.675*100 is 267.49999999999997
// in floats. round(x,2) is round(100*x)/100.
function roundDigits(p1, n) {
    const scale = power_1.power(bignum_1.integer(10), bignum_1.integer(n));
    const r = multiply_1.divide(yround(multiply_1.multiply(decimals_1.decimalsToFractions(p1), scale)), scale);
    return decimals_1.hasDouble(p1) || defs_1.defs.evaluatingAsFloats ? float_1.zzfloat(r) : r;
}
function yround(p1) {
    if (!defs_1.isNumericAtom(p1)) {
        // an integer by the assumptions, e.g. n or n^2+1 for integer n
        return assume_1.isInteger(p1)
            ? p1
            : floor_1.constantFloor(add_1.add(p1, bignum_1.rational(1, 2))) || list_1.makeList(symbol_1.symbol(defs_1.ROUND), p1);
    }
    if (defs_1.isdouble(p1)) {
        return bignum_1.double(Math.round(p1.d));
    }
    if (is_1.isinteger(p1)) {
        return p1;
    }
    // exact, like Math.round: floor(x + 1/2)
    return floor_1.yfloor(add_1.add(p1, bignum_1.rational(1, 2)));
}
