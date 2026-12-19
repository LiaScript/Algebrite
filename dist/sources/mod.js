"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.modAsFloor = exports.Eval_mod = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const decimals_1 = require("./decimals");
const eval_1 = require("./eval");
const float_1 = require("./float");
const floor_1 = require("./floor");
const is_1 = require("./is");
const list_1 = require("./list");
const mmul_1 = require("./mmul");
const multiply_1 = require("./multiply");
const simplify_1 = require("./simplify");
// mod(a,b) = a-b*floor(a/b) for real numbers: the result takes the sign of
// the divisor, as in Maxima, Mathematica and SymPy: mod(-7,3) = 2
function Eval_mod(p1) {
    const arg1 = eval_1.Eval(defs_1.cadr(p1));
    let arg2 = eval_1.Eval(defs_1.caddr(p1));
    return mod(arg1, arg2);
}
exports.Eval_mod = Eval_mod;
function mod(p1, p2) {
    if (is_1.isZeroAtomOrTensor(p2)) {
        run_1.stop('mod function: divide by zero');
    }
    if (find_1.Find(p1, symbol_1.symbol(defs_1.INF)) || find_1.Find(p2, symbol_1.symbol(defs_1.INF))) {
        return list_1.makeList(symbol_1.symbol(defs_1.MOD), p1, p2);
    }
    // mod(k*m, m) = 0 for integers k and m, with k known from the assumptions
    if (!defs_1.isNumericAtom(p1) && !assume_1.hasSymbol(p2) && assume_1.isInteger(multiply_1.divide(p1, p2))) {
        return defs_1.Constants.zero;
    }
    // 2.0 counts as the integer 2
    const [a, b] = [p1, p2].map((p) => (defs_1.isdouble(p) && !isNaN(bignum_1.nativeInt(p)) ? bignum_1.integer(bignum_1.nativeInt(p)) : p));
    if (is_1.isinteger(a) && is_1.isinteger(b)) {
        // mmod truncates (sign of the dividend)
        const r = mmul_1.mmod(a.q.a, b.q.a);
        const flip = !r.isZero() && r.isNegative() !== b.q.a.isNegative();
        return new defs_1.Num(flip ? r.add(b.q.a) : r);
    }
    // decimals as fractions: mod(0.3,0.1) is 0
    const isDecimal = decimals_1.hasDouble(a) || decimals_1.hasDouble(b);
    const [f, g] = [a, b].map(decimals_1.decimalsToFractions);
    const ratio = multiply_1.divide(f, g);
    const turns = defs_1.isNumericAtom(ratio) ? floor_1.yfloor(ratio) : floor_1.constantFloor(ratio);
    if (turns === undefined || decimals_1.hasDouble(ratio)) {
        return list_1.makeList(symbol_1.symbol(defs_1.MOD), p1, p2); // a symbol, not real, inf
    }
    const rest = add_1.subtract(f, multiply_1.multiply(g, turns));
    const value = is_1.isZeroAtomOrTensor(simplify_1.simplify(rest)) ? defs_1.Constants.zero : rest;
    return isDecimal ? float_1.zzfloat(value) : value;
}
// every mod of X in p as f-g*floor(f/g), for what has rules for floor
function modAsFloor(p, X) {
    const walk = (q) => {
        if (!defs_1.iscons(q) || !find_1.Find(q, X)) {
            return q;
        }
        const [f, ...args] = [defs_1.car(q), ...q.tail().map(walk)];
        return f === symbol_1.symbol(defs_1.MOD)
            ? add_1.subtract(args[0], multiply_1.multiply(args[1], floor_1.yfloor(multiply_1.divide(args[0], args[1]))))
            : list_1.makeList(f, ...args);
    };
    return find_1.Find(p, symbol_1.symbol(defs_1.MOD)) ? eval_1.Eval(walk(p)) : p;
}
exports.modAsFloor = modAsFloor;
