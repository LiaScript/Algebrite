"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.waveIntegral = exports.stepIntegral = void 0;
const defs_1 = require("../runtime/defs");
const run_1 = require("../runtime/run");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const fourier_1 = require("./fourier");
const integral_1 = require("./integral");
const invlaplace_periodic_1 = require("./invlaplace_periodic");
const is_1 = require("./is");
const laplace_1 = require("./laplace");
const list_1 = require("./list");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
// The continuous antiderivative of an F with floor(u), ceiling(u) or round(u),
// u = a*X+b: with N for floor(u) the integral G(N,X) is the right one between
// two jumps. At the jump X_n, where u = n, it rises by G(n,X_n)-G(n-1,X_n);
// the sum of these for n = 1 ... N is taken away. Its closed form is right for
// N < 0, too. undefined when there is none, or with u of different slopes
// (floor(x)*floor(x/2)); a sum of such terms is integrated term by term.
function stepIntegral(F, X, depth) {
    level++;
    try {
        return continuous(F, X, depth);
    }
    finally {
        level--;
    }
}
exports.stepIntegral = stepIntegral;
let level = 0; // abs(sin(x)) beside floor(x): each has an N of its own
function continuous(F, X, depth) {
    const ss = fourier_1.steps(F, X);
    const shifted = (p) => (defs_1.car(p) === symbol_1.symbol(defs_1.ROUND) ? add_1.add(defs_1.cadr(p), bignum_1.rational(1, 2)) : defs_1.cadr(p));
    const u = shifted(ss[0]);
    const lin = laplace_1.linear(u, X);
    if (!lin || is_1.isZeroAtomOrTensor(lin[0])) {
        return undefined;
    }
    const [n, N] = [symbol_1.usr_symbol(`$k${level}`), symbol_1.usr_symbol(`$K${level}`)];
    let f = F;
    for (const p of ss) {
        // floor(u+k) = N+k and floor(k-u) = k-N-1 beside the jumps
        const up = defs_1.car(p) === symbol_1.symbol(defs_1.CEILING) ? defs_1.Constants.one : defs_1.Constants.zero;
        const [same, opposite] = [add_1.subtract(shifted(p), u), add_1.add(shifted(p), u)];
        if (!is_1.isinteger(same) && !is_1.isinteger(opposite)) {
            return undefined;
        }
        const value = is_1.isinteger(same) ? add_1.add(N, same) : add_1.subtract(add_1.subtract(opposite, N), defs_1.Constants.one);
        f = subst_1.subst(f, p, add_1.add(value, up));
    }
    const closed = assume_1.withSign(n, 'integer', () => assume_1.withSign(N, 'integer', () => {
        try {
            const G = integral_1.integral(eval_1.Eval(f), X, depth + 1);
            if (find_1.Find(G, symbol_1.symbol(defs_1.TAN))) {
                return undefined; // arctan(tan(x/2)/3) has jumps of its own
            }
            const at = multiply_1.divide(add_1.subtract(n, lin[1]), lin[0]);
            const beside = (k) => eval_1.Eval(subst_1.subst(subst_1.subst(G, N, k), X, at));
            const jump = add_1.subtract(beside(n), beside(add_1.subtract(n, defs_1.Constants.one)));
            return add_1.subtract(G, eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.SUM), jump, n, defs_1.Constants.one, N)));
        }
        catch (e) {
            run_1.check_esc_flag();
            return undefined; // no antiderivative, or a pole as for 1/floor(x)
        }
    }));
    if (!closed || [defs_1.INTEGRAL, defs_1.SUM].some((name) => find_1.Find(closed, symbol_1.symbol(name)))) {
        return undefined;
    }
    const floor = eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.FLOOR), u));
    const I = eval_1.Eval(invlaplace_periodic_1.signsOut(eval_1.Eval(subst_1.subst(closed, N, floor))));
    const short = simplify_1.simplify(I); // 2^floor(x)*(1+x-floor(x))
    return `${short}`.length < `${I}`.length ? short : I;
}
// sgn(sin(q)) = (-1)^floor(q/pi) beside its jumps, sgn(cos(q)) the same with
// floor(q/pi+1/2), and abs(v) = sgn(v)*v
function waveIntegral(F, X, depth) {
    let f = F;
    for (const v of fourier_1.argumentsOf([defs_1.ABS, defs_1.SGN], F, X)) {
        if (defs_1.car(v) !== symbol_1.symbol(defs_1.SIN) && defs_1.car(v) !== symbol_1.symbol(defs_1.COS)) {
            continue;
        }
        const turns = multiply_1.divide(defs_1.cadr(v), symbol_1.symbol(defs_1.PI));
        const floor = list_1.makeList(symbol_1.symbol(defs_1.FLOOR), defs_1.car(v) === symbol_1.symbol(defs_1.SIN) ? turns : add_1.add(turns, bignum_1.rational(1, 2)));
        const sign = power_1.power(defs_1.Constants.negOne, floor);
        f = subst_1.subst(subst_1.subst(f, list_1.makeList(symbol_1.symbol(defs_1.SGN), v), sign), list_1.makeList(symbol_1.symbol(defs_1.ABS), v), multiply_1.multiply(sign, v));
    }
    return f === F ? undefined : stepIntegral(eval_1.Eval(f), X, depth);
}
exports.waveIntegral = waveIntegral;
