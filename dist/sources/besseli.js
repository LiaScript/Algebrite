"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.besseli = exports.Eval_besseli = void 0;
const defs_1 = require("../runtime/defs");
const otherCFunctions_1 = require("../runtime/otherCFunctions");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const besselj_1 = require("./besselj");
const bignum_1 = require("./bignum");
const cosh_1 = require("./cosh");
const eval_1 = require("./eval");
const infinity_1 = require("./infinity");
const is_1 = require("./is");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const sinh_1 = require("./sinh");
// besseli(n,x), the modified Bessel function of the first kind, the order
// first like besselj: I_n(x) = sum (x/2)^(2k+n)/(k! Gamma(n+k+1))
function Eval_besseli(p1) {
    misc_1.checkArgCount(p1, 2);
    return besseli(eval_1.Eval(defs_1.caddr(p1)), eval_1.Eval(defs_1.cadr(p1)));
}
exports.Eval_besseli = Eval_besseli;
function besseli(x, N) {
    if (defs_1.isdouble(N) && Math.abs(N.d) % 1 === 0.5) {
        N = bignum_1.rational(2 * N.d, 2); // beside a decimal x the order comes as 0.5
    }
    const n = bignum_1.nativeInt(N);
    if (defs_1.isdouble(x) && (!isNaN(n) || (defs_1.isNumericAtom(N) && x.d > 0))) {
        return bignum_1.double(otherCFunctions_1.besselI(bignum_1.nativeDouble(N), x.d));
    }
    // I_n(-x) = (-x)^n/x^n I_n(x), (-1)^n for integer n
    if ((infinity_1.infinitySign(x) < 0 || is_1.isnegativeterm(x)) && assume_1.isInteger(N) === true) {
        return multiply_1.multiply(power_1.power(defs_1.Constants.negOne, N), besseli(multiply_1.negate(x), N));
    }
    if (is_1.isnegativeterm(x) && defs_1.isNumericAtom(N)) {
        return multiply_1.multiply(multiply_1.multiply(power_1.power(x, N), power_1.power(multiply_1.negate(x), multiply_1.negate(N))), besseli(multiply_1.negate(x), N));
    }
    if (infinity_1.infinitySign(x) > 0) {
        return symbol_1.symbol(defs_1.INF);
    }
    if (is_1.isZeroAtomOrTensor(x)) {
        if (is_1.isZeroAtomOrTensor(N)) {
            return defs_1.Constants.one;
        }
        if (!isNaN(n) || is_1.ispositivenumber(N)) {
            return defs_1.Constants.zero;
        }
        if (is_1.isnegativenumber(N)) {
            run_1.stop('divide by zero'); // the pole: 0*besseli(-1/3,0) is not 0
        }
    }
    if (besselj_1.hasClosedForm(N, x)) {
        return halfOrder(x, N);
    }
    if (is_1.isnegativeterm(N) && assume_1.isInteger(N) === true) {
        return besseli(x, multiply_1.negate(N));
    }
    return list_1.makeList(symbol_1.usr_symbol(defs_1.BESSELI), N, x);
}
exports.besseli = besseli;
// I_(1/2) = sqrt(2/(pi x)) sinh(x), I_(-1/2) = sqrt(2/(pi x)) cosh(x), the
// others from I_(n-1) - I_(n+1) = 2n/x I_n
function halfOrder(x, N) {
    const twice = multiply_1.multiply(bignum_1.integer(2), N);
    if (is_1.isplusone(twice) || is_1.isplusone(multiply_1.negate(twice))) {
        const front = power_1.power(multiply_1.divide(bignum_1.integer(2), multiply_1.multiply(defs_1.Constants.Pi(), x)), bignum_1.rational(1, 2));
        return multiply_1.multiply(front, is_1.isplusone(twice) ? sinh_1.ysinh(x) : cosh_1.ycosh(x));
    }
    const s = bignum_1.integer(is_1.isnegativeterm(N) ? -1 : 1);
    const inner = add_1.subtract(N, s);
    const factor = multiply_1.divide(multiply_1.multiply(bignum_1.integer(-2), multiply_1.multiply(s, inner)), x);
    return add_1.add(besseli(x, add_1.subtract(inner, s)), multiply_1.multiply(factor, besseli(x, inner)));
}
