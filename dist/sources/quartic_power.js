"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.quarticPower = void 0;
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
// A transform of 1/(x^4+p*x^2+c)^n, for fourier and invlaplace. The one for
// n = 1 is differentiated with respect to c, d/dc (...)^(-k) = -k*(...)^(-k-1).
// With p^2 > 4*c the quartic is (x^2+r1)*(x^2+r2), `over(r, value)` is the
// transform of 1/(x^2+r) with a placeholder r for `value`. Otherwise it is
// (x^2+m*x+q)*(x^2-m*x+q) with the zeros +-m/2 +- i*v, and `joined(q, m, v)`
// the transform of the whole. null: neither, or the signs are not known.
function quarticPower(p, c, n, over, joined) {
    // the parser can't produce these names
    const [a, b, k] = ['$a', '$b', '$c'].map((name) => symbol_1.usr_symbol(name));
    const half = (u) => multiply_1.divide(u, bignum_1.integer(2));
    const inverse = (...us) => us.reduce(multiply_1.divide, bignum_1.rational(1, 1));
    const root = (u) => simplify_1.simplify(power_1.power(u, bignum_1.rational(1, 2)));
    // placeholder, its value and its derivative with respect to c
    let parts;
    let f;
    const d2 = add_1.subtract(multiply_1.multiply(p, p), multiply_1.multiply(bignum_1.integer(4), c));
    if (assume_1.isPositive(d2) === true) {
        const d = root(d2);
        const [r1, r2] = [half(add_1.subtract(p, d)), half(add_1.add(p, d))];
        const [f1, f2] = [over(a, r1), over(b, r2)];
        if (!f1 || !f2) {
            return null;
        }
        const gap = add_1.subtract(b, a);
        f = multiply_1.divide(add_1.subtract(f1, f2), gap);
        parts = [[a, r1, inverse(gap)], [b, r2, inverse(add_1.subtract(a, b))]];
    }
    else {
        if (assume_1.isPositive(c) !== true) {
            return null;
        }
        const q = root(c);
        const [m2, v2] = [add_1.subtract, add_1.add].map((f) => f(multiply_1.multiply(bignum_1.integer(2), q), p)); // m^2, 4*v^2
        if (assume_1.isPositive(m2) !== true || assume_1.isPositive(v2) !== true) {
            return null;
        }
        f = joined(a, b, k);
        const two = bignum_1.integer(2);
        parts = [
            [a, q, inverse(two, a)],
            [b, root(m2), inverse(two, a, b)],
            [k, half(root(v2)), inverse(bignum_1.integer(8), a, k)]
        ];
    }
    for (let j = 1; j < n; j++) {
        const terms = parts.map(([u, , rate]) => multiply_1.multiply(rate, derivative_1.derivative(f, u)));
        f = multiply_1.divide(terms.reduce(add_1.add), bignum_1.integer(-j));
    }
    return eval_1.Eval(parts.reduce((acc, [u, value]) => subst_1.subst(acc, u, value), f));
}
exports.quarticPower = quarticPower;
