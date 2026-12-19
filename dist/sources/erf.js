"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Eval_erf = void 0;
const defs_1 = require("../runtime/defs");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const erfc_1 = require("./erfc");
const eval_1 = require("./eval");
const float_1 = require("./float");
const is_1 = require("./is");
const list_1 = require("./list");
const multiply_1 = require("./multiply");
const imag_1 = require("./imag");
const real_1 = require("./real");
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
        return bignum_1.double(erfc_1.erf(p1.d));
    }
    if (is_1.isZeroAtomOrTensor(p1)) {
        return defs_1.Constants.zero;
    }
    if (is_1.isnegativeterm(p1)) {
        return multiply_1.negate(list_1.makeList(symbol_1.symbol(defs_1.ERF), multiply_1.negate(p1)));
    }
    // erf(i*y) = i*erfi(y)
    if ((defs_1.defs.evaluatingAsFloats || is_1.isfloating(p1)) && !assume_1.hasSymbol(p1)) {
        const [x, y] = [real_1.real(p1), imag_1.imag(p1)].map(float_1.zzfloat);
        if (defs_1.isdouble(x) && defs_1.isdouble(y) && y.d !== 0) {
            const [u, v] = x.d === 0 ? [0, erfi(y.d)] : complexErf(x.d, y.d);
            const w = multiply_1.multiply(bignum_1.double(v), defs_1.Constants.imaginaryunit);
            return u === 0 ? w : add_1.add(bignum_1.double(u), w);
        }
    }
    return list_1.makeList(symbol_1.symbol(defs_1.ERF), p1);
}
// erf(x+i*y), Abramowitz and Stegun 7.1.29
function complexErf(x, y) {
    const [c, s] = [Math.cos(2 * x * y), Math.sin(2 * x * y)];
    const bell = Math.exp(-x * x);
    let re = erfc_1.erf(x) + (bell * (1 - c)) / (2 * Math.PI * x);
    let im = (bell * s) / (2 * Math.PI * x);
    for (let n = 1; n < 2 * Math.abs(y) + 15; n++) {
        // exp(-n^2/4) times cosh(n*y) and sinh(n*y)
        const [up, down] = [1, -1].map((k) => Math.exp(k * n * y - (n * n) / 4) / 2);
        const [ch, sh] = [up + down, up - down];
        const k = ((2 / Math.PI) * bell) / (n * n + 4 * x * x);
        re += k * (2 * x * Math.exp((-n * n) / 4) - 2 * x * ch * c + n * sh * s);
        im += k * (2 * x * ch * s + n * sh * c);
    }
    return [re, im];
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
