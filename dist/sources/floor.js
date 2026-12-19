"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.constantFloor = exports.yfloor = exports.Eval_floor = void 0;
const assume_1 = require("./assume");
const defs_1 = require("../runtime/defs");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const bigfloat_1 = require("./bigfloat");
const bignum_1 = require("./bignum");
const decimals_1 = require("./decimals");
const eval_1 = require("./eval");
const float_1 = require("./float");
const is_1 = require("./is");
const list_1 = require("./list");
const mmul_1 = require("./mmul");
const quantity_1 = require("./quantity");
const simplify_1 = require("./simplify");
function Eval_floor(p1) {
    const arg = eval_1.Eval(defs_1.cadr(p1));
    return quantity_1.mapQuantity(arg, yfloor) || yfloor(arg);
}
exports.Eval_floor = Eval_floor;
function yfloor(p1) {
    return yyfloor(p1);
}
exports.yfloor = yfloor;
function yyfloor(p1) {
    if (!defs_1.isNumericAtom(p1)) {
        // an integer by the assumptions, e.g. n or n^2+1 for integer n
        return assume_1.isInteger(p1) ? p1 : constantFloor(p1) || list_1.makeList(symbol_1.symbol(defs_1.FLOOR), p1);
    }
    if (defs_1.isdouble(p1)) {
        return bignum_1.double(Math.floor(p1.d));
    }
    if (is_1.isinteger(p1)) {
        return p1;
    }
    let p3 = new defs_1.Num(mmul_1.mdiv(p1.q.a, p1.q.b));
    if (is_1.isnegativenumber(p1)) {
        p3 = add_1.add(p3, defs_1.Constants.negOne);
    }
    return p3;
}
// floor of a constant such as 1000/pi from certified digits, never from a
// double; undefined when it is undecided or p has symbols
function constantFloor(p) {
    if (assume_1.hasSymbol(p) || defs_1.istensor(p) || defs_1.isstr(p)) {
        return undefined;
    }
    const exact = decimals_1.decimalsToFractions(p);
    const ns = bigfloat_1.certifiedFloor(exact) || [];
    const n = ns.length < 2 || is_1.isZeroAtomOrTensor(simplify_1.simplify(add_1.subtract(exact, ns[1]))) ? ns[ns.length - 1] : undefined;
    return n && decimals_1.hasDouble(p) ? float_1.zzfloat(n) : n;
}
exports.constantFloor = constantFloor;
