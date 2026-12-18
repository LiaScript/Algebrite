"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Eval_tan = void 0;
const defs_1 = require("../runtime/defs");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const is_1 = require("./is");
const list_1 = require("./list");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const quantity_1 = require("./quantity");
const add_1 = require("./add");
const sin_1 = require("./sin");
// Tangent function of numerical and symbolic arguments
function Eval_tan(p1) {
    return tangent(quantity_1.requireDimensionless(eval_1.Eval(defs_1.cadr(p1)), 'tan'));
}
exports.Eval_tan = Eval_tan;
function tangent(p1) {
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.ARCTAN)) {
        return defs_1.cadr(p1);
    }
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.ARCSIN)) {
        return multiply_1.divide(defs_1.cadr(p1), sin_1.rootOneMinusSquare(defs_1.cadr(p1)));
    }
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.ARCCOS)) {
        return multiply_1.divide(sin_1.rootOneMinusSquare(defs_1.cadr(p1)), defs_1.cadr(p1));
    }
    // tan has period pi: tan(k*pi) = 0 and tan(x + k*pi) = tan(x) for
    // integer k
    if (sin_1.integerTimesPi(p1)) {
        return defs_1.Constants.zero;
    }
    if (defs_1.isadd(p1)) {
        const B = p1.tail().find((t) => sin_1.integerTimesPi(t));
        if (B) {
            return tangent(add_1.subtract(p1, B));
        }
    }
    if (defs_1.isdouble(p1)) {
        let d = Math.tan(p1.d);
        // the rounding error of a multiple of pi/2, not sin(10^(-20))
        if (Math.abs(d) < Math.min(1e-10, 1e-14 * Math.abs(p1.d))) {
            d = 0.0;
        }
        return bignum_1.double(d);
    }
    // tan function is antisymmetric, tan(-x) = -tan(x)
    if (is_1.isnegative(p1)) {
        const minus = multiply_1.negate(p1);
        if (!is_1.isnegative(minus)) { // see sin.ts
            return multiply_1.negate(tangent(minus));
        }
    }
    // multiply by 180/pi to go from radians to degrees.
    // we go from radians to degrees because it's much
    // easier to calculate symbolic results of most (not all) "classic"
    // angles (e.g. 30,45,60...) if we calculate the degrees
    // and the we do a switch on that.
    // Alternatively, we could look at the fraction of pi
    // (e.g. 60 degrees is 1/3 pi) but that's more
    // convoluted as we'd need to look at both numerator and
    // denominator.
    const n = bignum_1.nativeInt(multiply_1.divide(multiply_1.multiply(p1, bignum_1.integer(180)), defs_1.Constants.Pi()));
    // most "good" (i.e. compact) trigonometric results
    // happen for a round number of degrees. There are some exceptions
    // though, e.g. 22.5 degrees, which we don't capture here.
    if (n < 0 || isNaN(n)) {
        return list_1.makeList(symbol_1.symbol(defs_1.TAN), p1);
    }
    switch (n % 360) {
        case 0:
        case 180:
            return defs_1.Constants.zero;
        case 30:
        case 210:
            return multiply_1.multiply(bignum_1.rational(1, 3), power_1.power(bignum_1.integer(3), bignum_1.rational(1, 2)));
        case 150:
        case 330:
            return multiply_1.multiply(bignum_1.rational(-1, 3), power_1.power(bignum_1.integer(3), bignum_1.rational(1, 2)));
        case 45:
        case 225:
            return defs_1.Constants.one;
        case 135:
        case 315:
            return defs_1.Constants.negOne;
        case 60:
        case 240:
            return power_1.power(bignum_1.integer(3), bignum_1.rational(1, 2));
        case 120:
        case 300:
            return multiply_1.negate(power_1.power(bignum_1.integer(3), bignum_1.rational(1, 2)));
        // tan(15) = 2-3^(1/2), tan(75) = 2+3^(1/2)
        case 15:
        case 195:
            return add_1.subtract(bignum_1.integer(2), power_1.power(bignum_1.integer(3), bignum_1.rational(1, 2)));
        case 165:
        case 345:
            return add_1.subtract(power_1.power(bignum_1.integer(3), bignum_1.rational(1, 2)), bignum_1.integer(2));
        case 75:
        case 255:
            return add_1.add(bignum_1.integer(2), power_1.power(bignum_1.integer(3), bignum_1.rational(1, 2)));
        case 105:
        case 285:
            return multiply_1.negate(add_1.add(bignum_1.integer(2), power_1.power(bignum_1.integer(3), bignum_1.rational(1, 2))));
        // the poles, like sec(pi/2) and cot(0): left as tan(1/2*pi), a factor 0
        // beside it made the product 0 (tan(x)*cos(x) at pi/2 is 1)
        case 90:
        case 270:
            return run_1.stop('divide by zero');
        default:
            return list_1.makeList(symbol_1.symbol(defs_1.TAN), p1);
    }
}
