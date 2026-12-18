"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.erfc = exports.erf = exports.Eval_erfc = void 0;
const defs_1 = require("../runtime/defs");
const symbol_1 = require("../runtime/symbol");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const is_1 = require("./is");
const list_1 = require("./list");
const misc_1 = require("./misc");
//-----------------------------------------------------------------------------
//
//  Author : philippe.billet@noos.fr
//
//  erfc(x)
//
//-----------------------------------------------------------------------------
function Eval_erfc(p1) {
    misc_1.checkArgCount(p1, 1);
    return yerfc(eval_1.Eval(defs_1.cadr(p1)));
}
exports.Eval_erfc = Eval_erfc;
function yerfc(p1) {
    if (defs_1.isdouble(p1)) {
        const d = erfc(p1.d);
        return bignum_1.double(d);
    }
    if (is_1.isZeroAtomOrTensor(p1)) {
        return defs_1.Constants.one;
    }
    return list_1.makeList(symbol_1.symbol(defs_1.ERFC), p1);
}
// erf(x) = 2 x exp(-x^2)/sqrt(pi) * sum (2 x^2)^k/(1*3*...*(2k+1)): only
// positive terms, so full relative accuracy, also for tiny x
function erf(x) {
    if (Math.abs(x) > 2) {
        return x > 0 ? 1 - erfc(x) : erfc(-x) - 1;
    }
    let term = x;
    let sum = x;
    for (let k = 1; Math.abs(term) > 1e-17 * Math.abs(sum); k++) {
        term *= (2 * x * x) / (2 * k + 1);
        sum += term;
    }
    return (2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * sum;
}
exports.erf = erf;
// above 1 the continued fraction exp(-x^2)/sqrt(pi)/(x+(1/2)/(x+1/(x+(3/2)/...)))
// since 1-erf(x) has lost its digits there
function erfc(x) {
    if (!(x > 1)) {
        return 1 - erf(x);
    }
    if (x > 28) {
        return 0; // below the smallest double
    }
    let f = x;
    for (let k = 200; k > 0; k--) {
        f = x + k / 2 / f;
    }
    // x^2 = y^2+(x-y)*(x+y) with y^2 exact: the rounding error of x^2 counts in exp
    const y = Math.round(x * 16) / 16;
    return (Math.exp(-y * y) * Math.exp(-(x - y) * (x + y))) / (Math.sqrt(Math.PI) * f);
}
exports.erfc = erfc;
