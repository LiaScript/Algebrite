"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.yyfloat = exports.zzfloat = exports.evalExactly = exports.Eval_float = void 0;
const count_1 = require("../runtime/count");
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const assume_1 = require("./assume");
const bigfloat_1 = require("./bigfloat");
const bignum_1 = require("./bignum");
const decimals_1 = require("./decimals");
const eval_1 = require("./eval");
const is_1 = require("./is");
const list_1 = require("./list");
const quadrature_1 = require("./quadrature");
const tensor_1 = require("./tensor");
// float(x) in double precision, float(x, n) to n significant digits
function Eval_float(p1) {
    if (defs_1.caddr(p1) !== symbol_1.symbol(defs_1.NIL)) {
        const n = bignum_1.nativeInt(eval_1.Eval(defs_1.caddr(p1)));
        if (isNaN(n) || n < 1 || n > bigfloat_1.MAX_DIGITS) {
            run_1.stop(`float: 2nd argument must be a number of digits from 1 to ${bigfloat_1.MAX_DIGITS}`);
        }
        return bigfloat_1.bigFloat(defs_1.noFloats(eval_1.Eval, defs_1.cadr(p1)), n);
    }
    // exactly first, like N[] elsewhere: gcd, roots, the integral table and
    // primality tests give wrong answers or none on float input
    const exact = defs_1.noFloats(eval_1.Eval, defs_1.cadr(p1));
    const toDouble = (p) => defs_1.evalFloats(() => eval_1.Eval(yyfloat(p)));
    // before the plain way, which may stop: 1/sin(1/10^400) is 1/0 there
    const tooLarge = beyondDouble(exact);
    const result = toDouble(tooLarge ? constantsToDouble(exact) : exact);
    return !tooLarge && beyondDouble(result) ? toDouble(constantsToDouble(exact)) : result;
}
exports.Eval_float = Eval_float;
// a number in p that is +-inf, NaN or wrongly 0 as a double: 10^400, 1/10^400
function beyondDouble(p) {
    if (defs_1.isdouble(p)) {
        return !Number.isFinite(p.d);
    }
    if (defs_1.isrational(p)) {
        const d = bignum_1.convert_rational_to_double(p);
        return !Number.isFinite(d) || (d === 0 && !p.a.isZero());
    }
    return defs_1.istensor(p) ? p.elem.some(beyondDouble) : defs_1.iscons(p) && [...p].some(beyondDouble);
}
// The constants of p as doubles, each one computed as a whole by bigFloat:
// log(10^400) is 921.03, with 10^400 rounded first it is inf. What bigFloat
// cannot do stays exact.
function constantsToDouble(p) {
    if (defs_1.istensor(p)) {
        const t = tensor_1.copy_tensor(p);
        t.elem = t.elem.map(constantsToDouble);
        return t;
    }
    if (!defs_1.iscons(p) || [defs_1.DEFINT, defs_1.SUM, defs_1.PRODUCT].some((f) => defs_1.car(p) === symbol_1.symbol(f))) {
        return p;
    }
    if (!assume_1.hasSymbol(p)) {
        try {
            return bignum_1.double(bigfloat_1.bigFloat(p, 17).d);
        }
        catch (e) {
            // complex or without a method there: its parts
        }
    }
    return list_1.makeList(defs_1.car(p), ...p.tail().map(constantsToDouble));
}
function checkFloatHasWorkedOutCompletely(nodeToCheck) {
    const numberOfPowers = count_1.countOccurrencesOfSymbol(symbol_1.symbol(defs_1.POWER), nodeToCheck);
    const numberOfPIs = count_1.countOccurrencesOfSymbol(symbol_1.symbol(defs_1.PI), nodeToCheck);
    const numberOfEs = count_1.countOccurrencesOfSymbol(symbol_1.symbol(defs_1.E), nodeToCheck);
    const numberOfMults = count_1.countOccurrencesOfSymbol(symbol_1.symbol(defs_1.MULTIPLY), nodeToCheck);
    const numberOfSums = count_1.countOccurrencesOfSymbol(symbol_1.symbol(defs_1.ADD), nodeToCheck);
    if (defs_1.DEBUG) {
        console.log(`     ... numberOfPowers: ${numberOfPowers}`);
        console.log(`     ... numberOfPIs: ${numberOfPIs}`);
        console.log(`     ... numberOfEs: ${numberOfEs}`);
        console.log(`     ... numberOfMults: ${numberOfMults}`);
        console.log(`     ... numberOfSums: ${numberOfSums}`);
    }
    if (numberOfPowers > 1 ||
        numberOfPIs > 0 ||
        numberOfEs > 0 ||
        numberOfMults > 1 ||
        numberOfSums > 1) {
        return run_1.stop('float: some unevalued parts in ' + nodeToCheck);
    }
}
// Runs an exact algorithm (roots, integral tables, ...) with float evaluation
// off and converts its result afterwards when it was asked for inside
// float(): those algorithms cannot match or factor float coefficients. Decimal
// numbers in the call are taken as fractions, see decimals.ts.
function evalExactly(f, p1) {
    const decimal = decimals_1.hasDouble(p1);
    const asFloats = defs_1.defs.evaluatingAsFloats || decimal;
    const result = defs_1.noFloats(f, asFloats ? decimals_1.decimalsToFractions(p1) : p1);
    // an unevaluated call comes back as it is, also inside the result
    // (a*defint(...)): converting it would evaluate it again, without end
    const unevaluated = (p) => defs_1.iscons(p) && (defs_1.car(p) === defs_1.car(p1) || p.tail().some(unevaluated));
    if (!asFloats) {
        return result;
    }
    if (unevaluated(result)) {
        return decimal ? decimals_1.fractionsToDecimals(result) : result;
    }
    return zzfloat(result);
}
exports.evalExactly = evalExactly;
function zzfloat(p1) {
    defs_1.evalFloats(() => {
        p1 = eval_1.Eval(p1);
        p1 = yyfloat(p1);
        p1 = eval_1.Eval(p1); // normalize
    });
    return p1;
}
exports.zzfloat = zzfloat;
// zzfloat doesn't necessarily result in a double
// , for example if there are variables. But
// in many of the tests there should be indeed
// a float, this line comes handy to highlight
// when that doesn't happen for those tests.
function yyfloat(p1) {
    return defs_1.evalFloats(yyfloat_, p1);
}
exports.yyfloat = yyfloat;
function yyfloat_(p1) {
    var _a;
    if (defs_1.iscons(p1)) {
        if (defs_1.car(p1) === symbol_1.symbol(defs_1.DEFINT)) {
            // without a value the exact call: floats in it help nobody
            const value = quadrature_1.numericDefint(p1);
            return value === undefined ? p1 : bignum_1.double(value);
        }
        const isProduct = defs_1.car(p1) === symbol_1.symbol(defs_1.PRODUCT);
        if ((isProduct || defs_1.car(p1) === symbol_1.symbol(defs_1.SUM)) && find_1.Find(p1, symbol_1.symbol(defs_1.INF))) {
            const value = quadrature_1.numericSeries(p1, isProduct);
            return value === undefined ? p1 : bignum_1.double(value);
        }
        // exp(x) keeps its e, Eval takes the value of exp(2.0)
        if (defs_1.ispower(p1) && defs_1.cadr(p1) === symbol_1.symbol(defs_1.E)) {
            return list_1.makeList(symbol_1.symbol(defs_1.POWER), symbol_1.symbol(defs_1.E), yyfloat_(defs_1.caddr(p1)));
        }
        return (_a = bigTrig(p1)) !== null && _a !== void 0 ? _a : list_1.makeList(...p1.map(yyfloat_));
    }
    if (defs_1.istensor(p1)) {
        p1 = tensor_1.copy_tensor(p1);
        p1.tensor.elem = p1.tensor.elem.map(yyfloat_);
        return p1;
    }
    if (defs_1.isrational(p1)) {
        return bignum_1.bignum_float(p1);
    }
    if (p1 === symbol_1.symbol(defs_1.PI)) {
        return defs_1.Constants.piAsDouble;
    }
    if (p1 === symbol_1.symbol(defs_1.E)) {
        return bignum_1.double(Math.E);
    }
    if (p1 === symbol_1.symbol(defs_1.INF)) {
        return bignum_1.double(Infinity);
    }
    return p1;
}
// sin, cos, tan, besselj of an exact argument beyond 2^50: the double of the argument
// has lost the digits that count (float(sin(3^34)) was -0.24 for 0.69), so
// the argument is reduced by bigFloat with enough digits of pi.
function bigTrig(p1) {
    const x = [defs_1.BESSELJ, defs_1.BESSELY].some((f) => defs_1.car(p1) === symbol_1.symbol(f))
        ? defs_1.caddr(p1)
        : [defs_1.SIN, defs_1.COS, defs_1.TAN].some((f) => defs_1.car(p1) === symbol_1.symbol(f))
            ? defs_1.cadr(p1)
            : undefined;
    if (!x || is_1.isfloating(x)) {
        return undefined;
    }
    const arg = eval_1.Eval(yyfloat_(x));
    if (!defs_1.isdouble(arg) || !(Math.abs(arg.d) > Math.pow(2, 50))) {
        return undefined;
    }
    try {
        return bignum_1.double(bigfloat_1.bigFloat(p1, 17).d);
    }
    catch (e) {
        return p1; // out of reach: the exact call, not the sine of a rounded argument
    }
}
