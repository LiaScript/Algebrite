"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mdivrem = exports.mmod = exports.mdiv = exports.mmul = void 0;
// Bignum multiplication and division
function mmul(a, b) {
    return a.multiply(b);
}
exports.mmul = mmul;
function mdiv(a, b) {
    return a.divide(b);
}
exports.mdiv = mdiv;
function mmod(a, b) {
    return a.mod(b);
}
exports.mmod = mmod;
// return both quotient and remainder of a/b
// we'd have this method as divmod(number)
// but obviously doesn't change the passed parameters
function mdivrem(a, b) {
    const toReturn = a.divmod(b);
    return [toReturn.quotient, toReturn.remainder];
}
exports.mdivrem = mdivrem;
//if SELFTEST
// small integer tests
