"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.closedProduct = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const cos_1 = require("./cos");
const cosh_1 = require("./cosh");
const denominator_1 = require("./denominator");
const eval_1 = require("./eval");
const factorial_1 = require("./factorial");
const factorpoly_1 = require("./factorpoly");
const gamma_1 = require("./gamma");
const is_1 = require("./is");
const float_1 = require("./float");
const integral_heuristic_1 = require("./integral_heuristic");
const limit_1 = require("./limit");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const power_1 = require("./power");
const rationalize_1 = require("./rationalize");
const simplify_1 = require("./simplify");
const sin_1 = require("./sin");
const sinh_1 = require("./sinh");
const subst_1 = require("./subst");
const sum_symmetric_1 = require("./sum_symmetric");
const MAX_SHIFT = 50;
const SAMPLES = 20; // factors tested for their sign
function closedProduct(f, x, a, b, infinite) {
    try {
        return infinite ? infiniteProduct(f, x, a) : finiteProduct(f, x, a, b);
    }
    catch (e) {
        run_1.check_esc_flag();
        if (e instanceof Error && e.message.endsWith('divide by zero')) {
            throw e;
        }
        return null;
    }
}
exports.closedProduct = closedProduct;
const range = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
const toNumber = (p) => {
    const v = float_1.zzfloat(p);
    return defs_1.isdouble(v) ? v.d : NaN;
};
const sumOf = (g, x, a, b) => {
    const s = eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.SUM), g, x, a, b));
    return find_1.Find(s, symbol_1.symbol(defs_1.SUM)) || find_1.Find(s, symbol_1.symbol(defs_1.INF)) ? null : s;
};
// the factors of f that have a product of their own: their product, and the
// remaining ones; null when one has none
function splitOff(f, x, a, b) {
    let done = defs_1.Constants.one;
    let rest = defs_1.Constants.one;
    for (const g of integral_heuristic_1.factorsOf(f)) {
        if (defs_1.ispower(g) && !find_1.Find(defs_1.cadr(g), x) && find_1.Find(defs_1.caddr(g), x)) {
            const s = sumOf(defs_1.caddr(g), x, a, b);
            if (!s) {
                return null;
            }
            done = multiply_1.multiply(done, power_1.power(defs_1.cadr(g), s));
            continue;
        }
        const h = halvedAngles(g, x, a, b);
        if (h) {
            done = multiply_1.multiply(done, h);
        }
        else {
            rest = multiply_1.multiply(rest, g);
        }
    }
    return { done, rest };
}
// cos(u(x)) with u(x+1) = u(x)/2 or 2*u(x)
function halvedAngles(g, x, a, b) {
    if (!integral_heuristic_1.isFn(g, defs_1.COS) || !find_1.Find(g, x)) {
        return null;
    }
    const u = (v) => eval_1.Eval(subst_1.subst(defs_1.cadr(g), x, v));
    const r = simplify_1.simplify(multiply_1.divide(u(add_1.add(x, defs_1.Constants.one)), u(x)));
    const twice = (p) => multiply_1.multiply(bignum_1.integer(2), p);
    if (b === symbol_1.symbol(defs_1.INF)) {
        return isHalf(r) ? multiply_1.divide(sin_1.sine(twice(u(a))), twice(u(a))) : null;
    }
    const scale = power_1.power(bignum_1.integer(2), add_1.add(add_1.subtract(b, a), defs_1.Constants.one));
    return isHalf(r)
        ? multiply_1.divide(sin_1.sine(twice(u(a))), multiply_1.multiply(scale, sin_1.sine(u(b))))
        : is_1.equaln(r, 2)
            ? multiply_1.divide(sin_1.sine(twice(u(b))), multiply_1.multiply(scale, sin_1.sine(u(a))))
            : null;
}
const isHalf = (r) => is_1.equaln(multiply_1.multiply(bignum_1.integer(2), r), 1);
// f = front * product of (x+m)^e * product of (x^2+b*x+c)^e
function factorize(f, x) {
    const result = { front: defs_1.Constants.one, linear: [], quadratic: [] };
    const take = (p, e) => {
        if (!find_1.Find(p, x)) {
            result.front = multiply_1.multiply(result.front, power_1.power(p, e));
            return true;
        }
        if (defs_1.ismultiply(p)) {
            return p.tail().every((q) => take(q, e));
        }
        if (defs_1.ispower(p) && !find_1.Find(defs_1.caddr(p), x)) {
            return take(defs_1.cadr(p), multiply_1.multiply(e, defs_1.caddr(p)));
        }
        const k = is_1.ispolyexpandedform(p, x) ? coeff_1.coeff(p, x) : [];
        if (k.length === 2 || k.length === 3) {
            const lead = k[k.length - 1];
            result.front = multiply_1.multiply(result.front, power_1.power(lead, e));
            const [c, b] = k.map((v) => multiply_1.divide(v, lead));
            if (k.length === 2) {
                result.linear.push({ m: c, e });
            }
            else {
                result.quadratic.push({ b, c, e });
            }
            return true;
        }
        if (k.length > 3) {
            const q = factorpoly_1.factorpoly(p, x);
            return (defs_1.ismultiply(q) || defs_1.ispower(q)) && take(q, e);
        }
        return false;
    };
    const polynomial = (p, e) => {
        const q = misc_1.yyexpand(p);
        return take(find_1.Find(q, x) ? factorpoly_1.factorpoly(q, x) : q, e);
    };
    const takeFraction = (p, e) => polynomial(numerator_1.numerator(p), e) && polynomial(denominator_1.denominator(p), multiply_1.negate(e));
    const ok = integral_heuristic_1.factorsOf(f).every((g) => {
        const [base, e] = defs_1.ispower(g) && !find_1.Find(defs_1.caddr(g), x) ? [defs_1.cadr(g), defs_1.caddr(g)] : [g, defs_1.Constants.one];
        return find_1.Find(base, x) ? takeFraction(rationalize_1.rationalize(base), e) : take(base, e);
    });
    return ok ? result : null;
}
// the linear factors in groups whose m differ by integers
function groups(linear) {
    const result = [];
    for (const { m, e } of linear) {
        const g = result.find((h) => !isNaN(bignum_1.nativeInt(simplify_1.simplify(add_1.subtract(m, h[0].m)))));
        if (g) {
            g.push({ m, e, shift: bignum_1.nativeInt(simplify_1.simplify(add_1.subtract(m, g[0].m))) });
        }
        else {
            result.push([{ m, e, shift: 0 }]);
        }
    }
    return result;
}
function finiteProduct(f, x, a, b) {
    const split = splitOff(f, x, a, b);
    const F = split && factorize(split.rest, x);
    if (!F || F.quadratic.length > 0) {
        return null;
    }
    const one = defs_1.Constants.one;
    let result = multiply_1.multiply(split.done, power_1.power(F.front, add_1.add(add_1.subtract(b, a), one)));
    for (const { m, e } of F.linear) {
        if (meetsZero(m, a)) {
            return assume_1.isNegative(e) === true ? run_1.stop('divide by zero') : defs_1.Constants.zero;
        }
    }
    for (const group of groups(F.linear)) {
        const first = Math.min(...group.map((p) => p.shift));
        const m0 = add_1.add(group[0].m, bignum_1.integer(first));
        let total = defs_1.Constants.zero;
        for (const { e, shift } of group) {
            total = add_1.add(total, e);
            if (shift - first > MAX_SHIFT) {
                return null;
            }
            for (let j = 1; j <= shift - first; j++) {
                const at = (v) => add_1.add(add_1.add(v, m0), bignum_1.integer(j));
                result = defs_1.noexpand(() => multiply_1.multiply(result, power_1.power(multiply_1.divide(at(b), at(add_1.subtract(a, one))), e)));
            }
        }
        if (!is_1.isZeroAtomOrTensor(total)) {
            result = defs_1.noexpand(multiply_1.multiply, result, power_1.power(multiply_1.divide(below(add_1.add(b, m0)), below(add_1.add(add_1.subtract(a, one), m0))), total));
        }
    }
    return result;
}
// x+m is 0 for some integer x >= a
function meetsZero(m, a) {
    const first = bignum_1.nativeInt(add_1.add(a, m));
    return !isNaN(first) && first <= 0;
}
// p!, with (2*N)!/(4^N*N!) for p = N-1/2 without the factor Gamma(1/2), and
// Gamma(p+1) for other fractions such as n+1/3
function below(p) {
    const N = add_1.add(p, bignum_1.rational(1, 2));
    // the 1/2 of n+1/2
    const constant = defs_1.isadd(p) ? p.tail().find((q) => defs_1.isNumericAtom(q)) : p;
    if (constant && defs_1.isrational(constant) && !is_1.isinteger(constant) && is_1.isinteger(multiply_1.multiply(bignum_1.integer(2), constant))) {
        return multiply_1.divide(factorial_1.factorial(multiply_1.multiply(bignum_1.integer(2), N)), multiply_1.multiply(power_1.power(bignum_1.integer(2), multiply_1.multiply(bignum_1.integer(2), N)), factorial_1.factorial(N)));
    }
    return constant && defs_1.isrational(constant) && !is_1.isinteger(constant)
        ? gamma_1.gamma(add_1.add(p, defs_1.Constants.one))
        : factorial_1.factorial(p);
}
function infiniteProduct(f, x, a) {
    var _a;
    const inf = symbol_1.symbol(defs_1.INF);
    const from = bignum_1.nativeInt(a);
    if (isNaN(from)) {
        return null;
    }
    const vanishes = (p) => assume_1.isPositive(add_1.subtract(defs_1.Constants.one, multiply_1.multiply(p, p))) === true ? defs_1.Constants.zero : null;
    if (!find_1.Find(f, x)) {
        return (_a = vanishes(f)) !== null && _a !== void 0 ? _a : power_1.power(f, inf);
    }
    const first = range(from, from + SAMPLES).map((k) => eval_1.Eval(subst_1.subst(f, x, bignum_1.integer(k))));
    if (first.some(is_1.isZeroAtomOrTensor)) {
        return defs_1.Constants.zero;
    }
    // the product goes to infinity when its factors are positive
    const unbounded = () => (first.every((v) => assume_1.isPositive(v) === true) ? inf : null);
    const L = limit_1.limit(f, x, inf);
    if (!is_1.equaln(L, 1)) {
        const above = L === inf || assume_1.isPositive(add_1.subtract(L, defs_1.Constants.one)) === true;
        return above ? unbounded() : vanishes(L);
    }
    const split = splitOff(f, x, a, inf);
    const F = split && factorize(split.rest, x);
    if (!F) {
        return null;
    }
    if (![...F.linear, ...F.quadratic].every((p) => is_1.isinteger(p.e))) {
        return null;
    }
    const units = [];
    for (const { m, e } of F.linear) {
        const n = bignum_1.nativeInt(e);
        units.push(...range(0, Math.abs(n)).map(() => ({ m, e: bignum_1.integer(Math.sign(n)) })));
    }
    if (units.some((p) => meetsZero(p.m, a))) {
        return units.some((p) => meetsZero(p.m, a) && is_1.equaln(p.e, -1))
            ? run_1.stop('divide by zero')
            : defs_1.Constants.zero;
    }
    // log(f) = s/x + O(1/x^2): the product goes to 0 or infinity for s != 0
    const s = simplify_1.simplify([...units.map((p) => multiply_1.multiply(p.m, p.e)), ...F.quadratic.map((p) => multiply_1.multiply(p.b, p.e))].reduce(add_1.add, defs_1.Constants.zero));
    if (!is_1.isZeroAtomOrTensor(s)) {
        return assume_1.isPositive(s) === true ? unbounded() : assume_1.isNegative(s) === true ? defs_1.Constants.zero : null;
    }
    // two factors x+m, x+n with m+n an integer are a quadratic like the others
    const isHalves = (m) => !isNaN(bignum_1.nativeInt(multiply_1.multiply(bignum_1.integer(2), m)));
    const quadratic = [...F.quadratic];
    const linear = [];
    for (const p of units) {
        const i = isHalves(p.m)
            ? -1
            : linear.findIndex((q) => misc_1.equal(p.e, q.e) && !isHalves(q.m) && !isNaN(bignum_1.nativeInt(simplify_1.simplify(add_1.add(p.m, q.m)))));
        if (i < 0) {
            linear.push(p);
        }
        else {
            const [q] = linear.splice(i, 1);
            quadratic.push({ b: simplify_1.simplify(add_1.add(p.m, q.m)), c: multiply_1.multiply(p.m, q.m), e: p.e });
        }
    }
    // from x = start on every j = x+b/2 and x+m is positive
    const least = [...quadratic.map((q) => multiply_1.divide(q.b, bignum_1.integer(2))), ...linear.map((p) => p.m)]
        .filter(defs_1.isrational)
        .map((m) => 1 - Math.ceil(toNumber(m)));
    const start = Math.max(from, ...least);
    if (start - from > MAX_SHIFT) {
        return null;
    }
    let result = multiply_1.multiply(split.done, F.front);
    for (let k = from; k < start; k++) {
        const g = multiply_1.divide(eval_1.Eval(subst_1.subst(split.rest, x, bignum_1.integer(k))), F.front);
        result = multiply_1.multiply(result, g);
    }
    for (const { b, c, e } of quadratic) {
        if (isNaN(bignum_1.nativeInt(b))) {
            return null;
        }
        const half = multiply_1.divide(b, bignum_1.integer(2));
        const t = simplify_1.simplify(add_1.subtract(multiply_1.multiply(half, half), c));
        let g = squares(t, !is_1.isinteger(half));
        for (let j = add_1.add(bignum_1.integer(start - 1), half); assume_1.isPositive(j) === true; j = add_1.subtract(j, defs_1.Constants.one)) {
            g = multiply_1.divide(g, add_1.subtract(defs_1.Constants.one, multiply_1.divide(t, multiply_1.multiply(j, j))));
        }
        result = multiply_1.multiply(result, power_1.power(g, e));
        linear.push({ m: half, e: multiply_1.multiply(bignum_1.integer(2), e) });
    }
    return linear.reduce((acc, { m, e }) => multiply_1.multiply(acc, power_1.power(gamma_1.gamma(add_1.add(bignum_1.integer(start), m)), multiply_1.negate(e))), result);
}
// product of 1-t/j^2 over j = 1, 2, ... or j = 1/2, 3/2, ...
function squares(t, half) {
    if (is_1.isZeroAtomOrTensor(t)) {
        return defs_1.Constants.one;
    }
    const { y, negative } = sum_symmetric_1.squareRoot(t);
    const z = multiply_1.multiply(symbol_1.symbol(defs_1.PI), y);
    return half
        ? negative ? cosh_1.ycosh(z) : cos_1.cosine(z)
        : multiply_1.divide(negative ? sinh_1.ysinh(z) : sin_1.sine(z), z);
}
