"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.simplify_trig_constants = exports.simplify_inverse_trig = exports.simplify_bases = exports.simplify_radicals = exports.simplify_quotients = exports.simplify_hyperbolic = exports.simplify_logs = void 0;
const count_1 = require("../runtime/count");
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const abs_1 = require("./abs");
const add_1 = require("./add");
const assume_1 = require("./assume");
const bignum_1 = require("./bignum");
const denominator_1 = require("./denominator");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const factorpoly_1 = require("./factorpoly");
const gcd_1 = require("./gcd");
const is_1 = require("./is");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const pollard_1 = require("./pollard");
const power_1 = require("./power");
const rationalize_1 = require("./rationalize");
const sgn_1 = require("./sgn");
const sin_1 = require("./sin");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
const tensor_1 = require("./tensor");
// Rewrites simplify() tries and keeps only when the result is shorter.
// Replaces every subexpression f maps to something, bottom-up untouched.
// Without any p itself comes back.
function mapTree(p, f) {
    const r = f(p);
    if (r !== undefined) {
        return r;
    }
    if (!defs_1.iscons(p)) {
        return p;
    }
    const before = [...p];
    const after = before.map((el) => mapTree(el, f));
    return after.some((el, i) => el !== before[i]) ? list_1.makeList(...after) : p;
}
// The same evaluated. Without a replacement nothing is evaluated: that would
// expand 2*(1+i).
function rewrite(p, f) {
    const r = mapTree(p, f);
    return r === p ? p : eval_1.Eval(r);
}
function shorter(candidate, p) {
    return count_1.count(candidate) < count_1.count(p) ? candidate : p;
}
// log(8) = 3*log(2): logs of rationals are split over the prime factors, so
// that log(8)/log(2) = 3 and log(12)-log(3) = 2*log(2)
function simplify_logs(p1) {
    if (!find_1.Find(p1, symbol_1.symbol(defs_1.LOG))) {
        return p1;
    }
    const split = mapTree(p1, (q) => defs_1.car(q) === symbol_1.symbol(defs_1.LOG) && defs_1.isrational(defs_1.cadr(q)) && is_1.ispositivenumber(defs_1.cadr(q))
        ? logOfRational(defs_1.cadr(q))
        : undefined);
    return shorter(eval_1.Eval(split), p1);
}
exports.simplify_logs = simplify_logs;
function logOfRational(q) {
    const part = (n) => {
        if (is_1.isone(n)) {
            return defs_1.Constants.zero;
        }
        const f = pollard_1.factor_number(n);
        const factors = defs_1.ismultiply(f) ? f.tail() : [f];
        return factors.reduce((acc, t) => add_1.add(acc, defs_1.ispower(t)
            ? list_1.makeList(symbol_1.symbol('multiply'), defs_1.caddr(t), list_1.makeList(symbol_1.symbol(defs_1.LOG), defs_1.cadr(t)))
            : list_1.makeList(symbol_1.symbol(defs_1.LOG), t)), defs_1.Constants.zero);
    };
    return add_1.subtract(part(numerator_1.numerator(q)), part(denominator_1.denominator(q)));
}
// cosh^2 = 1+sinh^2 or sinh^2 = cosh^2-1, whichever gets shorter
function simplify_hyperbolic(p1) {
    if (!find_1.Find(p1, symbol_1.symbol(defs_1.SINH)) && !find_1.Find(p1, symbol_1.symbol(defs_1.COSH))) {
        return p1;
    }
    const evenPower = (fn, to) => (q) => defs_1.ispower(q) &&
        defs_1.car(defs_1.cadr(q)) === symbol_1.symbol(fn) &&
        is_1.isinteger(defs_1.caddr(q)) &&
        !is_1.isnegativenumber(defs_1.caddr(q)) &&
        defs_1.caddr(q).a.isEven()
        ? power_1.power(to(defs_1.cadr(defs_1.cadr(q))), multiply_1.divide(defs_1.caddr(q), bignum_1.integer(2)))
        : undefined;
    const sq = (fn, u) => power_1.power(list_1.makeList(symbol_1.symbol(fn), u), bignum_1.integer(2));
    const viaSinh = eval_1.Eval(mapTree(p1, evenPower(defs_1.COSH, (u) => add_1.add(defs_1.Constants.one, sq(defs_1.SINH, u)))));
    const viaCosh = eval_1.Eval(mapTree(p1, evenPower(defs_1.SINH, (u) => add_1.subtract(sq(defs_1.COSH, u), defs_1.Constants.one))));
    return shorter(viaCosh, shorter(viaSinh, p1));
}
exports.simplify_hyperbolic = simplify_hyperbolic;
// tan = sin/cos in both directions: tan is expanded when the trig rewrites
// then shorten the whole (1/(1+tan^2) = cos^2), and sin^n/cos^n is collected
// into tan^n. The same for sinh, cosh and tanh.
function simplify_quotients(p1) {
    if (find_1.Find(p1, symbol_1.symbol(defs_1.TAN))) {
        const expanded = mapTree(p1, (q) => defs_1.car(q) === symbol_1.symbol(defs_1.TAN)
            ? multiply_1.divide(list_1.makeList(symbol_1.symbol(defs_1.SIN), defs_1.cadr(q)), list_1.makeList(symbol_1.symbol(defs_1.COS), defs_1.cadr(q)))
            : undefined);
        p1 = shorter(simplify_1.simplify_trig(rationalize_1.rationalize(eval_1.Eval(expanded))), p1);
    }
    p1 = collectQuotient(p1, defs_1.SIN, defs_1.COS, defs_1.TAN);
    return collectQuotient(p1, defs_1.SINH, defs_1.COSH, defs_1.TANH);
}
exports.simplify_quotients = simplify_quotients;
function collectQuotient(p1, s, c, t) {
    if (!find_1.Find(p1, symbol_1.symbol(s)) || !find_1.Find(p1, symbol_1.symbol(c))) {
        return p1;
    }
    const collected = mapTree(p1, (q) => {
        if (!defs_1.ismultiply(q)) {
            return undefined;
        }
        const factors = q.tail();
        // [base, exponent] of a factor fn(u)^n with integer n
        const split = (f, fn) => {
            const base = defs_1.ispower(f) ? defs_1.cadr(f) : f;
            const e = defs_1.ispower(f) ? defs_1.caddr(f) : defs_1.Constants.one;
            return defs_1.car(base) === symbol_1.symbol(fn) && is_1.isinteger(e)
                ? [base, e.a.toJSNumber()]
                : undefined;
        };
        for (const fs of factors) {
            const num = split(fs, s);
            if (!num || num[1] <= 0) {
                continue;
            }
            for (const fc of factors) {
                const den = split(fc, c);
                if (!den || den[1] >= 0 || !misc_1.equal(defs_1.cadr(den[0]), defs_1.cadr(num[0]))) {
                    continue;
                }
                const k = Math.min(num[1], -den[1]);
                const rest = factors.filter((f) => f !== fs && f !== fc);
                return [
                    ...rest,
                    power_1.power(list_1.makeList(symbol_1.symbol(t), defs_1.cadr(num[0])), bignum_1.integer(k)),
                    power_1.power(num[0], bignum_1.integer(num[1] - k)),
                    power_1.power(den[0], bignum_1.integer(den[1] + k))
                ].reduce(multiply_1.multiply, defs_1.Constants.one);
            }
        }
        return undefined;
    });
    return shorter(eval_1.Eval(collected), p1);
}
// (x^2+2*x+1)^(1/2) = abs(x+1): an even power of a real factor leaves a
// root as a power of its absolute value, c*f^m*g for real f and even m is
// (c*g)^e*abs(f)^(m*e).
function simplify_radicals(p1) {
    const isRadical = (q) => defs_1.ispower(q) && defs_1.isadd(defs_1.cadr(q)) && defs_1.isrational(defs_1.caddr(q)) && !is_1.isinteger(defs_1.caddr(q));
    return shorter(rewrite(p1, (q) => (isRadical(q) ? outOfRoot(defs_1.cadr(q), defs_1.caddr(q)) : undefined)), p1);
}
exports.simplify_radicals = simplify_radicals;
function outOfRoot(base, e) {
    // sin(x), exp(x), ... as symbols
    const leaves = [];
    const names = [];
    const plain = (p) => {
        if (defs_1.isadd(p) || defs_1.ismultiply(p)) {
            return list_1.makeList(defs_1.car(p), ...p.tail().map(plain));
        }
        if (defs_1.ispower(p) && is_1.isinteger(defs_1.caddr(p)) && is_1.ispositivenumber(defs_1.caddr(p))) {
            return list_1.makeList(defs_1.car(p), plain(defs_1.cadr(p)), defs_1.caddr(p));
        }
        if (!defs_1.iscons(p)) {
            return p;
        }
        let i = leaves.findIndex((l) => misc_1.equal(l, p));
        if (i < 0) {
            i = leaves.push(p) - 1;
            names.push(symbol_1.usr_symbol('simplify_u' + i));
        }
        return names[i];
    };
    const P = eval_1.Eval(plain(base));
    const vars = [];
    symbol_1.collectUserSymbols(P, vars);
    const X = vars.find((v) => is_1.ispolyexpandedform(P, v) && find_1.Find(gcd_1.gcd(P, derivative_1.derivative(P, v)), v));
    if (X === undefined) {
        return undefined; // square-free
    }
    const F = factorpoly_1.factorpoly(P, X);
    let inside = defs_1.Constants.one;
    let outside = defs_1.Constants.one;
    for (const f of defs_1.ismultiply(F) ? F.tail() : [F]) {
        const [g, m] = defs_1.ispower(f) && is_1.isinteger(defs_1.caddr(f)) ? [defs_1.cadr(f), defs_1.caddr(f)] : [f, undefined];
        const original = leaves.reduce((acc, l, i) => subst_1.subst(acc, names[i], l), g);
        const even = m && m.a.isEven() ? m : m && add_1.add(m, defs_1.Constants.negOne);
        const out = even && multiply_1.multiply(even, e);
        if (out && !is_1.isZeroAtomOrTensor(out) && is_1.isinteger(out) && assume_1.isReal(eval_1.Eval(original))) {
            outside = multiply_1.multiply_noexpand(outside, power_1.power(abs_1.absval(eval_1.Eval(original)), out));
            inside = multiply_1.multiply(inside, m === even ? defs_1.Constants.one : original);
        }
        else {
            inside = multiply_1.multiply(inside, m ? power_1.power(original, m) : original);
        }
    }
    return outside === defs_1.Constants.one ? undefined : multiply_1.multiply_noexpand(outside, power_1.power(inside, e));
}
// 4^x/2^x = 2^x: powers of positive rationals over the prime factors of their
// bases, and the other way round 2^x*3^x = 6^x
function simplify_bases(p1) {
    const isPower = (q) => defs_1.ispower(q) && defs_1.isrational(defs_1.cadr(q)) && is_1.ispositivenumber(defs_1.cadr(q)) && !defs_1.isNumericAtom(defs_1.caddr(q));
    const split = rewrite(p1, (q) => {
        if (!isPower(q)) {
            return undefined;
        }
        const e = defs_1.caddr(q);
        const primes = (n) => {
            const f = is_1.isone(n) ? n : pollard_1.factor_number(n);
            return defs_1.ismultiply(f) ? f.tail() : [f];
        };
        const part = (n, sign) => primes(n).map((f) => defs_1.ispower(f)
            ? power_1.power(defs_1.cadr(f), multiply_1.multiply(multiply_1.multiply(sign, defs_1.caddr(f)), e))
            : power_1.power(f, multiply_1.multiply(sign, e)));
        return multiply_1.multiply_all([
            ...part(numerator_1.numerator(defs_1.cadr(q)), defs_1.Constants.one),
            ...part(denominator_1.denominator(defs_1.cadr(q)), defs_1.Constants.negOne)
        ]);
    });
    p1 = shorter(split, p1);
    const collected = rewrite(p1, (q) => {
        const powers = defs_1.ismultiply(q) ? q.tail().filter(isPower) : [];
        for (const a of powers) {
            const same = powers.filter((b) => misc_1.equal(defs_1.caddr(a), defs_1.caddr(b)));
            if (same.length > 1) {
                const others = q.tail().filter((f) => !same.includes(f));
                return multiply_1.multiply_all([...others, power_1.power(multiply_1.multiply_all(same.map(defs_1.cadr)), defs_1.caddr(a))]);
            }
        }
        return undefined;
    });
    return shorter(collected, p1);
}
exports.simplify_bases = simplify_bases;
// sin(2*arctan(x)) = 2*x/(x^2+1), and c*arcsin(u)+c*arccos(u) = c*pi/2,
// c*arctan(u)+c*arctan(1/u) = c*pi/2*sgn(u)
function simplify_inverse_trig(p1) {
    const arcs = [defs_1.ARCSIN, defs_1.ARCCOS, defs_1.ARCTAN];
    if (!arcs.some((f) => find_1.Find(p1, symbol_1.symbol(f)))) {
        return p1;
    }
    const isArc = (p, names = arcs) => names.some((f) => defs_1.car(p) === symbol_1.symbol(f));
    p1 = rewrite(p1, (q) => {
        const angle = defs_1.cadr(q);
        return [defs_1.SIN, defs_1.COS, defs_1.TAN].some((f) => defs_1.car(q) === symbol_1.symbol(f)) &&
            defs_1.ismultiply(angle) &&
            angle.tail().length === 2 &&
            isArc(defs_1.caddr(angle)) &&
            (is_1.equaln(defs_1.cadr(angle), 2) || is_1.equaln(defs_1.cadr(angle), -2))
            ? ofDoubleArc(defs_1.car(q), defs_1.caddr(angle), defs_1.cadr(angle))
            : undefined;
    });
    const halfPi = () => multiply_1.multiply(bignum_1.rational(1, 2), symbol_1.symbol(defs_1.PI));
    const paired = rewrite(p1, (q) => {
        if (!defs_1.isadd(q)) {
            return undefined;
        }
        const terms = q.tail().map((t) => {
            const fs = defs_1.ismultiply(t) ? t.tail() : [t];
            const arc = fs.find((f) => isArc(f));
            return { t, arc, c: multiply_1.multiply_all(fs.filter((f) => f !== arc)) };
        });
        for (const a of terms) {
            for (const b of terms) {
                if (a === b || !a.arc || !b.arc || !misc_1.equal(a.c, b.c)) {
                    continue;
                }
                const [u, v] = [defs_1.cadr(a.arc), defs_1.cadr(b.arc)];
                const complementary = isArc(a.arc, [defs_1.ARCSIN]) && isArc(b.arc, [defs_1.ARCCOS]) && misc_1.equal(u, v);
                const reciprocal = isArc(a.arc, [defs_1.ARCTAN]) && isArc(b.arc, [defs_1.ARCTAN]) && is_1.isone(simplify_1.simplify(multiply_1.multiply(u, v)));
                if (complementary || (reciprocal && assume_1.isReal(u))) {
                    const value = multiply_1.multiply(a.c, complementary ? halfPi() : multiply_1.multiply(halfPi(), sgn_1.sgn(u)));
                    return add_1.add_all([value, ...terms.filter((s) => s !== a && s !== b).map((s) => s.t)]);
                }
            }
        }
        return undefined;
    });
    return shorter(paired, p1);
}
exports.simplify_inverse_trig = simplify_inverse_trig;
// f(k*arc) for k = 2 or -2 and arc = arcsin(u), arccos(u) or arctan(u)
function ofDoubleArc(f, arc, k) {
    const u = defs_1.cadr(arc);
    const u2 = power_1.power(u, bignum_1.integer(2));
    const two = bignum_1.integer(2);
    if (defs_1.car(arc) === symbol_1.symbol(defs_1.ARCTAN)) {
        // sin = 2*u/(1+u^2), cos = (1-u^2)/(1+u^2), tan = 2*u/(1-u^2)
        const d = add_1.add(defs_1.Constants.one, u2);
        return f === symbol_1.symbol(defs_1.COS)
            ? add_1.subtract(multiply_1.divide(two, d), defs_1.Constants.one)
            : multiply_1.divide(multiply_1.multiply(k, u), f === symbol_1.symbol(defs_1.SIN) ? d : add_1.subtract(defs_1.Constants.one, u2));
    }
    // sin = 2*u*(1-u^2)^(1/2), cos = +-(1-2*u^2)
    const s = multiply_1.multiply(multiply_1.multiply(k, u), sin_1.rootOneMinusSquare(u));
    const c = add_1.subtract(defs_1.Constants.one, multiply_1.multiply(two, u2));
    const cos = defs_1.car(arc) === symbol_1.symbol(defs_1.ARCCOS) ? multiply_1.negate(c) : c;
    return f === symbol_1.symbol(defs_1.SIN) ? s : f === symbol_1.symbol(defs_1.COS) ? cos : multiply_1.divide(s, cos);
}
// sin, cos, tan of multiples of pi/10 and pi/8 as radicals. Only for what the
// user simplifies, and only when nothing else is there or it gets shorter:
// the nested radicals make roots of unity unreadable.
function simplify_trig_constants(p1) {
    if (defs_1.istensor(p1)) {
        const T = tensor_1.copy_tensor(p1);
        T.elem = T.elem.map(simplify_trig_constants);
        return T;
    }
    const constant = (q) => [defs_1.SIN, defs_1.COS, defs_1.TAN].some((f) => defs_1.car(q) === symbol_1.symbol(f)) ? trigConstant(defs_1.car(q), defs_1.cadr(q)) : undefined;
    const r = rewrite(p1, constant);
    if (r === p1) {
        return p1;
    }
    const factors = defs_1.ismultiply(p1) ? p1.tail() : [p1];
    const alone = factors.length <= 2 && factors.every((f) => defs_1.isrational(f) || constant(f));
    return alone ? r : shorter(simplify_1.simplify(r), p1);
}
exports.simplify_trig_constants = simplify_trig_constants;
function trigConstant(f, angle) {
    const q = multiply_1.divide(multiply_1.multiply(bignum_1.integer(360), angle), symbol_1.symbol(defs_1.PI));
    if (!is_1.isinteger(q)) {
        return undefined;
    }
    const halfDegrees = ((q.a.toJSNumber() % 720) + 720) % 720;
    // the sine of n half degrees, by symmetry from the first quadrant
    const root = (p) => power_1.power(p, bignum_1.rational(1, 2));
    const [r2, r5] = [root(bignum_1.integer(2)), root(bignum_1.integer(5))];
    const sin = (n) => {
        n = ((n % 720) + 720) % 720;
        if (n > 360) {
            const s = sin(n - 360);
            return s && multiply_1.negate(s);
        }
        const nested = (a, b, d) => multiply_1.multiply(bignum_1.rational(1, d), root(add_1.add(bignum_1.integer(a), b)));
        switch (n > 180 ? 360 - n : n) {
            case 36:
                return multiply_1.multiply(bignum_1.rational(1, 4), add_1.add(r5, defs_1.Constants.negOne));
            case 108:
                return multiply_1.multiply(bignum_1.rational(1, 4), add_1.add(r5, defs_1.Constants.one));
            case 72:
                return nested(10, multiply_1.multiply(bignum_1.integer(-2), r5), 4);
            case 144:
                return nested(10, multiply_1.multiply(bignum_1.integer(2), r5), 4);
            case 45:
                return nested(2, multiply_1.negate(r2), 2);
            case 135:
                return nested(2, r2, 2);
        }
        return undefined;
    };
    if (f === symbol_1.symbol(defs_1.SIN)) {
        return sin(halfDegrees);
    }
    if (f === symbol_1.symbol(defs_1.COS)) {
        return sin(180 - halfDegrees);
    }
    const t = halfDegrees % 360;
    const tan = {
        36: () => multiply_1.multiply(bignum_1.rational(1, 5), root(add_1.subtract(bignum_1.integer(25), multiply_1.multiply(bignum_1.integer(10), r5)))),
        45: () => add_1.subtract(r2, defs_1.Constants.one),
        72: () => root(add_1.subtract(bignum_1.integer(5), multiply_1.multiply(bignum_1.integer(2), r5))),
        108: () => multiply_1.multiply(bignum_1.rational(1, 5), root(add_1.add(bignum_1.integer(25), multiply_1.multiply(bignum_1.integer(10), r5)))),
        135: () => add_1.add(r2, defs_1.Constants.one),
        144: () => root(add_1.add(bignum_1.integer(5), multiply_1.multiply(bignum_1.integer(2), r5)))
    };
    return tan[t] ? tan[t]() : tan[360 - t] && multiply_1.negate(tan[360 - t]());
}
