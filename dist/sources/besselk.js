"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.besselk = exports.Eval_besselk = void 0;
const defs_1 = require("../runtime/defs");
const otherCFunctions_1 = require("../runtime/otherCFunctions");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const besselj_1 = require("./besselj");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const infinity_1 = require("./infinity");
const is_1 = require("./is");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
// besselk(n,x), the modified Bessel function of the second kind:
// K_n = pi/2 (I_(-n) - I_n)/sin(n pi), for whole n the limit of it
function Eval_besselk(p1) {
    misc_1.checkArgCount(p1, 2);
    return besselk(eval_1.Eval(defs_1.caddr(p1)), eval_1.Eval(defs_1.cadr(p1)));
}
exports.Eval_besselk = Eval_besselk;
function besselk(x, N) {
    if (is_1.isZeroAtomOrTensor(x)) {
        run_1.stop('besselk: x must be positive'); // the pole, as in bessely
    }
    if (defs_1.isdouble(x) && x.d > 0 && defs_1.isNumericAtom(N)) {
        return bignum_1.double(otherCFunctions_1.besselK(bignum_1.nativeDouble(N), x.d));
    }
    if (is_1.isnegativeterm(N)) {
        return besselk(x, multiply_1.negate(N));
    }
    if (infinity_1.infinitySign(x) > 0) {
        return defs_1.Constants.zero;
    }
    if (!is_1.isnegativeterm(x) && besselj_1.hasClosedForm(N, x)) {
        return halfOrder(x, N);
    }
    return list_1.makeList(symbol_1.usr_symbol(defs_1.BESSELK), N, x);
}
exports.besselk = besselk;
// K_(1/2) = sqrt(pi/(2 x)) exp(-x) = K_(-1/2), then K_(n+1) = K_(n-1) + 2n/x K_n
function halfOrder(x, N) {
    if (is_1.isplusone(multiply_1.multiply(bignum_1.integer(2), N))) {
        const front = power_1.power(multiply_1.divide(defs_1.Constants.Pi(), multiply_1.multiply(bignum_1.integer(2), x)), bignum_1.rational(1, 2));
        return multiply_1.multiply(front, misc_1.exponential(multiply_1.negate(x)));
    }
    const inner = add_1.subtract(N, defs_1.Constants.one);
    const factor = multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), inner), x);
    return add_1.add(besselk(x, add_1.subtract(inner, defs_1.Constants.one)), multiply_1.multiply(factor, besselk(x, inner)));
}
