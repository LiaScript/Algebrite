"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.factor_small_number = exports.factor = exports.Eval_factor = void 0;
const defs_1 = require("../runtime/defs");
const run_1 = require("../runtime/run");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const bignum_1 = require("./bignum");
const decimals_1 = require("./decimals");
const eval_1 = require("./eval");
const float_1 = require("./float");
const factorpoly_1 = require("./factorpoly");
const guess_1 = require("./guess");
const is_1 = require("./is");
const factor_multivariate_1 = require("./factor_multivariate");
const multiply_1 = require("./multiply");
const pollard_1 = require("./pollard");
// factor a polynomial or integer
function Eval_factor(p1) {
    const top = eval_1.Eval(defs_1.cadr(p1));
    if (defs_1.isNumericAtom(top) || !(defs_1.defs.evaluatingAsFloats || decimals_1.hasDouble(top))) {
        return factorIn(p1, top);
    }
    // decimal numbers: the product of the factors must not be expanded again
    return defs_1.noexpand(float_1.zzfloat, defs_1.noFloats(factorIn, p1, decimals_1.decimalsToFractions(top)));
}
exports.Eval_factor = Eval_factor;
function factorIn(p1, top) {
    const p2 = eval_1.Eval(defs_1.caddr(p1));
    let variable = p2 === symbol_1.symbol(defs_1.NIL) ? guess_1.guess(top) : p2;
    if (p2 === symbol_1.symbol(defs_1.NIL) && !find_1.Find(top, variable)) {
        // none of x, y, z, t, s: factor(a^2-b^2) takes a
        const symbols = [];
        symbol_1.collectUserSymbols(top, symbols);
        variable = symbols[0] || variable;
    }
    let temp = factor(top, variable);
    // factor(p) is complete: what the main variable leaves over, 4*y^2-1 in
    // x*(4*y^2-1), is factored too
    if (p2 === symbol_1.symbol(defs_1.NIL) && !is_1.isinteger(top)) {
        temp = completeFactors(temp, variable);
    }
    // more factoring?
    p1 = defs_1.cdddr(p1);
    if (defs_1.iscons(p1)) {
        temp = [...p1].reduce((acc, p) => factor_again(acc, eval_1.Eval(p)), temp);
    }
    return temp;
}
// The factors of a product once more: one without the main variable X is
// factored in its own first symbol, one with X loses what Kronecker's
// substitution still finds in it (the z in 2*w*z+3*x*z^2). Factoring every
// factor again in every symbol would only turn signs, -(a+b)*(-a+b).
function completeFactors(p, X) {
    const factors = defs_1.ismultiply(p) ? p.tail() : [p];
    const out = [];
    for (const f of factors) {
        const [base, n] = defs_1.ispower(f) && is_1.isposint(defs_1.caddr(f)) ? [defs_1.cadr(f), bignum_1.nativeInt(defs_1.caddr(f))] : [f, 1];
        const symbols = [];
        symbol_1.collectUserSymbols(base, symbols);
        let parts;
        if (defs_1.isadd(base) && symbols.length) {
            if (!find_1.Find(base, X)) {
                const again = completeFactors(factor(base, symbols[0]), symbols[0]);
                parts = defs_1.ismultiply(again) ? again.tail() : [again];
            }
            else {
                parts = factor_multivariate_1.factorKronecker(base, X);
            }
        }
        for (let k = 0; k < n; k++) {
            out.push(...(parts || [base]));
        }
    }
    return out.length === 1 ? out[0] : out.reduce(multiply_1.multiply_noexpand);
}
function factor_again(p1, p2) {
    if (defs_1.ismultiply(p1)) {
        const arr = [];
        p1.tail().forEach((el) => factor_term(arr, el, p2));
        return multiply_1.multiply_all_noexpand(arr);
    }
    const arr = [];
    factor_term(arr, p1, p2);
    return arr[0];
}
function factor_term(arr, arg1, arg2) {
    const p1 = factorpoly_1.factorpoly(arg1, arg2);
    if (defs_1.ismultiply(p1)) {
        arr.push(...p1.tail());
        return;
    }
    arr.push(p1);
}
function factor(p1, p2) {
    if (is_1.isinteger(p1)) {
        return pollard_1.factor_number(p1); // see pollard.ts
    }
    return factorpoly_1.factorpoly(p1, p2);
}
exports.factor = factor;
// for factoring small integers (2^32 or less)
function factor_small_number(n) {
    if (isNaN(n)) {
        run_1.stop('number too big to factor');
    }
    const arr = [];
    if (n < 0) {
        n = -n;
    }
    for (let i = 0; i < defs_1.MAXPRIMETAB; i++) {
        const d = defs_1.primetab[i];
        if (d > n / d) {
            break;
        }
        let expo = 0;
        while (n % d === 0) {
            n /= d;
            expo++;
        }
        if (expo) {
            arr.push(bignum_1.integer(d));
            arr.push(bignum_1.integer(expo));
        }
    }
    if (n > 1) {
        arr.push(bignum_1.integer(n));
        arr.push(defs_1.Constants.one);
    }
    return arr;
}
exports.factor_small_number = factor_small_number;
