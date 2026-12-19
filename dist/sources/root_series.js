"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rootsAsSeries = exports.hasRootRest = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const eval_1 = require("./eval");
const is_1 = require("./is");
const list_1 = require("./list");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
const taylor_1 = require("./taylor");
// sqrt(1-cos(x^2)) at 0: every derivative of the root is 0/0 there, for
// L'Hopital and for the Taylor coefficients. With t = x-a and
// g = t^m*(p0+p1*t+...), p0 not 0, the root g^r is
//   abs(t)^(m*r) * (b0+b1*t+...),   b = the series of (+-(p0+p1*t+...))^r.
// The series stops after `count` terms, the next one has the unknown
// coefficient REST: what does not contain it is exact.
const REST = 'rest of the root';
const MAX_ORDER = 12;
const hasRootRest = (p) => !!find_1.Find(p, symbol_1.usr_symbol(REST));
exports.hasRootRest = hasRootRest;
// F for X > A (side 1) or X < A (side -1), with its roots of X that are 0 at A
// written as above and abs(g), g = 0 at A, as g or -g. F itself without any.
// Roots with a broken m*r only with `broken`.
function rootsAsSeries(F, X, A, count, side, broken = false) {
    if (!hasRoot(F, X)) {
        return F;
    }
    const t = add_1.subtract(X, A);
    const walk = (p) => {
        if (!defs_1.iscons(p) || !hasRoot(p, X)) {
            return p;
        }
        const q = list_1.makeList(defs_1.car(p), ...p.tail().map(walk));
        return (isRoot(q, X) && series(eval_1.Eval(defs_1.cadr(q)), isAbs(q) ? undefined : defs_1.caddr(q))) || q;
    };
    // r: the exponent of the root, undefined for abs(g)
    const series = (g, r) => {
        try {
            if (!is_1.isZeroAtomOrTensor(eval_1.Eval(subst_1.subst(g, X, A)))) {
                return undefined;
            }
            const next = taylor_1.coefficients(g, X, A);
            const coefficient = () => {
                const c = next();
                return defs_1.isNumericAtom(c) ? c : simplify_1.simplify(c);
            };
            let p = [coefficient()];
            let m = 0;
            for (; is_1.isZeroAtomOrTensor(p[0]); m++) {
                if (m === MAX_ORDER) {
                    return undefined;
                }
                p = [coefficient()];
            }
            const isFlipped = side < 0 && m % 2 === 1;
            if (r === undefined) {
                const sign = assume_1.isPositive(p[0]) ? 1 : assume_1.isNegative(p[0]) ? -1 : 0;
                return sign ? multiply_1.multiply(bignum_1.integer(isFlipped ? -sign : sign), g) : undefined;
            }
            const order = multiply_1.multiply(bignum_1.integer(m), r);
            // a single power of t stays as it is
            if (!find_1.Find(simplify_1.simplify(multiply_1.divide(g, power_1.power(t, bignum_1.integer(m)))), X)) {
                return undefined;
            }
            if (!broken && !is_1.isinteger(order)) {
                return undefined;
            }
            for (let j = 1; j <= count; j++) {
                p.push(coefficient());
            }
            if (isFlipped) {
                p = p.map(multiply_1.negate);
            }
            // n*p0*b_n = sum_k (r*k-(n-k))*p_k*b_(n-k)
            const b = [power_1.power(p[0], r)];
            for (let n = 1; n <= count; n++) {
                run_1.check_esc_flag();
                let sum = defs_1.Constants.zero;
                for (let k = 1; k <= n; k++) {
                    const c = add_1.subtract(multiply_1.multiply(r, bignum_1.integer(k)), bignum_1.integer(n - k));
                    sum = add_1.add(sum, multiply_1.multiply(multiply_1.multiply(c, p[k]), b[n - k]));
                }
                b.push(multiply_1.divide(sum, multiply_1.multiply(bignum_1.integer(n), p[0])));
            }
            b.push(symbol_1.usr_symbol(REST));
            return multiply_1.multiply(power_1.power(side < 0 ? multiply_1.negate(t) : t, order), b.reduce((sum, c, j) => add_1.add(sum, multiply_1.multiply(c, power_1.power(t, bignum_1.integer(j)))), defs_1.Constants.zero));
        }
        catch (e) {
            run_1.check_esc_flag();
            return undefined; // g has no series there
        }
    };
    return eval_1.Eval(walk(F));
}
exports.rootsAsSeries = rootsAsSeries;
const isAbs = (p) => defs_1.car(p) === symbol_1.symbol(defs_1.ABS);
function isRoot(p, X) {
    return find_1.Find(p, X) && (isAbs(p) || (defs_1.ispower(p) && defs_1.isrational(defs_1.caddr(p)) && !is_1.isinteger(defs_1.caddr(p))));
}
function hasRoot(p, X) {
    return isRoot(p, X) || (defs_1.iscons(p) && p.tail().some((q) => hasRoot(q, X)));
}
