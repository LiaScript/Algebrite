"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasClosedForm = exports.besselj = exports.Eval_besselj = void 0;
const defs_1 = require("../runtime/defs");
const otherCFunctions_1 = require("../runtime/otherCFunctions");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const cos_1 = require("./cos");
const eval_1 = require("./eval");
const infinity_1 = require("./infinity");
const is_1 = require("./is");
const list_1 = require("./list");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const sin_1 = require("./sin");
const misc_1 = require("./misc");
/* besselj =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
n,x

General description
-------------------

Returns a solution to the Bessel differential equation (Bessel function of first kind).

Recurrence relation:

  besselj(n,x) = (2/x) (n-1) besselj(n-1,x) - besselj(n-2,x)

  besselj(1/2,x) = sqrt(2/pi/x) sin(x)

  besselj(-1/2,x) = sqrt(2/pi/x) cos(x)

For negative n, reorder the recurrence relation as:

  besselj(n-2,x) = (2/x) (n-1) besselj(n-1,x) - besselj(n,x)

Substitute n+2 for n to obtain

  besselj(n,x) = (2/x) (n+1) besselj(n+1,x) - besselj(n+2,x)

Examples:

  besselj(3/2,x) = (1/x) besselj(1/2,x) - besselj(-1/2,x)

  besselj(-3/2,x) = -(1/x) besselj(-1/2,x) - besselj(1/2,x)

*/
function Eval_besselj(p1) {
    misc_1.checkArgCount(p1, 2);
    // besselj(n, x): order first, then the argument
    return besselj(eval_1.Eval(defs_1.caddr(p1)), eval_1.Eval(defs_1.cadr(p1)));
}
exports.Eval_besselj = Eval_besselj;
function besselj(p1, p2) {
    return yybesselj(p1, p2);
}
exports.besselj = besselj;
// Orders n+1/2 in terms of sin and cos, besseli and besselk with exp: up to
// 41/2, the recursion takes twice as long for every step, and not for a
// number x below the order, where the terms cancel: float(besselj(21/2,1/100))
// was wrong.
function hasClosedForm(N, X) {
    if (N.k !== defs_1.NUM || !defs_1.MEQUAL(N.b, 2)) {
        return false;
    }
    const n = Math.abs(bignum_1.nativeDouble(N));
    return n === 0.5 || (n < 21 && !(defs_1.isNumericAtom(X) && Math.abs(bignum_1.nativeDouble(X)) < n));
}
exports.hasClosedForm = hasClosedForm;
function yybesselj(X, N) {
    const n = bignum_1.nativeInt(N);
    // numerical result
    if (defs_1.isdouble(X) && (!isNaN(n) || (defs_1.isNumericAtom(N) && X.d > 0))) {
        return bignum_1.double(otherCFunctions_1.jn(bignum_1.nativeDouble(N), X.d));
    }
    // the oscillation dies off like 1/sqrt(x)
    if (defs_1.isrational(N) && (infinity_1.infinitySign(X) > 0 || (infinity_1.infinitySign(X) < 0 && is_1.isinteger(N)))) {
        return defs_1.Constants.zero;
    }
    // besselj(0,0) = 1
    if (is_1.isZeroAtomOrTensor(X) && is_1.isZeroAtomOrTensor(N)) {
        return defs_1.Constants.one;
    }
    // J_n(0) = 0 for integer n != 0 and for n > 0
    if (is_1.isZeroAtomOrTensor(X) && (!isNaN(n) || is_1.ispositivenumber(N))) {
        return defs_1.Constants.zero;
    }
    if (is_1.isZeroAtomOrTensor(X) && is_1.isnegativenumber(N)) {
        run_1.stop('divide by zero'); // the pole: 0*besselj(-1/3,0) is not 0
    }
    // J_n(-x) = (-x)^n/x^n J_n(x), also for (2/(pi*x))^(1/2) below
    if (is_1.isnegativeterm(X)) {
        return multiply_1.multiply(multiply_1.multiply(power_1.power(X, N), power_1.power(multiply_1.negate(X), multiply_1.negate(N))), besselj(multiply_1.negate(X), N));
    }
    // half arguments
    if (hasClosedForm(N, X)) {
        // n = 1/2
        if (defs_1.MEQUAL(N.q.a, 1)) {
            const twoOverPi = defs_1.defs.evaluatingAsFloats
                ? bignum_1.double(2.0 / Math.PI)
                : multiply_1.divide(bignum_1.integer(2), symbol_1.symbol(defs_1.PI));
            return multiply_1.multiply(power_1.power(multiply_1.divide(twoOverPi, X), bignum_1.rational(1, 2)), sin_1.sine(X));
        }
        // n = -1/2
        if (defs_1.MEQUAL(N.q.a, -1)) {
            const twoOverPi = defs_1.defs.evaluatingAsFloats
                ? bignum_1.double(2.0 / Math.PI)
                : multiply_1.divide(bignum_1.integer(2), symbol_1.symbol(defs_1.PI));
            return multiply_1.multiply(power_1.power(multiply_1.divide(twoOverPi, X), bignum_1.rational(1, 2)), cos_1.cosine(X));
        }
        // J_n(x) = (2/x) (n-sgn(n)) J_(n-sgn(n))(x) - J_(n-2*sgn(n))(x)
        const SGN = bignum_1.integer(defs_1.MSIGN(N.q.a));
        return add_1.subtract(multiply_1.multiply(multiply_1.multiply(multiply_1.divide(bignum_1.integer(2), X), add_1.subtract(N, SGN)), besselj(X, add_1.subtract(N, SGN))), besselj(X, add_1.subtract(N, multiply_1.multiply(bignum_1.integer(2), SGN))));
    }
    if (is_1.isnegativeterm(N) && assume_1.isInteger(N) === true) {
        return multiply_1.multiply(power_1.power(defs_1.Constants.negOne, N), list_1.makeList(symbol_1.symbol(defs_1.BESSELJ), multiply_1.negate(N), X));
    }
    return list_1.makeList(symbol_1.symbol(defs_1.BESSELJ), N, X);
}
