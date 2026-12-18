"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.settleInfinity = exports.valueAtInfinity = exports.infinitySign = void 0;
const defs_1 = require("../runtime/defs");
const symbol_1 = require("../runtime/symbol");
const bignum_1 = require("./bignum");
const float_1 = require("./float");
const is_1 = require("./is");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
// 1 for inf, -1 for -inf, 0 for anything else
function infinitySign(p) {
    if (p === symbol_1.symbol(defs_1.INF)) {
        return 1;
    }
    return defs_1.ismultiply(p) && misc_1.length(p) === 3 && is_1.isminusone(defs_1.cadr(p)) && defs_1.caddr(p) === symbol_1.symbol(defs_1.INF)
        ? -1
        : 0;
}
exports.infinitySign = infinitySign;
// f(inf) or f(-inf) for a function of one argument, undefined when it has no
// value (sin) or none is known here
function valueAtInfinity(f, sign) {
    const inf = symbol_1.symbol(defs_1.INF);
    const name = defs_1.issymbol(f) ? f.printname : '';
    const s = bignum_1.integer(sign);
    switch (name) {
        case defs_1.ARCTAN:
        case 'Si':
            return multiply_1.multiply(bignum_1.rational(sign, 2), defs_1.Constants.Pi());
        case defs_1.TANH:
        case defs_1.ERF:
        case defs_1.SGN:
            return s;
        case 'fresnels':
        case 'fresnelc':
            return bignum_1.rational(sign, 2);
        case defs_1.ERFC:
            return bignum_1.integer(1 - sign);
        case defs_1.SINH:
        case defs_1.ARCSINH:
        case defs_1.FLOOR:
        case defs_1.CEILING:
        case defs_1.ROUND:
            return sign > 0 ? inf : multiply_1.negate(inf);
        case defs_1.COSH:
        case defs_1.ABS:
            return inf;
        case 'Ei':
            return sign > 0 ? inf : defs_1.Constants.zero;
    }
    if (sign < 0) {
        return undefined;
    }
    switch (name) {
        case defs_1.LOG:
        case defs_1.ARCCOSH:
        case defs_1.FACTORIAL:
        case 'Gamma':
        case 'digamma':
        case 'lambertw':
        case 'harmonic':
            return inf;
        case 'Ci':
            return defs_1.Constants.zero;
        case 'zeta':
            return defs_1.Constants.one;
    }
    return undefined;
}
exports.valueAtInfinity = valueAtInfinity;
// The result p of a function call: f(inf) and -f(inf), as the odd functions
// return it for -inf, by their value.
function settleInfinity(p) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    if (defs_1.ismultiply(p)) {
        const call = defs_1.caddr(p);
        const r = is_1.isminusone(defs_1.cadr(p)) && misc_1.length(p) === 3 ? settleInfinity(call) : call;
        return r === call ? p : multiply_1.negate(r);
    }
    const arg = defs_1.cadr(p);
    if (misc_1.length(p) === 2 && defs_1.isdouble(arg) && Math.abs(arg.d) === Infinity) {
        const value = valueAtInfinity(defs_1.car(p), Math.sign(arg.d));
        return value ? float_1.zzfloat(value) : p;
    }
    const sign = misc_1.length(p) === 2 ? infinitySign(arg) : 0;
    return (sign !== 0 && valueAtInfinity(defs_1.car(p), sign)) || p;
}
exports.settleInfinity = settleInfinity;
