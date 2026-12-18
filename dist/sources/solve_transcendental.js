"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.tidySolutions = exports.solveEquation = exports.solveWithFamily = void 0;
const big_integer_1 = __importDefault(require("big-integer"));
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const abs_1 = require("./abs");
const assume_1 = require("./assume");
const add_1 = require("./add");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const denominator_1 = require("./denominator");
const imag_1 = require("./imag");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const float_1 = require("./float");
const gcd_1 = require("./gcd");
const is_1 = require("./is");
const list_1 = require("./list");
const misc_1 = require("./misc");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const power_1 = require("./power");
const quotient_1 = require("./quotient");
const rationalize_1 = require("./rationalize");
const roots_1 = require("./roots");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
const MAX_DEPTH = 6;
// the integer symbol of solve(eq, x, n): sin and cos solutions get
// + 2*pi*n, tan solutions + pi*n. Module state, set by solveWithFamily only.
// n is an integer while the equation is solved, so that holds() can see
// sin(pi+2*n*pi) = 0 and drop a family at which a denominator vanishes.
let family;
function solveWithFamily(E, x, n) {
    if (n === undefined) {
        return solveEquation(E, x);
    }
    family = n;
    try {
        return assume_1.withSign(n, 'integer', () => solveEquation(E, x));
    }
    finally {
        family = undefined;
    }
}
exports.solveWithFamily = solveWithFamily;
function periodic(angle, period) {
    return family === undefined ? angle : add_1.add(angle, multiply_1.multiply(period, family));
}
// All solutions of E = 0 in x that hold in E itself, unsorted, no duplicates
// removed. Throws when the equation has a shape it cannot handle.
function solveEquation(E, x, depth = 0) {
    if (!find_1.Find(E, x)) {
        if (is_1.isZeroAtomOrTensor(simplify_1.simplify(E))) {
            run_1.stop('solve: infinitely many solutions');
        }
        return [];
    }
    if (is_1.ispolyexpandedform(E, x)) {
        return exactRoots(E, x);
    }
    if (depth > MAX_DEPTH) {
        cannot(x);
    }
    const R = rationalize_1.rationalize(E);
    const candidates = is_1.isone(denominator_1.denominator(R))
        ? solveInKernel(E, x, depth)
        : solveEquation(numerator_1.numerator(R), x, depth + 1);
    return candidates.filter((c) => holds(E, x, c));
}
exports.solveEquation = solveEquation;
function cannot(x) {
    return run_1.stop('solve: cannot solve the equation for ' + x);
}
// The maximal subexpressions of p containing x that are not sums, products
// or integer powers, i.e. what has to be inverted to reach x.
function kernels(p, x, acc = []) {
    if (!find_1.Find(p, x) || misc_1.equal(p, x)) {
        return acc;
    }
    if (defs_1.isadd(p) || defs_1.ismultiply(p)) {
        p.tail().forEach((el) => kernels(el, x, acc));
    }
    else if (defs_1.ispower(p) && !find_1.Find(defs_1.caddr(p), x) && is_1.isinteger(defs_1.caddr(p))) {
        kernels(defs_1.cadr(p), x, acc);
    }
    else if (!acc.some((k) => misc_1.equal(k, p))) {
        acc.push(p);
    }
    return acc;
}
function kind(k, x) {
    if (defs_1.ispower(k)) {
        if (find_1.Find(defs_1.caddr(k), x)) {
            return find_1.Find(defs_1.cadr(k), x) ? 'other' : 'exp';
        }
        return defs_1.isrational(defs_1.caddr(k)) ? 'radical' : 'other';
    }
    const fns = {
        [defs_1.LOG]: 'log',
        [defs_1.SIN]: 'sin',
        [defs_1.COS]: 'cos',
        [defs_1.TAN]: 'tan',
        [defs_1.ARCSIN]: 'arcsin',
        [defs_1.ARCCOS]: 'arccos',
        [defs_1.ARCTAN]: 'arctan',
        [defs_1.ABS]: 'abs',
        lambertw: 'lambertw'
    };
    const f = defs_1.car(k);
    const name = defs_1.issymbol(f) ? f.printname : '';
    return fns[name] && !find_1.Find(defs_1.cadr(k), f) ? fns[name] : 'other';
}
function solveInKernel(E, x, depth) {
    const ks = kernels(E, x);
    const kinds = ks.map((k) => kind(k, x));
    const lambert = lambertForm(E, ks, kinds, x);
    if (lambert !== undefined) {
        return lambert;
    }
    if (kinds.includes('other')) {
        cannot(x);
    }
    const u = symbol_1.usr_symbol('solve_u');
    if (kinds.every((k) => k === 'exp')) {
        let common;
        try {
            common = commonExponential(E, ks, x, u);
        }
        catch (e) {
            // bases that are no powers of one another: 2^x = 5*3^x
            const L = logsOfBothSides(E, x);
            if (L === undefined) {
                throw e;
            }
            return solveEquation(L, x, depth + 1);
        }
        return viaKernel(common[1], u, common[0], x, depth);
    }
    if (ks.length === 1) {
        return viaKernel(subst_1.subst(E, ks[0], u), u, ks[0], x, depth);
    }
    if (kinds.every((k) => k === 'log')) {
        return solveEquation(combineLogs(E, ks, x), x, depth + 1);
    }
    if (ks.length === 2 && kinds.includes('sin') && kinds.includes('cos')) {
        const rewritten = pythagorean(E, ks, kinds, x) || asTangent(E, ks, kinds, x);
        if (rewritten !== undefined) {
            return solveEquation(rewritten, x, depth + 1);
        }
    }
    if (kinds.every((k) => k === 'sin' || k === 'cos' || k === 'tan')) {
        return equalAngles(E, ks, kinds, x, depth) || onUnitCircle(E, ks, kinds, x, depth) || cannot(x);
    }
    // several kernels: isolate a radical or abs, the rest stays on the other
    // side and is handled by the recursive call
    const i = kinds.findIndex((k) => k === 'radical' || k === 'abs');
    if (i < 0) {
        cannot(x);
    }
    return viaKernel(subst_1.subst(E, ks[i], u), u, ks[i], x, depth);
}
// Equations that need the Lambert W function, W(z)*exp(W(z)) = z:
//   alpha*x*b^(beta*x+gamma) + c = 0   x = W(r*B/b^gamma)/B, r = -c/alpha,
//                                      B = beta*log(b)
//   alpha*x*log(x) + c = 0       x = exp(W(r))
//   a*x^x + c = 0                x = exp(W(log(-c/a)))
// undefined for any other shape.
function lambertForm(E, ks, kinds, x) {
    if (ks.length !== 1) {
        return undefined;
    }
    const k = ks[0];
    const u = symbol_1.usr_symbol('solve_u');
    const Eu = subst_1.subst(E, k, u);
    const a = derivative_1.derivative(Eu, u);
    const c = eval_1.Eval(add_1.subtract(Eu, multiply_1.multiply(a, u)));
    if (find_1.Find(a, u) || find_1.Find(c, u) || find_1.Find(c, x) || is_1.isZeroAtomOrTensor(a)) {
        return undefined;
    }
    // W0(z), and W-1(z) as well for -1/e < z < 0, where both are real
    const W = (z) => {
        const f = float_1.zzfloat(z);
        const two = defs_1.isdouble(f) && f.d < 0 && f.d > -1 / Math.E;
        return (two ? [call('lambertw', z, defs_1.Constants.negOne)] : []).concat([call('lambertw', z)]);
    };
    if (defs_1.ispower(k) && misc_1.equal(defs_1.cadr(k), x) && misc_1.equal(defs_1.caddr(k), x)) {
        return find_1.Find(a, x)
            ? undefined
            : W(call(defs_1.LOG, multiply_1.divide(multiply_1.negate(c), a))).map((w) => misc_1.exponential(w));
    }
    const alpha = multiply_1.divide(a, x);
    if (find_1.Find(alpha, x)) {
        return undefined;
    }
    const r = multiply_1.divide(multiply_1.negate(c), alpha);
    if (kinds[0] === 'log' && misc_1.equal(defs_1.cadr(k), x)) {
        return W(r).map((w) => misc_1.exponential(w));
    }
    if (kinds[0] === 'exp') {
        // b^(beta*x+gamma) = b^gamma * exp(B*x): x*exp(B*x) = r/b^gamma
        const beta = derivative_1.derivative(defs_1.caddr(k), x);
        const gamma = eval_1.Eval(add_1.subtract(defs_1.caddr(k), multiply_1.multiply(beta, x)));
        if (find_1.Find(beta, x) || find_1.Find(gamma, x) || is_1.isZeroAtomOrTensor(beta)) {
            return undefined;
        }
        // (E is the equation in here, YYE the number e)
        const B = defs_1.cadr(k) === symbol_1.symbol(defs_1.YYE) ? beta : multiply_1.multiply(beta, call(defs_1.LOG, defs_1.cadr(k)));
        const shifted = multiply_1.divide(r, power_1.power(defs_1.cadr(k), gamma));
        return W(multiply_1.multiply(shifted, B)).map((w) => multiply_1.divide(w, B));
    }
    return undefined;
}
// Solves Eu (E with the kernel written as u) for u and inverts the kernel
// for every value found.
function viaKernel(Eu, u, kernel, x, depth) {
    const P = numerator_1.numerator(rationalize_1.rationalize(Eu));
    if (!is_1.ispolyexpandedform(P, u)) {
        cannot(x);
    }
    const what = kind(kernel, x);
    const result = [];
    for (const c of exactRoots(P, u)) {
        if (find_1.Find(c, x) && what !== 'radical' && what !== 'abs') {
            cannot(x);
        }
        result.push(...invert(kernel, what, c, x, depth));
    }
    return result;
}
// Solutions of kernel(x) = c: the inverse function applied to c gives one or
// two equations for the argument, which are solved recursively.
function invert(kernel, what, c, x, depth) {
    const g = defs_1.cadr(kernel);
    let eqs;
    switch (what) {
        case 'exp':
            if (is_1.isZeroAtomOrTensor(c)) {
                return [];
            }
            eqs = [add_1.subtract(defs_1.caddr(kernel), logBase(g, c))];
            break;
        case 'log':
            eqs = [add_1.subtract(g, misc_1.exponential(c))];
            break;
        case 'sin': {
            if (notReal(c) || outsideUnitInterval(c)) {
                return [];
            }
            const a = call(defs_1.ARCSIN, c);
            eqs = distinctAngles(g, [a, add_1.subtract(defs_1.Constants.Pi(), a)]);
            break;
        }
        case 'cos': {
            if (notReal(c) || outsideUnitInterval(c)) {
                return [];
            }
            const a = call(defs_1.ARCCOS, c);
            eqs = distinctAngles(g, [a, multiply_1.negate(a)]);
            break;
        }
        case 'tan':
            if (notReal(c)) {
                return [];
            }
            eqs = [add_1.subtract(g, periodic(call(defs_1.ARCTAN, c), defs_1.Constants.Pi()))];
            break;
        case 'arcsin':
            eqs = [add_1.subtract(g, call(defs_1.SIN, c))];
            break;
        case 'arccos':
            eqs = [add_1.subtract(g, call(defs_1.COS, c))];
            break;
        case 'arctan':
            eqs = [add_1.subtract(g, call(defs_1.TAN, c))];
            break;
        case 'lambertw':
            // W(g) = c  <=>  g = c*exp(c)
            eqs = [add_1.subtract(g, multiply_1.multiply(c, misc_1.exponential(c)))];
            break;
        case 'abs':
            if (is_1.isnegativenumber(c)) {
                return [];
            }
            eqs = [add_1.add(g, c), add_1.subtract(g, c)];
            break;
        case 'radical': {
            const e = defs_1.caddr(kernel);
            if (!find_1.Find(c, x) && assume_1.isPositive(c)) {
                eqs = principalRoots(c, e).map((r) => add_1.subtract(g, r));
                break;
            }
            // g^1.234567 = a would be taken to the power 10^6
            if (big_integer_1.default.max(e.a.abs(), e.b).greater(MAX_RADICAL)) {
                cannot(x);
            }
            const p = bignum_1.integer(e.a.toJSNumber());
            const q = bignum_1.integer(e.b.toJSNumber());
            if (e.b.isEven() && is_1.isnegativenumber(c)) {
                return [];
            }
            eqs = [add_1.subtract(power_1.power(g, p), power_1.power(c, q))];
            break;
        }
        default:
            cannot(x);
    }
    return eqs.reduce((acc, eq) => acc.concat(solveEquation(misc_1.yyexpand(eq), x, depth + 1)), []);
}
const MAX_RADICAL = 100;
// Every z with z^e = c for c > 0 and a rational e, z^e as the principal value
// exp(e*log(z)): c^(1/e)*exp(2*pi*i*k/e) where the angle is below pi. The
// other p-th roots of c^q do not solve z^(p/q) = c.
function principalRoots(c, e) {
    const inverse = multiply_1.divide(defs_1.Constants.one, e);
    const size = power_1.power(c, inverse);
    const last = Math.floor(Math.abs(toNumber(e)) / 2);
    if (last > MAX_RADICAL) {
        run_1.stop('solve: too many solutions');
    }
    const out = [size];
    for (let k = 1; k <= last; k++) {
        const angle = multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2 * k), inverse), defs_1.Constants.Pi());
        const [re, im] = [call(defs_1.COS, angle), multiply_1.multiply(defs_1.Constants.imaginaryunit, call(defs_1.SIN, angle))];
        out.push(multiply_1.multiply(size, add_1.add(re, im)), multiply_1.multiply(size, add_1.subtract(re, im)));
    }
    return out;
}
function call(fn, ...args) {
    // usr_symbol finds keywords too and creates soft names like lambertw
    return eval_1.Eval(list_1.makeList(symbol_1.usr_symbol(fn), ...args));
}
// Trig equations are solved over the reals: sin(x) = 2 has no solution, and
// neither has sin(x) = i. Rationals are compared exactly; a radical may float
// to 1.0000000000000002 and still be 1, which must not drop its family.
function outsideUnitInterval(c) {
    if (defs_1.isrational(c)) {
        return c.a.abs().compare(c.b) > 0;
    }
    const f = float_1.zzfloat(c);
    return defs_1.isdouble(f) && Math.abs(f.d) > 1 + 1e-9;
}
function notReal(c) {
    const f = float_1.zzfloat(c);
    return is_1.iscomplexnumberdouble(f) && Math.abs(toNumber(imag_1.imag(f))) > 1e-9;
}
// roots() of a polynomial whose coefficients hold radicals returns nested
// radicals or Cardano forms even for roots like -1 or 3^(1/2)/2:
// T^2+(1+3^(1/2)/2)*T+3^(1/2)/2 has the root -1/2-1/4*3^(1/2)-1/2*(7/4-3^(1/2))^(1/2),
// which is -1. A root whose float value is close to r or +-sqrt(r) for a small
// rational r is confirmed by exact substitution and divided off, the quotient
// is solved again, and what stays unrecognised is denested by simplify.
function exactRoots(P, u) {
    const roots = roots_1.rootsList(P, u);
    const found = [];
    let Q = P;
    for (const c of roots) {
        const f = defs_1.isrational(c) ? NaN : toNumber(c);
        const sign = f < 0 ? defs_1.Constants.negOne : defs_1.Constants.one;
        const square = nearRational(f * f);
        const v = [
            nearRational(f),
            square && multiply_1.multiply(sign, power_1.power(square, bignum_1.rational(1, 2)))
        ].find((v) => v !== undefined &&
            !found.some((w) => misc_1.equal(v, w)) &&
            is_1.isZeroAtomOrTensor(simplify_1.simplify(eval_1.Eval(subst_1.subst(P, u, v)))));
        if (v !== undefined) {
            found.push(v);
            Q = quotient_1.divpoly(Q, add_1.subtract(u, v), u);
        }
    }
    if (found.length > 0) {
        return found.concat(find_1.Find(Q, u) ? exactRoots(Q, u) : []);
    }
    // (real numbers only: a root with parameters in it stays as roots() gave it)
    return roots.map((c) => realForm(!Number.isNaN(toNumber(c)) && hasNestedRadical(c) ? simplify_1.simplify(c) : c));
}
// roots() writes the real root (1/2-1/4*2^(1/2))^(1/2) as
// i*(-1/2+1/4*2^(1/2))^(1/2): a real number that shows i is the root of its
// square, with its sign.
function realForm(c) {
    const f = float_1.zzfloat(c);
    if (!defs_1.isdouble(f) || !find_1.Find(c, defs_1.Constants.imaginaryunit)) {
        return c;
    }
    const root = power_1.power(eval_1.Eval(misc_1.yyexpand(power_1.power(c, bignum_1.integer(2)))), bignum_1.rational(1, 2));
    const r = f.d < 0 ? multiply_1.negate(root) : root;
    return !find_1.Find(r, defs_1.Constants.imaginaryunit) && Math.abs(toNumber(r) - f.d) < 1e-12
        ? r
        : c;
}
// A root inside a root, (7/4-3^(1/2))^(1/2). Only these go through simplify:
// it would also turn the 1/4*6^(1/2)-1/4*2^(1/2) that arcsin knows as
// sin(pi/12) into another form.
function hasNestedRadical(p, inside = false) {
    if (!defs_1.iscons(p)) {
        return false;
    }
    const radical = defs_1.ispower(p) && defs_1.isrational(defs_1.caddr(p)) && !is_1.isinteger(defs_1.caddr(p));
    return ((radical && inside) ||
        p.tail().some((q) => hasNestedRadical(q, inside || radical)));
}
// The fraction p/q with q <= 1000 next to f (continued fraction), if there
// is one within rounding.
function nearRational(f) {
    let [p0, q0, p1, q1] = [0, 1, 1, 0];
    let r = f;
    while (Number.isFinite(r) && Math.abs(f) < 1e6) {
        const a = Math.floor(r);
        [p0, q0, p1, q1] = [p1, q1, a * p1 + p0, a * q1 + q0];
        if (q1 > 1000) {
            return undefined;
        }
        if (Math.abs(f - p1 / q1) < 1e-9 * Math.max(1, Math.abs(f))) {
            return bignum_1.rational(p1, q1);
        }
        r = 1 / (r - a);
    }
    return undefined;
}
// g = a for each angle a, dropping angles that differ by a multiple of 2*pi
function distinctAngles(g, angles) {
    const kept = [];
    for (const a of angles) {
        const same = kept.some((b) => {
            const turns = float_1.zzfloat(multiply_1.divide(add_1.subtract(a, b), multiply_1.multiply(bignum_1.integer(2), defs_1.Constants.Pi())));
            return defs_1.isdouble(turns) && Math.abs(turns.d - Math.round(turns.d)) < 1e-9;
        });
        if (!same) {
            kept.push(a);
        }
    }
    const twoPi = multiply_1.multiply(bignum_1.integer(2), defs_1.Constants.Pi());
    return kept.map((a) => add_1.subtract(g, periodic(a, twoPi)));
}
// log(c)/log(b), as an integer k when b^k = c exactly
function logBase(b, c) {
    if (b === symbol_1.symbol(defs_1.E)) {
        return call(defs_1.LOG, c);
    }
    if (defs_1.isrational(b) && defs_1.isrational(c) && !is_1.isnegativenumber(b) && !is_1.isnegativenumber(c)) {
        const k = Math.round(Math.log(toNumber(c)) / Math.log(toNumber(b)));
        if (misc_1.equal(power_1.power(b, bignum_1.integer(k)), c)) {
            return bignum_1.integer(k);
        }
    }
    return multiply_1.divide(call(defs_1.LOG, c), call(defs_1.LOG, b));
}
function toNumber(p) {
    const f = float_1.zzfloat(p);
    return defs_1.isdouble(f) ? f.d : NaN;
}
// All kernels are b_i^(g_i): finds a base b and exponent h with every kernel
// equal to (b^h)^k_i for integers k_i, and returns [b^h, E in u = b^h].
function commonExponential(E, ks, x, u) {
    const bases = ks.map((k) => defs_1.cadr(k));
    let exponents = ks.map((k) => defs_1.caddr(k));
    let base = bases[0];
    if (!bases.every((b) => misc_1.equal(b, base))) {
        // numeric bases that are integer powers of the smallest one
        if (!bases.every((b) => defs_1.isrational(b) && !is_1.isnegativenumber(b))) {
            cannot(x);
        }
        base = bases.reduce((m, b) => (toNumber(b) < toNumber(m) ? b : m));
        exponents = bases.map((b, i) => {
            const k = Math.round(Math.log(toNumber(b)) / Math.log(toNumber(base)));
            if (!misc_1.equal(power_1.power(base, bignum_1.integer(k)), b)) {
                cannot(x);
            }
            return multiply_1.multiply(bignum_1.integer(k), exponents[i]);
        });
    }
    // every exponent is a rational multiple of the first
    // (dividing 1+x by itself would expand to 1/(1+x)+x/(1+x))
    const ratios = exponents.map((g) => misc_1.equal(g, exponents[0]) ? defs_1.Constants.one : simplify_1.simplify(multiply_1.divide(g, exponents[0])));
    if (!ratios.every(defs_1.isrational)) {
        cannot(x);
    }
    const L = ratios.reduce((l, r) => lcm(l, r.b.toJSNumber()), 1);
    const h = multiply_1.divide(exponents[0], bignum_1.integer(L));
    let Eu = E;
    ks.forEach((k, i) => {
        const r = ratios[i];
        const ki = (r.a.toJSNumber() * L) / r.b.toJSNumber();
        Eu = subst_1.subst(Eu, k, power_1.power(u, bignum_1.integer(ki)));
    });
    return [power_1.power(base, h), Eu];
}
// c1*P1 + c2*P2 with P1, P2 products of powers b^g(x): P1/P2 = -c2/c1, and
// as b^g = exp(g*log(b)) the logarithm of it, sum g*log(b) - log(-c2/c1),
// which has the principal solution as 2^x = -3 has. undefined for any
// other shape.
function logsOfBothSides(E, x) {
    if (!defs_1.isadd(E) || E.tail().length !== 2) {
        return undefined;
    }
    const parts = E.tail().map((t) => {
        const fs = defs_1.ismultiply(t) ? t.tail() : [t];
        const powers = fs.filter((f) => find_1.Find(f, x));
        if (!powers.every((f) => defs_1.ispower(f) && !find_1.Find(defs_1.cadr(f), x))) {
            return undefined;
        }
        const constant = multiply_1.multiply_all(fs.filter((f) => !find_1.Find(f, x)));
        const log = add_1.add_all(powers.map((f) => multiply_1.multiply(defs_1.caddr(f), call(defs_1.LOG, defs_1.cadr(f)))));
        return [constant, log];
    });
    if (parts.some((p) => p === undefined)) {
        return undefined;
    }
    const [[c1, log1], [c2, log2]] = parts;
    return add_1.subtract(add_1.subtract(log1, log2), call(defs_1.LOG, multiply_1.divide(multiply_1.negate(c2), c1)));
}
function lcm(a, b) {
    const gcd = (p, q) => (q === 0 ? p : gcd(q, p % q));
    return (a * b) / gcd(a, b);
}
// E = sum of n_i*log(g_i) + d with integer n_i and d free of x becomes
// prod g_i^n_i = exp(-d), written as a difference with positive powers only.
function combineLogs(E, ks, x) {
    const us = ks.map((_, i) => symbol_1.usr_symbol('solve_u' + i));
    let Eu = ks.reduce((acc, k, i) => subst_1.subst(acc, k, us[i]), E);
    let lhs = defs_1.Constants.one;
    let rhs = defs_1.Constants.one;
    ks.forEach((k, i) => {
        const n = derivative_1.derivative(Eu, us[i]);
        if (!is_1.isinteger(n) || us.some((v) => find_1.Find(n, v))) {
            cannot(x);
        }
        Eu = add_1.subtract(Eu, multiply_1.multiply(n, us[i]));
        if (is_1.isnegativenumber(n)) {
            rhs = multiply_1.multiply(rhs, power_1.power(defs_1.cadr(k), multiply_1.negate(n)));
        }
        else {
            lhs = multiply_1.multiply(lhs, power_1.power(defs_1.cadr(k), n));
        }
    });
    if (find_1.Find(Eu, x) || us.some((v) => find_1.Find(Eu, v))) {
        cannot(x);
    }
    return misc_1.yyexpand(add_1.subtract(lhs, multiply_1.multiply(rhs, misc_1.exponential(multiply_1.negate(Eu)))));
}
// sin(g)^2 = 1-cos(g)^2 (or the other way round) when that leaves a single
// kernel, i.e. the replaced function only appears in even powers.
function pythagorean(E, ks, kinds, x) {
    const s = ks[kinds.indexOf('sin')];
    const c = ks[kinds.indexOf('cos')];
    if (!misc_1.equal(defs_1.cadr(s), defs_1.cadr(c))) {
        return undefined;
    }
    for (const [from, to] of [
        [s, c],
        [c, s]
    ]) {
        const sq = power_1.power(add_1.subtract(defs_1.Constants.one, power_1.power(to, bignum_1.integer(2))), bignum_1.rational(1, 2));
        const rewritten = misc_1.yyexpand(subst_1.subst(E, from, sq));
        if (kernels(rewritten, x).every((k) => misc_1.equal(k, to))) {
            return rewritten;
        }
    }
    return undefined;
}
// a*sin(g) + b*cos(g) = 0 with a, b free of x is tan(g) = -b/a
function asTangent(E, ks, kinds, x) {
    const s = ks[kinds.indexOf('sin')];
    const c = ks[kinds.indexOf('cos')];
    if (!misc_1.equal(defs_1.cadr(s), defs_1.cadr(c))) {
        return undefined;
    }
    const [us, uc] = [symbol_1.usr_symbol('solve_u0'), symbol_1.usr_symbol('solve_u1')];
    const Eu = subst_1.subst(subst_1.subst(E, s, us), c, uc);
    const a = derivative_1.derivative(Eu, us);
    const b = derivative_1.derivative(Eu, uc);
    const rest = eval_1.Eval(add_1.subtract(Eu, add_1.add(multiply_1.multiply(a, us), multiply_1.multiply(b, uc))));
    if (!is_1.isZeroAtomOrTensor(rest) ||
        [a, b].some((p) => find_1.Find(p, x) || find_1.Find(p, us) || find_1.Find(p, uc)) ||
        is_1.isZeroAtomOrTensor(a)) {
        return undefined;
    }
    return add_1.add(call(defs_1.TAN, defs_1.cadr(s)), multiply_1.divide(b, a));
}
// Every g is an integer multiple of one angle t: [t, the integers], or
// undefined when the ratios are not rational.
function commonAngle(gs) {
    const ratios = gs.map((g) => (misc_1.equal(g, gs[0]) ? defs_1.Constants.one : simplify_1.simplify(multiply_1.divide(g, gs[0]))));
    if (!ratios.every(defs_1.isrational)) {
        return undefined;
    }
    const L = ratios.reduce((l, r) => lcm(l, r.b.toJSNumber()), 1);
    const ks = ratios.map((r) => (r.a.toJSNumber() * L) / r.b.toJSNumber());
    const d = ks.reduce((a, b) => (a * b) / lcm(a, b));
    return [multiply_1.multiply(gs[0], bignum_1.rational(Math.abs(d), L)), ks.map((k) => k / Math.abs(d))];
}
// s moved by a multiple of the period to (-period/2, period/2], where the
// float value decides (a family in n, or a period with symbols, stays)
function intoPeriod(s, period) {
    const turns = toNumber(multiply_1.divide(s, period));
    return family !== undefined || Number.isNaN(turns)
        ? s
        : add_1.subtract(s, multiply_1.multiply(period, bignum_1.integer(Math.ceil(turns - 0.5 - 1e-9))));
}
// a*f(A) + b*g(B) = 0 with a = +-b and f, g in sin, cos, or both tan: the
// angles are equal up to sign and period. With sin(A) = cos(A-pi/2) and
// -cos(B) = cos(B+pi) it is cos(A) = cos(B), A-B or A+B = 2*pi*k. Without n
// every k of one period of the equation is taken. undefined: other shape.
function equalAngles(E, ks, kinds, x, depth) {
    const isTan = kinds[0] === 'tan';
    if (ks.length !== 2 || isTan !== (kinds[1] === 'tan')) {
        return undefined;
    }
    const us = [symbol_1.usr_symbol('solve_u0'), symbol_1.usr_symbol('solve_u1')];
    const Eu = subst_1.subst(subst_1.subst(E, ks[0], us[0]), ks[1], us[1]);
    const [a, b] = us.map((u) => derivative_1.derivative(Eu, u));
    const rest = eval_1.Eval(add_1.subtract(Eu, add_1.add(multiply_1.multiply(a, us[0]), multiply_1.multiply(b, us[1]))));
    if (!is_1.isZeroAtomOrTensor(rest) || [a, b].some((p) => [x, ...us].some((v) => find_1.Find(p, v)))) {
        return undefined;
    }
    const opposite = misc_1.equal(a, multiply_1.negate(b));
    if (!opposite && !misc_1.equal(a, b)) {
        return undefined;
    }
    const pi = defs_1.Constants.Pi();
    const slopes = ks.map((k) => derivative_1.derivative(defs_1.cadr(k), x));
    const linear = !slopes.some((s) => find_1.Find(s, x) || is_1.isZeroAtomOrTensor(s));
    const common = linear ? commonAngle(slopes) : undefined;
    const turn = isTan ? pi : multiply_1.multiply(bignum_1.integer(2), pi);
    let [A, B] = ks.map((k, i) => kinds[i] === 'sin' ? add_1.subtract(defs_1.cadr(k), multiply_1.divide(pi, bignum_1.integer(2))) : defs_1.cadr(k));
    if (isTan) {
        B = opposite ? B : multiply_1.negate(B); // -tan(B) = tan(-B)
    }
    else if (!opposite) {
        B = add_1.add(B, pi);
    }
    const result = [];
    for (const sign of isTan ? [-1] : [-1, 1]) {
        let g = add_1.add(A, multiply_1.multiply(bignum_1.integer(sign), B));
        if (!find_1.Find(g, x)) {
            continue; // equal slopes: sin(x+1) = sin(x) has A-B = 1, never 2*pi*k
        }
        let count = 1;
        if (common) {
            const k = Math.round(toNumber(multiply_1.divide(derivative_1.derivative(g, x), common[0])));
            g = k < 0 ? multiply_1.negate(g) : g;
            count = family === undefined ? Math.abs(k) : 1;
            if (count > 100) {
                return undefined;
            }
        }
        for (let j = 0; j < count; j++) {
            const eq = add_1.subtract(g, periodic(multiply_1.multiply(bignum_1.integer(j), turn), turn));
            for (const s of solveEquation(misc_1.yyexpand(eq), x, depth + 1)) {
                result.push(common ? intoPeriod(s, multiply_1.divide(turn, common[0])) : s);
            }
        }
    }
    return result;
}
const MAX_MULTIPLE = 12; // cos(k*t) is a polynomial of degree k in cos(t)
// sin, cos and tan of integer multiples of one angle t: a polynomial in
// s = sin(t), c = cos(t), which s^2 = 1-c^2 brings to A(c) + s*B(c), or to
// A(s) + c*B(s). The common factor of A and B is solved by itself. When the
// rest is not s or c alone, or tan(t), it vanishes where s = -A/B and
// A^2 = (1-c^2)*B^2: each root c belongs to one s, whose sign picks
// arccos(c) or -arccos(c). undefined: other shape.
function onUnitCircle(E, ks, kinds, x, depth) {
    const common = commonAngle(ks.map((k) => defs_1.cadr(k)));
    if (!common || common[1].some((k) => Math.abs(k) > MAX_MULTIPLE)) {
        return undefined;
    }
    const [t, multiples] = common;
    const [s, c] = [symbol_1.usr_symbol('solve_u0'), symbol_1.usr_symbol('solve_u1')];
    const Eu = ks.reduce((acc, k, i) => {
        let [sk, ck] = [defs_1.Constants.zero, defs_1.Constants.one];
        for (let j = Math.abs(multiples[i]); j > 0; j--) {
            [sk, ck] = [
                misc_1.yyexpand(add_1.add(multiply_1.multiply(sk, c), multiply_1.multiply(ck, s))),
                misc_1.yyexpand(add_1.subtract(multiply_1.multiply(ck, c), multiply_1.multiply(sk, s)))
            ];
        }
        sk = multiples[i] < 0 ? multiply_1.negate(sk) : sk;
        return subst_1.subst(acc, k, kinds[i] === 'sin' ? sk : kinds[i] === 'cos' ? ck : multiply_1.divide(sk, ck));
    }, E);
    const P = misc_1.yyexpand(numerator_1.numerator(rationalize_1.rationalize(eval_1.Eval(Eu))));
    if (find_1.Find(P, x)) {
        return undefined;
    }
    const normal = misc_1.yyexpand(subst_1.subst(P, power_1.power(s, bignum_1.integer(2)), add_1.subtract(defs_1.Constants.one, power_1.power(c, bignum_1.integer(2)))));
    if (is_1.isZeroAtomOrTensor(normal)) {
        run_1.stop('solve: infinitely many solutions');
    }
    // P = g(c)*(A(c) + s*B(c)), and the same with s and c exchanged
    const split = (s, c) => {
        const parts = [defs_1.Constants.zero, defs_1.Constants.zero];
        const square = add_1.subtract(defs_1.Constants.one, power_1.power(c, bignum_1.integer(2)));
        coeff_1.coeff(P, s).forEach((q, j) => {
            parts[j % 2] = add_1.add(parts[j % 2], multiply_1.multiply(q, power_1.power(square, bignum_1.integer(j >> 1))));
        });
        const [A, B] = parts.map(misc_1.yyexpand);
        const g = gcd_1.gcd(A, B);
        return find_1.Find(g, c) ? [g, ...[A, B].map((p) => eval_1.Eval(quotient_1.divpoly(p, g, c)))] : [defs_1.Constants.one, A, B];
    };
    const kernel = (f) => list_1.makeList(symbol_1.symbol(f), t);
    const result = [];
    const solved = (f, what, v) => result.push(...invert(kernel(f), what, v, x, depth));
    const roots = (p, u) => {
        try {
            return find_1.Find(p, u) ? exactRoots(p, u) : [];
        }
        catch (e) {
            return cannot(x); // not "try nroots", the polynomial is not the user's
        }
    };
    const free = (p) => !find_1.Find(p, s) && !find_1.Find(p, c);
    const pi = defs_1.Constants.Pi();
    // f(t) = v for an f of period pi: twice in the period 2*pi of P
    const solvedTwice = (kernel, what, v) => {
        for (const r of invert(kernel, what, v, x, depth)) {
            result.push(r);
            if (family === undefined) {
                result.push(add_1.add(r, multiply_1.divide(pi, derivative_1.derivative(t, x))));
            }
        }
    };
    const [inC, inS] = [split(s, c), split(c, s)];
    // the rest is a number, or linear in s (first form) or in c (second)
    const simple = ([, A, B]) => free(A) && free(B);
    if (simple(inC) || simple(inS)) {
        const [[g, A, B], u, f, v, h] = simple(inC)
            ? [inC, c, defs_1.COS, defs_1.SIN, 'sin']
            : [inS, s, defs_1.SIN, defs_1.COS, 'cos'];
        roots(g, u).forEach((r) => solved(f, f === defs_1.COS ? 'cos' : 'sin', r));
        if (!is_1.isZeroAtomOrTensor(B)) {
            solved(v, h, multiply_1.negate(multiply_1.divide(A, B)));
        }
    }
    else {
        const [g, A, B] = inC;
        roots(g, c).forEach((r) => solved(defs_1.COS, 'cos', r));
        const [a1, b1] = [A, B].map((p) => derivative_1.derivative(p, c));
        const proportional = (p) => is_1.isZeroAtomOrTensor(eval_1.Eval(subst_1.subst(p, c, defs_1.Constants.zero)));
        if (free(B) && free(a1) && proportional(A)) {
            solvedTwice(kernel(defs_1.TAN), 'tan', multiply_1.negate(multiply_1.divide(a1, B)));
        }
        else if (free(A) && free(b1) && proportional(B)) {
            // A + b*s*c = 0
            const sin2t = list_1.makeList(symbol_1.symbol(defs_1.SIN), multiply_1.multiply(bignum_1.integer(2), t));
            solvedTwice(sin2t, 'sin', multiply_1.negate(multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), A), b1)));
        }
        else {
            const square = add_1.subtract(defs_1.Constants.one, power_1.power(c, bignum_1.integer(2)));
            const R = misc_1.yyexpand(add_1.subtract(power_1.power(A, bignum_1.integer(2)), multiply_1.multiply(square, power_1.power(B, bignum_1.integer(2)))));
            for (const r of roots(R, c)) {
                if (notReal(r) || outsideUnitInterval(r)) {
                    continue;
                }
                const [a, b] = [A, B].map((p) => toNumber(eval_1.Eval(subst_1.subst(p, c, r))));
                if (Number.isNaN(a) || Number.isNaN(b)) {
                    cannot(x);
                }
                // a = b = 0 is a common root gcd did not see: both signs
                const signs = Math.abs(b) < 1e-9 ? [1, -1] : [-a / b < 0 ? -1 : 1];
                for (const sign of signs) {
                    const angle = multiply_1.multiply(bignum_1.integer(sign), call(defs_1.ARCCOS, r));
                    const eq = add_1.subtract(t, periodic(angle, multiply_1.multiply(bignum_1.integer(2), pi)));
                    result.push(...solveEquation(misc_1.yyexpand(eq), x, depth + 1));
                }
            }
        }
    }
    const slope = derivative_1.derivative(t, x);
    return find_1.Find(slope, x)
        ? result
        : result.map((r) => intoPeriod(r, multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), pi), slope)));
}
// Whether E vanishes at x = c: exactly, numerically, or after simplifying.
// A value that still holds other symbols cannot be decided and is kept.
function holds(E, x, c) {
    // abs of the number: abs(z^(7/3)-2) is not evaluated right for a complex z
    const size = (p) => toNumber(abs_1.absval(float_1.zzfloat(p)));
    try {
        const v = eval_1.Eval(subst_1.subst(E, x, c));
        if (is_1.isZeroAtomOrTensor(v)) {
            return true;
        }
        let m = size(v);
        if (Number.isNaN(m)) {
            const w = simplify_1.simplify(v);
            m = is_1.isZeroAtomOrTensor(w) ? 0 : size(w);
        }
        // relative to the largest term: 3^x - 7^15 is off by rounding of 7^15
        const scale = (defs_1.isadd(E) ? E.tail() : [E]).reduce((max, t) => {
            const s = size(eval_1.Eval(subst_1.subst(t, x, c)));
            return s > max ? s : max;
        }, 1);
        return Number.isNaN(m) || m < 1e-9 * scale || is_1.isZeroAtomOrTensor(simplify_1.simplify(v));
    }
    catch (e) {
        return false;
    }
}
// Removes duplicates, merges the families in n that differ by P/k
// and, when every solution (at n = 0) is a real number, sorts them.
function tidySolutions(sols, n) {
    let uniq = sols.filter((s, i) => sols.findIndex((t) => misc_1.equal(s, t)) === i);
    if (n !== undefined) {
        uniq = mergePeriods(uniq, n);
        uniq = uniq.filter((s) => !uniq.some((t) => t !== s && contains(t, s, n)));
    }
    const value = (s) => toNumber(n === undefined ? s : offset(s, n));
    if (uniq.every((s) => !Number.isNaN(value(s)))) {
        uniq.sort((a, b) => value(a) - value(b));
    }
    return uniq;
}
exports.tidySolutions = tidySolutions;
// the family t in n has every value of the family s, and more:
// 2*n*pi is part of 2/3*n*pi
function contains(t, s, n) {
    const [p, q] = [t, s].map((f) => derivative_1.derivative(f, n));
    if (is_1.isZeroAtomOrTensor(p) || find_1.Find(p, n) || find_1.Find(q, n)) {
        return false;
    }
    return (!misc_1.equal(p, q) &&
        is_1.isinteger(eval_1.Eval(multiply_1.divide(q, p))) &&
        is_1.isinteger(eval_1.Eval(multiply_1.divide(add_1.subtract(offset(s, n), offset(t, n)), p))));
}
function offset(s, n) {
    return eval_1.Eval(subst_1.subst(s, n, defs_1.Constants.zero));
}
// k families a+P*n, a+P/k+P*n, ..., a+(k-1)*P/k+P*n are together a+P/k*n:
// +-1/2*pi+2*n*pi is 1/2*pi+n*pi, -1/6*pi, 1/2*pi and 7/6*pi plus 2*n*pi
// (2*cos(x)^2+sin(x)=1) are -1/6*pi+2/3*n*pi. A family shifted by a whole
// period is the same one. Repeated until nothing merges.
function mergePeriods(sols, n) {
    const out = [...sols];
    for (let i = 0; i < out.length; i++) {
        const period = derivative_1.derivative(out[i], n);
        if (is_1.isZeroAtomOrTensor(period) || find_1.Find(period, n)) {
            continue;
        }
        const a = offset(out[i], n);
        // j -> the shift of family j as a fraction m/d of the period, in [0,1)
        const shifts = [];
        for (let j = 0; j < out.length; j++) {
            if (j === i || !misc_1.equal(derivative_1.derivative(out[j], n), period)) {
                continue;
            }
            const q = eval_1.Eval(multiply_1.divide(add_1.subtract(offset(out[j], n), a), period));
            if (defs_1.isrational(q)) {
                shifts.push({ j, m: q.a.mod(q.b).add(q.b).mod(q.b), d: q.b });
            }
        }
        const same = shifts.find((s) => s.m.isZero());
        let merged;
        let k = 1;
        if (same) {
            merged = [same.j];
        }
        else {
            for (k = 2; k <= 12 && !merged; k++) {
                const js = Array.from({ length: k - 1 }, (_, t) => shifts.find((s) => s.m.multiply(k).equals(s.d.multiply(t + 1))));
                merged = js.every((s) => s) ? js.map((s) => s.j) : undefined;
            }
            k--;
        }
        if (!merged) {
            continue;
        }
        // the offset of smallest absolute value, the positive one on a tie
        const offsets = [i, ...merged].map((j) => offset(out[j], n));
        const best = offsets.reduce((b, c) => {
            const [vb, vc] = [toNumber(b), toNumber(c)];
            return Math.abs(vc) < Math.abs(vb) - 1e-12 ||
                (Math.abs(vc) <= Math.abs(vb) + 1e-12 && vc > vb)
                ? c
                : b;
        });
        out[i] = add_1.add(best, multiply_1.multiply(multiply_1.divide(period, bignum_1.integer(k)), n));
        merged.sort((x, y) => y - x).forEach((j) => out.splice(j, 1));
        // start over: the merged family may fit an earlier one
        i = -1;
    }
    return out;
}
