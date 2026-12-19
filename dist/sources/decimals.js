"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasRounded = exports.withBoundDecimals = exports.fractionsToDecimals = exports.decimalsToFractions = exports.hasDouble = exports.withDecimals = exports.withFractions = void 0;
const big_integer_1 = __importDefault(require("big-integer"));
const defs_1 = require("../runtime/defs");
const symbol_1 = require("../runtime/symbol");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const float_1 = require("./float");
const is_1 = require("./is");
const list_1 = require("./list");
const scan_1 = require("./scan");
const tensor_1 = require("./tensor");
// Polynomial algorithms need exact numbers: gcd, factor and roots stop on
// float coefficients, recurse without end or miss that 0.1*x+0.2*x is 0.3*x.
// So decimal numbers are taken as fractions and the result is decimal again.
// f(args) that way, also inside float(), where 1 turns into 1.0 on the way
function withFractions(f, ...args) {
    if (args.every(defs_1.isNumericAtom) || !(defs_1.defs.evaluatingAsFloats || args.some(hasDouble))) {
        return f(...args);
    }
    return float_1.zzfloat(defs_1.noFloats(f, ...args.map(decimalsToFractions)));
}
exports.withFractions = withFractions;
// solve, roots, factor, ... with decimal numbers in their first argument: 0.5
// is taken as 1/2, the exact algorithm runs and its result is converted back.
// The numbers may also come out of variables and functions, so each side is
// evaluated here; not the equation itself, x+y=3 would define a function.
function withDecimals(f) {
    return (p1) => {
        let found = false;
        const exact = (p) => {
            found = found || hasDouble(p);
            return decimalsToFractions(p);
        };
        const relations = [defs_1.SETQ, defs_1.TESTEQ, defs_1.TESTLT, defs_1.TESTLE, defs_1.TESTGT, defs_1.TESTGE];
        const sides = (p) => {
            if (defs_1.istensor(p)) {
                return p.ndim === 1 ? scan_1.build_tensor(p.elem.map(sides)) : p;
            }
            if (defs_1.iscons(p) && relations.some((op) => defs_1.car(p) === symbol_1.symbol(op))) {
                return list_1.makeList(defs_1.car(p), ...p.tail().map((q) => exact(eval_1.Eval(q))));
            }
            // a name may stand for an equation or a list of them
            const value = eval_1.Eval(p);
            return defs_1.issymbol(p) && value !== p ? sides(value) : exact(value);
        };
        const equation = sides(exact(defs_1.cadr(p1)));
        if (!found) {
            return f(p1);
        }
        return float_1.zzfloat(f(list_1.makeList(defs_1.car(p1), equation, ...p1.tail().slice(1))));
    };
}
exports.withDecimals = withDecimals;
// isfloating() does not look into lists
function hasDouble(p) {
    return (defs_1.isdouble(p) ||
        (defs_1.istensor(p) && p.elem.some(hasDouble)) ||
        (defs_1.iscons(p) && [...p].some(hasDouble)));
}
exports.hasDouble = hasDouble;
// p with fractions in place of its decimal numbers, 0.5*x is 1/2*x
function decimalsToFractions(p) {
    if (defs_1.isdouble(p)) {
        return Number.isFinite(p.d) ? decimalToRational(p.d) : p;
    }
    if (defs_1.istensor(p)) {
        const T = tensor_1.copy_tensor(p);
        T.elem = T.elem.map(decimalsToFractions);
        return T;
    }
    return defs_1.iscons(p) ? list_1.makeList(...[...p].map(decimalsToFractions)) : p;
}
exports.decimalsToFractions = decimalsToFractions;
// the way back without Eval, for a call that stays unevaluated
function fractionsToDecimals(p) {
    if (defs_1.isrational(p) && !is_1.isinteger(p)) {
        return bignum_1.bignum_float(p);
    }
    if (defs_1.istensor(p)) {
        const T = tensor_1.copy_tensor(p);
        T.elem = T.elem.map(fractionsToDecimals);
        return T;
    }
    return defs_1.iscons(p) ? list_1.makeList(...[...p].map(fractionsToDecimals)) : p;
}
exports.fractionsToDecimals = fractionsToDecimals;
// The variables of p that are bound to a decimal number, replaced by it
function withBoundDecimals(p) {
    if (defs_1.issymbol(p)) {
        const value = symbol_1.get_binding(p);
        return defs_1.isdouble(value) ? value : p;
    }
    return defs_1.iscons(p) ? list_1.makeList(defs_1.car(p), ...p.tail().map(withBoundDecimals)) : p;
}
exports.withBoundDecimals = withBoundDecimals;
// a number with all the digits of a double, float(1/3): rounded, not typed
const hasRounded = (p) => defs_1.isdouble(p) ? cleaned(p.d).toExponential().split('e')[0].replace(/\D/g, '').length > 15 : defs_1.iscons(p) && p.tail().some(exports.hasRounded);
exports.hasRounded = hasRounded;
// without the rounding error of 0.1+0.2 = 0.30000000000000004
function cleaned(d) {
    const short = Number(d.toPrecision(14));
    return Math.abs(short - d) <= 5e-16 * Math.abs(d) ? short : d;
}
// The decimal number that d is printed as
function decimalToRational(d) {
    const clean = cleaned(d);
    const [mantissa, exponent] = clean.toExponential().split('e');
    const [whole, digits = ''] = mantissa.split('.');
    const shift = Number(exponent) - digits.length;
    const a = big_integer_1.default(whole + digits).multiply(big_integer_1.default(10).pow(Math.max(shift, 0)));
    const b = big_integer_1.default(10).pow(Math.max(-shift, 0));
    const g = big_integer_1.default.gcd(a, b);
    return bignum_1.rational(a.divide(g), b.divide(g));
}
