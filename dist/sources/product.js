"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Eval_product = void 0;
const defs_1 = require("../runtime/defs");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const float_1 = require("./float");
const multiply_1 = require("./multiply");
const misc_1 = require("./misc");
const product_closed_1 = require("./product_closed");
// 'product' function
function Eval_product(p1) {
    return float_1.evalExactly(evalProduct, p1);
}
exports.Eval_product = Eval_product;
function evalProduct(p1) {
    misc_1.checkArgCount(p1, 4);
    // 1st arg
    const body = defs_1.cadr(p1);
    // 2nd arg (index)
    const indexVariable = defs_1.caddr(p1);
    if (!defs_1.issymbol(indexVariable)) {
        run_1.stop('product: 2nd arg?');
    }
    // 3rd arg (lower limit), 4th arg (upper limit)
    const j = eval_1.evaluate_integer(defs_1.cadddr(p1));
    const k = eval_1.evaluate_integer(defs_1.caddddr(p1));
    if (isNaN(j) || isNaN(k)) {
        return symbolicProduct(p1, body, indexVariable);
    }
    // remember contents of the index
    // variable so we can put it back after the loop
    const oldIndexVariableValue = symbol_1.get_binding(indexVariable);
    let temp = defs_1.Constants.one;
    try {
        for (let i = j; i <= k; i++) {
            symbol_1.set_binding(indexVariable, bignum_1.integer(i));
            const arg2 = eval_1.Eval(body);
            const temp2 = multiply_1.multiply(temp, arg2);
            if (defs_1.DEBUG) {
                console.log(`product - factor 1: ${arg2}`);
                console.log(`product - factor 2: ${temp}`);
                console.log(`product - result: ${temp2}`);
            }
            temp = temp2;
        }
    }
    finally {
        // put back the index variable to original content,
        // also when the body stops with an error
        symbol_1.set_binding(indexVariable, oldIndexVariableValue);
    }
    return temp;
}
// Closed form for a symbolic bound. As with sum, b >= a is taken for granted.
function symbolicProduct(p1, body, x) {
    var _a;
    const saved = symbol_1.get_binding(x);
    symbol_1.set_binding(x, x);
    try {
        const f = eval_1.Eval(body);
        const a = eval_1.Eval(defs_1.cadddr(p1));
        const b = eval_1.Eval(defs_1.caddddr(p1));
        // numeric bounds that are not integers: no integer steps from a to b
        if ([a, b].some((p) => defs_1.isNumericAtom(p) && isNaN(bignum_1.nativeInt(p)))) {
            return p1;
        }
        // generated code has no factorial, the loop is printed
        if (defs_1.defs.codeGen) {
            return p1;
        }
        return (_a = product_closed_1.closedProduct(f, x, a, b, b === symbol_1.symbol(defs_1.INF))) !== null && _a !== void 0 ? _a : p1;
    }
    finally {
        symbol_1.set_binding(x, saved);
    }
}
