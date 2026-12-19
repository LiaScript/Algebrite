"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.product = exports.findWhere = exports.realTerms = exports.together = exports.realRootLogs = exports.realTrigReciprocal = exports.evalAt = exports.invMod = exports.mulMod = exports.reduceMod = exports.realCubicRoots = exports.overCubic = exports.cubicDenominator = exports.isRationalIn = exports.biquadraticDenominator = exports.ofAbsLinear = exports.trigProductToSum = exports.slope = exports.isFn = exports.factorsOf = exports.tryIntegral = exports.heuristicIntegral = exports.isFinalForm = exports.finished = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const abs_1 = require("./abs");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const denominator_1 = require("./denominator");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const float_1 = require("./float");
const fourier_1 = require("./fourier");
const gcd_1 = require("./gcd");
const integral_1 = require("./integral");
const integral_algebraic_1 = require("./integral_algebraic");
const misc_1 = require("./misc");
const assume_1 = require("./assume");
const factor_1 = require("./factor");
const roots_1 = require("./roots");
const is_1 = require("./is");
const lcm_1 = require("./lcm");
const list_1 = require("./list");
const log_1 = require("./log");
const multiply_1 = require("./multiply");
const sin_1 = require("./sin");
const cos_1 = require("./cos");
const numerator_1 = require("./numerator");
const partition_1 = require("./partition");
const power_1 = require("./power");
const quotient_1 = require("./quotient");
const rationalize_1 = require("./rationalize");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
const trigexpand_1 = require("./trigexpand");
// Integration methods tried when the table (and partial fractions) fail:
// closed forms for exp(a*x)*sin(b*x), abs(linear) and 1/(quadratic with
// real roots), then tan^2 rewriting, u-substitution and integration by
// parts. Each returns undefined when it does not apply. Sub-integrals go
// back through integral(), so the methods combine; depth bounds the recursion.
// A quadratic with a linear term is shifted to the table forms, a rational
// function of sin, cos, tan becomes one of u = tan(x) or of t = tan(x/2).
// ponytail: no Risch; add a method here when a class of integrands keeps
// failing.
const MAX_DEPTH = 5;
// Results that are kept as they are: expanding the products of a Cardano
// root makes them six times longer (cubicDenominator).
const finalForms = new WeakSet();
function finished(p) {
    finalForms.add(p);
    return p;
}
exports.finished = finished;
function isFinalForm(p) {
    return finalForms.has(p);
}
exports.isFinalForm = isFinalForm;
function heuristicIntegral(F, X, depth) {
    if (depth > MAX_DEPTH) {
        return undefined;
    }
    // partition splits the factors of a product, anything else is one factor
    const [c, G] = defs_1.ismultiply(F) ? partition_1.partition(F, X) : [defs_1.Constants.one, F];
    const r = expTrig(G, X) ||
        (isExpLinear(G, X) ? linearizeTrig(G, X, depth) : undefined) ||
        trigOfLog(G, X, depth) ||
        halfPower(G, X, depth) ||
        absLinear(G, X) ||
        jumpProduct(G, X, depth) ||
        quadraticLog(G, X) ||
        completeSquare(G, X, depth) ||
        specialIntegral(G, X) ||
        sqrtTan(G, X) ||
        biquadraticDenominator(G, X, depth) ||
        cubicDenominator(G, X) ||
        integral_algebraic_1.quadraticPower(G, X, depth) ||
        integral_algebraic_1.rootOfOnePlusCos(G, X) ||
        integral_algebraic_1.hyperbolicPower(G, X, depth) ||
        hyperbolicToExp(G, X, depth) ||
        tanSquared(G, X, depth) ||
        bySubstitution(G, X, depth) ||
        rootSubstitution(G, X, depth) ||
        integral_algebraic_1.rootOfQuotient(G, X, depth) ||
        integral_algebraic_1.overRootOfQuadratic(G, X, depth) ||
        integral_algebraic_1.rationalizedRoots(G, X, depth) ||
        integral_algebraic_1.twoLinearRoots(G, X, depth) ||
        integral_algebraic_1.eulerSubstitution(G, X, depth) ||
        expSubstitution(G, X, depth) ||
        tanWithSinCos(G, X, depth) ||
        tanSubstitution(G, X, depth) ||
        weierstrass(G, X, depth) ||
        byParts(G, X, depth) ||
        linearizeTrig(G, X, depth) ||
        multipleAngles(G, X, depth);
    if (r === undefined) {
        return undefined;
    }
    return isFinalForm(r) ? finished(defs_1.noexpand(multiply_1.multiply, c, r)) : multiply_1.multiply(c, r);
}
exports.heuristicIntegral = heuristicIntegral;
function tryIntegral(F, X, depth) {
    try {
        return integral_1.integral(F, X, depth + 1);
    }
    catch (e) {
        return undefined;
    }
}
exports.tryIntegral = tryIntegral;
function factorsOf(F) {
    return defs_1.ismultiply(F) ? F.tail() : [F];
}
exports.factorsOf = factorsOf;
function isFn(p, name) {
    return defs_1.iscons(p) && defs_1.car(p) === symbol_1.symbol(name);
}
exports.isFn = isFn;
// the slope of an expression linear in X, undefined otherwise
function slope(p, X) {
    const a = derivative_1.derivative(p, X);
    return find_1.Find(a, X) || is_1.isZeroAtomOrTensor(a) ? undefined : a;
}
exports.slope = slope;
// exp(p)*sin(q) = exp(p)*(a*sin(q)-b*cos(q))/(a^2+b^2), p' = a, q' = b,
// and exp(p)*cos(q) = exp(p)*(a*cos(q)+b*sin(q))/(a^2+b^2); for another
// base m^p = exp(p*log(m)) the slope a has the factor log(m)
function expTrig(F, X) {
    const fs = factorsOf(F);
    if (fs.length !== 2) {
        return undefined;
    }
    const ex = fs.find((f) => defs_1.ispower(f) && !find_1.Find(defs_1.cadr(f), X));
    const tr = fs.find((f) => isFn(f, defs_1.SIN) || isFn(f, defs_1.COS));
    if (!ex || !tr) {
        return undefined;
    }
    const p = slope(defs_1.caddr(ex), X);
    const a = p && multiply_1.multiply(p, log_1.logarithm(defs_1.cadr(ex)));
    const b = slope(defs_1.cadr(tr), X);
    if (!a || !b) {
        return undefined;
    }
    const q = defs_1.cadr(tr);
    const other = list_1.makeList(symbol_1.symbol(isFn(tr, defs_1.SIN) ? defs_1.COS : defs_1.SIN), q);
    const num = isFn(tr, defs_1.SIN)
        ? add_1.subtract(multiply_1.multiply(a, tr), multiply_1.multiply(b, other))
        : add_1.add(multiply_1.multiply(a, tr), multiply_1.multiply(b, other));
    return eval_1.Eval(multiply_1.divide(multiply_1.multiply(ex, num), add_1.add(power_1.power(a, bignum_1.integer(2)), power_1.power(b, bignum_1.integer(2)))));
}
function isExpLinear(F, X) {
    return factorsOf(F).some((f) => defs_1.ispower(f) && !find_1.Find(defs_1.cadr(f), X) && slope(defs_1.caddr(f), X) !== undefined);
}
const MAX_TRIG_FACTORS = 20;
// A product of two or more sin and cos (powers counted) of linear arguments
// becomes a sum of single ones, cos(x)^2 = 1/2+1/2*cos(2*x), with
//   sin(a)*sin(q) = (cos(a-q)-cos(a+q))/2,  cos(a)*cos(q) = (cos(a-q)+cos(a+q))/2,
//   sin(a)*cos(q) = (sin(a+q)+sin(a-q))/2,  cos(a)*sin(q) = (sin(a+q)-sin(a-q))/2.
// undefined for anything else. `others` are the other factors.
function trigProductToSum(F, X) {
    const others = [];
    const trig = [];
    for (const f of factorsOf(F)) {
        const [base, n] = defs_1.ispower(f) && is_1.isposint(defs_1.caddr(f)) ? [defs_1.cadr(f), bignum_1.nativeInt(defs_1.caddr(f))] : [f, 1];
        if ((isFn(base, defs_1.SIN) || isFn(base, defs_1.COS)) && slope(defs_1.cadr(base), X)) {
            if (trig.length + n > MAX_TRIG_FACTORS) {
                return undefined;
            }
            trig.push(...Array(n).fill(base));
        }
        else {
            others.push(f);
        }
    }
    if (trig.length < 2) {
        return undefined;
    }
    const half = bignum_1.rational(1, 2);
    const times = (t, f) => {
        const g = factorsOf(t).find((p) => isFn(p, defs_1.SIN) || isFn(p, defs_1.COS));
        if (!g) {
            return multiply_1.multiply(t, f);
        }
        const c = multiply_1.multiply(half, multiply_1.divide(t, g));
        const q = defs_1.cadr(f);
        const [sum, difference] = [add_1.add(defs_1.cadr(g), q), add_1.subtract(defs_1.cadr(g), q)];
        const second = isFn(g, defs_1.SIN) === isFn(f, defs_1.SIN) ? cos_1.cosine(difference) : sin_1.sine(difference);
        const first = isFn(g, defs_1.SIN) === isFn(f, defs_1.SIN) ? cos_1.cosine(sum) : sin_1.sine(sum);
        return isFn(f, defs_1.SIN)
            ? isFn(g, defs_1.SIN)
                ? multiply_1.multiply(c, add_1.subtract(second, first))
                : multiply_1.multiply(c, add_1.subtract(first, second))
            : multiply_1.multiply(c, add_1.add(first, second));
    };
    const termsOf = (p) => (defs_1.isadd(p) ? p.tail() : [p]);
    const linear = trig.reduce((sum, f) => termsOf(sum).reduce((s, t) => add_1.add(s, times(t, f)), defs_1.Constants.zero), defs_1.Constants.one);
    return { terms: termsOf(linear), trig, others };
}
exports.trigProductToSum = trigProductToSum;
// every term times the other factors, exp(a*x) or a power of x, is integrated
function linearizeTrig(F, X, depth) {
    const sums = trigProductToSum(F, X);
    if (!sums) {
        return undefined;
    }
    const { terms, trig, others } = sums;
    let result = defs_1.Constants.zero;
    for (const t of terms) {
        const part = tryIntegral(others.reduce(multiply_1.multiply, t), X, depth);
        if (part === undefined) {
            return undefined;
        }
        result = add_1.add(result, part);
    }
    // the parts are simplified; with symbols, pi or log(2) in the slopes
    // simplifying the sum again brings it to one denominator and tears
    // 1/(2*a) apart
    const exps = others.filter((f) => defs_1.ispower(f) && !find_1.Find(defs_1.cadr(f), X));
    const rationalSlopes = exps.every((f) => defs_1.cadr(f) === symbol_1.symbol(defs_1.E)) &&
        [...trig.map(defs_1.cadr), ...exps.map(defs_1.caddr)].every((q) => defs_1.isrational(derivative_1.derivative(q, X)));
    return rationalSlopes ? result : finished(result);
}
// sin or cos of log(g) with g = a*X+b, also times powers of X: with
// u = log(g), X = (exp(u)-b)/a, it is an exp(u)*sin(u)
function trigOfLog(F, X, depth) {
    const isLog = (p) => isFn(p, defs_1.LOG) && slope(defs_1.cadr(p), X) !== undefined;
    const trig = findWhere(F, (p) => (isFn(p, defs_1.SIN) || isFn(p, defs_1.COS)) && findWhere(defs_1.cadr(p), isLog) !== undefined);
    if (!trig) {
        return undefined;
    }
    const log = findWhere(trig, isLog);
    const g = defs_1.cadr(log);
    const a = slope(g, X);
    const b = eval_1.Eval(subst_1.subst(g, X, defs_1.Constants.zero));
    const u = symbol_1.usr_symbol('integral_u');
    const expu = power_1.power(symbol_1.symbol(defs_1.E), u);
    const G = eval_1.Eval(subst_1.subst(subst_1.subst(F, log, u), X, multiply_1.divide(add_1.subtract(expu, b), a)));
    const I = tryIntegral(multiply_1.divide(multiply_1.multiply(G, expu), a), u, depth);
    return I && eval_1.Eval(subst_1.subst(I, u, log));
}
// X^(m/2), m odd, times exp, sin or cos of a linear argument: u = sqrt(X)
// gives 2*u^(m+1)*exp(a*u^2), an erf (or a Fresnel integral). Below -1/2 one
// integration by parts raises the power first, also from X^(-n) to 1/X (Si,
// Ci, Ei); above it lowers the power beside sin and cos.
function halfPower(F, X, depth) {
    const fs = factorsOf(F);
    const isInverse = (n) => is_1.isinteger(n) && is_1.isnegativenumber(add_1.add(n, defs_1.Constants.one));
    const half = fs.find((f) => defs_1.ispower(f) &&
        defs_1.cadr(f) === X &&
        (is_1.equalq(fraction(defs_1.caddr(f)), 1, 2) || isInverse(defs_1.caddr(f))));
    if (!half || fs.length !== 2) {
        return undefined;
    }
    const other = fs.find((f) => f !== half);
    const trig = (isFn(other, defs_1.SIN) || isFn(other, defs_1.COS)) && slope(defs_1.cadr(other), X);
    if (!trig && !isExpLinear(other, X)) {
        return undefined;
    }
    const p1 = add_1.add(defs_1.caddr(half), defs_1.Constants.one);
    if (is_1.isnegativenumber(p1)) {
        const next = power_1.power(X, p1);
        const rest = tryIntegral(multiply_1.multiply(next, derivative_1.derivative(other, X)), X, depth);
        return rest && multiply_1.divide(add_1.subtract(multiply_1.multiply(next, other), rest), p1);
    }
    if (trig && !is_1.isnegativenumber(defs_1.caddr(half))) {
        return parts(half, other, X, depth);
    }
    // exp(a*x+c) = exp(c)*exp(a*x), the table has no exp(a*u^2+c)
    const c = trig ? defs_1.Constants.one : eval_1.Eval(subst_1.subst(other, X, defs_1.Constants.zero));
    const f = trig
        ? other
        : power_1.power(defs_1.cadr(other), multiply_1.multiply(slope(defs_1.caddr(other), X), X));
    const u = symbol_1.usr_symbol('integral_u');
    const G = multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), power_1.power(u, add_1.subtract(multiply_1.multiply(bignum_1.integer(2), p1), defs_1.Constants.one))), eval_1.Eval(subst_1.subst(f, X, power_1.power(u, bignum_1.integer(2)))));
    const I = tryIntegral(G, u, depth);
    return I && multiply_1.multiply(c, eval_1.Eval(subst_1.subst(I, u, power_1.power(X, bignum_1.rational(1, 2)))));
}
// p mod 1 for a rational p
function fraction(p) {
    return defs_1.isrational(p) ? new defs_1.Num(p.a.mod(p.b).add(p.b).mod(p.b), p.b) : defs_1.Constants.zero;
}
// abs(g) with g = a*X+b: g*abs(g)/(2*a)
// g(x)*sgn(u) with u = a*(x-x0): sgn(u)*(G(x)-G(x0)) for G' = g, continuous
// at x0. abs(u)*g is sgn(u)*u*g, dirac(u)*g is g(x0)*sgn(u)/(2*a).
function jumpProduct(F, X, depth) {
    const fs = factorsOf(F);
    for (let k = 0; k < fs.length; k++) {
        const [base, n] = defs_1.ispower(fs[k]) && is_1.isposint(defs_1.caddr(fs[k])) ? [defs_1.cadr(fs[k]), bignum_1.nativeInt(defs_1.caddr(fs[k]))] : [fs[k], 1];
        const isDirac = isFn(base, defs_1.DIRAC) && n === 1;
        const a = isDirac || isFn(base, defs_1.SGN) || isFn(base, defs_1.ABS) ? slope(defs_1.cadr(base), X) : undefined;
        if (!a) {
            continue;
        }
        const u = defs_1.cadr(base);
        const x0 = add_1.subtract(X, multiply_1.divide(u, a));
        const others = fs.filter((_, j) => j !== k).reduce(multiply_1.multiply, defs_1.Constants.one);
        const sgnu = list_1.makeList(symbol_1.symbol(defs_1.SGN), u);
        try {
            if (isDirac) {
                return eval_1.Eval(multiply_1.multiply(eval_1.Eval(subst_1.subst(others, X, x0)), multiply_1.divide(sgnu, multiply_1.multiply(bignum_1.integer(2), a))));
            }
            const g = isFn(base, defs_1.ABS) ? multiply_1.multiply(power_1.power(u, bignum_1.integer(n)), others) : others;
            if (n % 2 === 0) {
                return integral_1.integral(g, X, depth + 1);
            }
            if (!find_1.Find(g, X)) {
                return multiply_1.multiply(g, multiply_1.divide(eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.ABS), u)), a));
            }
            const G = integral_1.integral(g, X, depth + 1);
            const G0 = eval_1.Eval(subst_1.subst(G, X, x0));
            if (hasValue(G0)) {
                return multiply_1.multiply(eval_1.Eval(sgnu), add_1.subtract(G, G0));
            }
        }
        catch (e) {
            // no antiderivative of g, or a pole at x0
        }
    }
    return undefined;
}
const hasValue = (p) => !find_1.Find(p, symbol_1.symbol(defs_1.INF)) && !find_1.Find(p, list_1.makeList(symbol_1.symbol(defs_1.LOG), defs_1.Constants.zero));
// F = f(abs(g)), g = a*X+b, as exp(-abs(x)) or abs(abs(x)-c): with H' = f
// sgn(g)*(H(abs(g))-H(0))/a is continuous at the zero of g. Where f has a
// pole at 0 it takes any constant.
function ofAbsLinear(F, X, depth) {
    const u = symbol_1.usr_symbol(`$a${depth}`);
    for (const g of fourier_1.argumentsOf([defs_1.ABS], F, X)) {
        const a = slope(g, X);
        const size = eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.ABS), g));
        const f = a && eval_1.Eval(subst_1.subst(F, size, u));
        if (!f || find_1.Find(f, X)) {
            continue;
        }
        const H = assume_1.withSign(u, 'positive', () => tryIntegral(f, u, depth));
        if (!H) {
            continue;
        }
        let H0 = defs_1.Constants.zero;
        try {
            H0 = eval_1.Eval(subst_1.subst(H, u, defs_1.Constants.zero));
        }
        catch (e) {
            run_1.check_esc_flag(); // a pole
        }
        const G = hasValue(H0) ? add_1.subtract(H, H0) : H;
        const sgn = eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.SGN), g));
        const terms = (defs_1.isadd(G) ? G.tail() : [G]).map((t) => {
            // sgn(g)*abs(g) = g
            const hasSize = factorsOf(t).some((f) => misc_1.equal(f, u) || (defs_1.ispower(f) && misc_1.equal(defs_1.cadr(f), u) && is_1.isposint(defs_1.caddr(f))));
            return hasSize ? multiply_1.multiply(g, multiply_1.divide(t, u)) : multiply_1.multiply(sgn, t);
        });
        return eval_1.Eval(multiply_1.divide(subst_1.subst(terms.reduce(add_1.add), u, size), a));
    }
    return undefined;
}
exports.ofAbsLinear = ofAbsLinear;
function absLinear(F, X) {
    if (!isFn(F, defs_1.ABS)) {
        return undefined;
    }
    const g = defs_1.cadr(F);
    const a = slope(g, X);
    return a && multiply_1.divide(multiply_1.multiply(g, F), multiply_1.multiply(bignum_1.integer(2), a));
}
// 1/(c2*X^2+c1*X+c0) with D = c1^2-4*c0*c2 > 0:
// log|(2*c2*X+c1-sqrt(D))/(2*c2*X+c1+sqrt(D))|/sqrt(D)
function quadraticLog(F, X) {
    if (!defs_1.ispower(F) || !misc_1.equal(defs_1.caddr(F), defs_1.Constants.negOne) || !is_1.ispolyexpandedform(defs_1.cadr(F), X)) {
        return undefined;
    }
    const k = coeff_1.coeff(defs_1.cadr(F), X);
    if (k.length !== 3) {
        return undefined;
    }
    const [c0, c1, c2] = k;
    const D = add_1.subtract(power_1.power(c1, bignum_1.integer(2)), multiply_1.multiply(bignum_1.integer(4), multiply_1.multiply(c0, c2)));
    if (is_1.isZeroAtomOrTensor(D) || is_1.isnegativenumber(D) || assume_1.isPositive(D) !== true) {
        return undefined;
    }
    const s = power_1.power(D, bignum_1.rational(1, 2));
    const lin = add_1.add(multiply_1.multiply(bignum_1.integer(2), multiply_1.multiply(c2, X)), c1);
    const q = multiply_1.divide(list_1.makeList(symbol_1.symbol(defs_1.ABS), add_1.subtract(lin, s)), list_1.makeList(symbol_1.symbol(defs_1.ABS), add_1.add(lin, s)));
    return multiply_1.divide(list_1.makeList(symbol_1.symbol(defs_1.LOG), q), s);
}
// Integrals that are special functions by definition: sin(a*X)/X = Si,
// cos(a*X)/X = Ci, exp(a*X)/X = Ei, 1/log(X) = Ei(log(X)), and with
// k = sqrt(2*a/pi), a > 0: sin(a*X^2) = fresnels(k*X)/k, cos likewise
function specialIntegral(F, X) {
    const fn = (name, arg) => eval_1.Eval(list_1.makeList(symbol_1.usr_symbol(name), arg));
    const isInverseOf = (f, g) => defs_1.ispower(f) && misc_1.equal(defs_1.caddr(f), defs_1.Constants.negOne) && g(defs_1.cadr(f));
    if (isInverseOf(F, (b) => isFn(b, defs_1.LOG) && misc_1.equal(defs_1.cadr(b), X))) {
        return fn('Ei', defs_1.cadr(F));
    }
    const fs = factorsOf(F);
    const overX = fs.find((f) => isInverseOf(f, (b) => misc_1.equal(b, X)));
    if (fs.length === 2 && overX) {
        const g = fs.find((f) => f !== overX);
        const isExp = defs_1.ispower(g) && defs_1.cadr(g) === symbol_1.symbol(defs_1.E);
        if (isFn(g, defs_1.SIN) || isFn(g, defs_1.COS) || isExp) {
            const arg = isExp ? defs_1.caddr(g) : defs_1.cadr(g);
            if (!find_1.Find(multiply_1.divide(arg, X), X)) {
                return fn(isFn(g, defs_1.SIN) ? 'Si' : isFn(g, defs_1.COS) ? 'Ci' : 'Ei', arg);
            }
        }
    }
    // 1/cosh(g)^2 is the derivative of tanh(g), 1/sinh(g)^2 of -1/tanh(g)
    if (defs_1.ispower(F) && is_1.equalq(defs_1.caddr(F), -2, 1) && (isFn(defs_1.cadr(F), defs_1.COSH) || isFn(defs_1.cadr(F), defs_1.SINH))) {
        const g = defs_1.cadr(defs_1.cadr(F));
        const a = slope(g, X);
        const tanh = list_1.makeList(symbol_1.symbol(defs_1.TANH), g);
        return a && multiply_1.divide(isFn(defs_1.cadr(F), defs_1.COSH) ? tanh : multiply_1.negate(power_1.power(tanh, defs_1.Constants.negOne)), a);
    }
    if (isFn(F, defs_1.SIN) || isFn(F, defs_1.COS)) {
        const a = multiply_1.divide(defs_1.cadr(F), power_1.power(X, bignum_1.integer(2)));
        if (!find_1.Find(a, X) && assume_1.isPositive(a) === true) {
            const k = power_1.power(multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), a), defs_1.Constants.Pi()), bignum_1.rational(1, 2));
            return multiply_1.divide(fn(isFn(F, defs_1.SIN) ? 'fresnels' : 'fresnelc', multiply_1.multiply(k, X)), k);
        }
    }
    return undefined;
}
// P/(c4*X^4+c2*X^2+c0) with deg P < 4, b = c2/c4, c = c0/c4. The odd part of
// P goes through u = X^2. For the even part p0+p2*X^2:
// b^2 > 4*c: A/(X^2+r) + B/(X^2+s) with r, s = (b -+ sqrt(b^2-4*c))/2
// b^2 < 4*c: with q = sqrt(c), p = sqrt(2*q-b), w = sqrt(2*q+b)
// (A*X+B)/(X^2+p*X+q) + (-A*X+B)/(X^2-p*X+q), a log and two arctan
function biquadraticDenominator(F, X, depth) {
    const [N, D] = [numerator_1.numerator(F), denominator_1.denominator(F)];
    if (!find_1.Find(D, X) || !is_1.ispolyexpandedform(D, X) || (find_1.Find(N, X) && !is_1.ispolyexpandedform(N, X))) {
        return undefined;
    }
    const d = coeff_1.coeff(D, X);
    const n = coeff_1.coeff(N, X);
    if (d.length !== 5 || n.length > 4 || ![d[1], d[3]].every(is_1.isZeroAtomOrTensor)) {
        return undefined;
    }
    // partial fractions are nicer when D has factors over the rationals
    if (d.every(defs_1.isrational) && factorsOf(factor_1.factor(D, X)).filter((f) => find_1.Find(f, X)).length !== 1) {
        return undefined;
    }
    const two = bignum_1.integer(2);
    const root = (p) => simplify_1.simplify(power_1.power(p, bignum_1.rational(1, 2)));
    const [p0, p1, p2, p3] = [0, 1, 2, 3].map((i) => (i < n.length ? multiply_1.divide(n[i], d[4]) : defs_1.Constants.zero));
    const [b, c] = [multiply_1.divide(d[2], d[4]), multiply_1.divide(d[0], d[4])];
    const disc = add_1.subtract(power_1.power(b, two), multiply_1.multiply(bignum_1.integer(4), c));
    let odd = defs_1.Constants.zero;
    if (!is_1.isZeroAtomOrTensor(p1) || !is_1.isZeroAtomOrTensor(p3)) {
        const u = symbol_1.usr_symbol('integral_u' + depth); // X may be integral_u
        const G = multiply_1.divide(add_1.add(p1, multiply_1.multiply(p3, u)), add_1.add(power_1.power(u, two), add_1.add(multiply_1.multiply(b, u), c)));
        const I = tryIntegral(multiply_1.divide(G, two), u, depth);
        if (I === undefined) {
            return undefined;
        }
        odd = eval_1.Eval(subst_1.subst(I, u, power_1.power(X, two)));
    }
    if (is_1.isZeroAtomOrTensor(p0) && is_1.isZeroAtomOrTensor(p2)) {
        return odd;
    }
    if (assume_1.isPositive(disc) === true) {
        const s = root(disc);
        const part = (r, other) => {
            const A = simplify_1.simplify(multiply_1.divide(add_1.subtract(p0, multiply_1.multiply(p2, r)), add_1.subtract(other, r)));
            return is_1.isZeroAtomOrTensor(A) ? A : mapDefined(inverseSquarePlus(r, X), (I) => multiply_1.multiply(A, I));
        };
        const [r, t] = [multiply_1.divide(add_1.subtract(b, s), two), multiply_1.divide(add_1.add(b, s), two)];
        const [I, J] = [part(r, t), part(t, r)];
        return I && J && add_1.add(odd, add_1.add(I, J));
    }
    if (assume_1.isNegative(disc) !== true) {
        return undefined;
    }
    const q = root(c);
    const [p, w] = [root(add_1.subtract(multiply_1.multiply(two, q), b)), root(add_1.add(multiply_1.multiply(two, q), b))];
    const B = multiply_1.divide(p0, multiply_1.multiply(two, q));
    const A = multiply_1.divide(add_1.subtract(multiply_1.multiply(two, B), p2), multiply_1.multiply(two, p));
    const x2 = power_1.power(X, two);
    const mid = multiply_1.multiply(p, X);
    const log = list_1.makeList(symbol_1.symbol(defs_1.LOG), multiply_1.divide(add_1.add(add_1.add(x2, mid), q), add_1.add(add_1.subtract(x2, mid), q)));
    const at = (k) => list_1.makeList(symbol_1.symbol(defs_1.ARCTAN), add_1.add(multiply_1.divide(multiply_1.multiply(two, X), w), k));
    const k = multiply_1.divide(p, w);
    return eval_1.Eval(add_1.add(odd, add_1.add(multiply_1.multiply(simplify_1.simplify(multiply_1.divide(A, two)), log), multiply_1.multiply(simplify_1.simplify(multiply_1.divide(add_1.subtract(multiply_1.multiply(two, B), multiply_1.multiply(A, p)), w)), add_1.add(at(k), at(multiply_1.negate(k)))))));
}
exports.biquadraticDenominator = biquadraticDenominator;
const mapDefined = (p, f) => (p === undefined ? p : f(p));
// the integral of 1/(X^2+r) for a constant r of known sign
function inverseSquarePlus(r, X) {
    if (assume_1.isPositive(r) === true) {
        const s = simplify_1.simplify(power_1.power(r, bignum_1.rational(1, 2)));
        return multiply_1.divide(list_1.makeList(symbol_1.symbol(defs_1.ARCTAN), multiply_1.divide(X, s)), s);
    }
    if (assume_1.isNegative(r) === true) {
        const s = simplify_1.simplify(power_1.power(multiply_1.negate(r), bignum_1.rational(1, 2)));
        const abs = (p) => list_1.makeList(symbol_1.symbol(defs_1.ABS), p);
        const log = list_1.makeList(symbol_1.symbol(defs_1.LOG), multiply_1.divide(abs(add_1.subtract(X, s)), abs(add_1.add(X, s))));
        return multiply_1.divide(log, multiply_1.multiply(bignum_1.integer(2), s));
    }
    return undefined;
}
// A rational function of X and roots of one linear g = a*X+b: u = g^(1/n)
// with n the common denominator of the exponents, X = (u^n-b)/a
function rootSubstitution(F, X, depth) {
    let g;
    let n = 1;
    const collect = (p) => {
        if (defs_1.ispower(p) && defs_1.isrational(defs_1.caddr(p)) && !is_1.isinteger(defs_1.caddr(p)) && find_1.Find(defs_1.cadr(p), X)) {
            g = g || defs_1.cadr(p);
            n = bignum_1.nativeInt(lcm_1.lcm(bignum_1.integer(n), denominator_1.denominator(defs_1.caddr(p))));
            return misc_1.equal(g, defs_1.cadr(p));
        }
        return !defs_1.iscons(p) || p.tail().every(collect);
    };
    const a = collect(F) && g && slope(g, X);
    if (!a || n > 12) {
        return undefined;
    }
    const u = symbol_1.usr_symbol('integral_u' + depth);
    const roots = (p) => defs_1.ispower(p) && misc_1.equal(defs_1.cadr(p), g)
        ? power_1.power(u, multiply_1.multiply(bignum_1.integer(n), defs_1.caddr(p)))
        : defs_1.iscons(p)
            ? list_1.makeList(defs_1.car(p), ...p.tail().map(roots))
            : p;
    const x = multiply_1.divide(add_1.subtract(power_1.power(u, bignum_1.integer(n)), eval_1.Eval(subst_1.subst(g, X, defs_1.Constants.zero))), a);
    const G = simplify_1.simplify(multiply_1.multiply(eval_1.Eval(subst_1.subst(roots(F), X, x)), multiply_1.divide(multiply_1.multiply(bignum_1.integer(n), power_1.power(u, bignum_1.integer(n - 1))), a)));
    return isRationalIn(G, u)
        ? mapDefined(tryIntegral(G, u, depth), (I) => eval_1.Eval(subst_1.subst(find_1.Find(I, symbol_1.symbol(defs_1.ARCTANH)) ? realTerms(I, u) : I, u, power_1.power(g, bignum_1.rational(1, n)))))
        : undefined;
}
function isRationalIn(p, u) {
    const isPoly = (q) => !find_1.Find(q, u) || is_1.ispolyexpandedform(defs_1.doexpand(eval_1.Eval, q), u);
    return isPoly(numerator_1.numerator(p)) && isPoly(denominator_1.denominator(p));
}
exports.isRationalIn = isRationalIn;
// A rational function of exp(s1*X), exp(s2*X), ... and hyperbolic functions
// of linear arguments, the slopes being rational multiples of one another:
// u = exp(s*X) with all slopes integer multiples of s
function expSubstitution(F, X, depth) {
    const e = symbol_1.symbol(defs_1.E);
    const toExp = (p) => {
        if (!defs_1.iscons(p)) {
            return p;
        }
        const [f, g] = [list_1.makeList(defs_1.car(p), ...p.tail().map(toExp)), defs_1.cadr(p)];
        if (![defs_1.SINH, defs_1.COSH, defs_1.TANH].some((name) => isFn(p, name)) || !slope(g, X)) {
            return f;
        }
        const [plus, minus] = [power_1.power(e, g), power_1.power(e, multiply_1.negate(g))];
        const [sinh, cosh] = [add_1.subtract(plus, minus), add_1.add(plus, minus)];
        return isFn(p, defs_1.TANH)
            ? multiply_1.divide(sinh, cosh)
            : multiply_1.divide(isFn(p, defs_1.SINH) ? sinh : cosh, bignum_1.integer(2));
    };
    const G = eval_1.Eval(toExp(F));
    const slopes = [];
    const collect = (p) => {
        if (defs_1.ispower(p) && defs_1.cadr(p) === e && find_1.Find(defs_1.caddr(p), X)) {
            slopes.push(slope(defs_1.caddr(p), X));
        }
        else if (defs_1.iscons(p)) {
            p.tail().forEach(collect);
        }
    };
    collect(G);
    if (slopes.length === 0 || slopes.includes(undefined)) {
        return undefined;
    }
    const ratios = slopes.map((s) => multiply_1.divide(s, slopes[0]));
    if (!ratios.every(defs_1.isrational)) {
        return undefined;
    }
    const s = multiply_1.divide(slopes[0], ratios.reduce((n, r) => lcm_1.lcm(n, denominator_1.denominator(r)), defs_1.Constants.one));
    const u = symbol_1.usr_symbol('integral_u' + depth);
    // exp(s1*X+c) = exp(c)*u^(s1/s)
    const inU = (p) => defs_1.ispower(p) && defs_1.cadr(p) === e && find_1.Find(defs_1.caddr(p), X)
        ? multiply_1.multiply(power_1.power(e, eval_1.Eval(subst_1.subst(defs_1.caddr(p), X, defs_1.Constants.zero))), power_1.power(u, multiply_1.divide(slope(defs_1.caddr(p), X), s)))
        : defs_1.iscons(p)
            ? list_1.makeList(defs_1.car(p), ...p.tail().map(inU))
            : p;
    const H = simplify_1.simplify(multiply_1.divide(eval_1.Eval(inU(G)), multiply_1.multiply(s, u)));
    return !find_1.Find(H, X) && isRationalIn(H, u)
        ? mapDefined(tryIntegral(H, u, depth), (I) => eval_1.Eval(subst_1.subst(I, u, power_1.power(e, multiply_1.multiply(s, X)))))
        : undefined;
}
// P/Q with Q an irreducible cubic over the rationals and deg P < 3. With r
// a real root, Q = lc*(x-r)*S(x) and P/Q = (A/(x-r) + (B*x+C)/S)/lc, which
// gives a log and the log and arctan of the quadratic S; three real roots
// (casus irreducibilis, trig form from roots) give three logs. A = P(r)/Q'(r)
// and B, C are reduced modulo Q(r) to degree 2 in r before the root, a
// Cardano radical with real cube roots, is put in.
function cubicDenominator(F, X) {
    const [N, D] = [numerator_1.numerator(F), denominator_1.denominator(F)];
    if (!find_1.Find(D, X) || !is_1.ispolyexpandedform(D, X) || (find_1.Find(N, X) && !is_1.ispolyexpandedform(N, X))) {
        return undefined;
    }
    const q = coeff_1.coeff(D, X);
    const p = coeff_1.coeff(N, X);
    if (q.length !== 4 || p.length > 3 || !q.every(defs_1.isrational)) {
        return undefined;
    }
    // a reducible cubic has a rational root, partial fractions do that one
    const fs = factorsOf(factor_1.factor(D, X)).filter((f) => find_1.Find(f, X));
    if (fs.length !== 1 || defs_1.ispower(fs[0])) {
        return undefined;
    }
    const lc = q[3];
    const m = q.map((c) => multiply_1.divide(c, lc)); // monic: r^3 = -(m0 + m1*r + m2*r^2)
    while (p.length < 3) {
        p.push(defs_1.Constants.zero);
    }
    // the part k*D'/D is k*log(abs(D)), the root is needed for the rest only
    const k = multiply_1.divide(p[2], multiply_1.multiply(bignum_1.integer(3), lc));
    const logD = multiply_1.multiply(k, list_1.makeList(symbol_1.symbol(defs_1.LOG), list_1.makeList(symbol_1.symbol(defs_1.ABS), D)));
    [p[0], p[1], p[2]] = [
        add_1.subtract(p[0], multiply_1.multiply(k, q[1])),
        add_1.subtract(p[1], multiply_1.multiply(k, multiply_1.multiply(bignum_1.integer(2), q[2]))),
        defs_1.Constants.zero,
    ];
    if (is_1.isZeroAtomOrTensor(p[0]) && is_1.isZeroAtomOrTensor(p[1])) {
        return eval_1.Eval(logD);
    }
    const { A, B, h, s1, s0, disc4 } = overCubic(p, m);
    const logAt = (r) => multiply_1.multiply(evalAt(A, r), list_1.makeList(symbol_1.symbol(defs_1.LOG), list_1.makeList(symbol_1.symbol(defs_1.ABS), add_1.subtract(X, r))));
    const rs = realCubicRoots(m);
    if (!rs) {
        return undefined;
    }
    if (rs.length === 3) {
        return eval_1.Eval(add_1.add(logD, multiply_1.divide(rs.map(logAt).reduce((s, t) => add_1.add(s, t)), lc)));
    }
    // built with a symbol, the root goes in last without expanding its powers
    const r = symbol_1.usr_symbol('cubic_root');
    const sqrtD = power_1.power(evalAt(disc4, r), bignum_1.rational(1, 2));
    const S = add_1.add(add_1.add(power_1.power(X, bignum_1.integer(2)), multiply_1.multiply(evalAt(s1, r), X)), evalAt(s0, r));
    const atan = list_1.makeList(symbol_1.symbol(defs_1.ARCTAN), multiply_1.divide(add_1.add(multiply_1.multiply(bignum_1.integer(2), X), evalAt(s1, r)), sqrtD));
    const result = defs_1.noexpand(() => add_1.add(logD, multiply_1.divide(add_1.add(add_1.add(logAt(r), multiply_1.multiply(multiply_1.divide(evalAt(B, r), bignum_1.integer(2)), list_1.makeList(symbol_1.symbol(defs_1.LOG), S))), multiply_1.divide(multiply_1.multiply(multiply_1.multiply(bignum_1.integer(2), evalAt(h, r)), atan), sqrtD)), lc)));
    return finished(defs_1.noexpand(eval_1.Eval, subst_1.subst(result, r, rs[0])));
}
exports.cubicDenominator = cubicDenominator;
// p/m = A/(x-r) + (B*x+C)/S for the monic irreducible cubic m with the root r
// and S = x^2 + s1*x + s0, everything as a polynomial in r modulo m.
// h = C - B*s1/2, and disc4 = 4*s0 - s1^2 > 0 when r is the only real root
function overCubic(p, m) {
    const [, b, a] = m;
    const A = mulMod(p, invMod([b, multiply_1.multiply(bignum_1.integer(2), a), bignum_1.integer(3)], m), m);
    const s1 = [a, defs_1.Constants.one];
    const B = [add_1.subtract(p[2], A[0]), multiply_1.negate(A[1]), multiply_1.negate(A[2])];
    const C = addPoly(subPoly([p[1]], mulMod(A, s1, m)), mulMod(B, [defs_1.Constants.zero, defs_1.Constants.one], m));
    const h = subPoly(C, mulMod(B, s1, m).map((t) => multiply_1.divide(t, bignum_1.integer(2))));
    const disc4 = [add_1.subtract(multiply_1.multiply(bignum_1.integer(4), b), multiply_1.multiply(a, a)), multiply_1.multiply(bignum_1.integer(2), a), bignum_1.integer(3)];
    return { A, B, h, s1, s0: [b, a, defs_1.Constants.one], disc4 };
}
exports.overCubic = overCubic;
// The real roots of a monic irreducible cubic: three cosines, or one Cardano
// radical with real cube roots
function realCubicRoots(m) {
    const [c0, b, a] = m;
    // depressed t^3 + P*t + Q with x = t - a/3, discriminant (Q/2)^2 + (P/3)^3
    const third = multiply_1.divide(a, bignum_1.integer(3));
    const P = add_1.subtract(b, multiply_1.multiply(a, third));
    const Q = add_1.add(add_1.subtract(multiply_1.multiply(bignum_1.integer(2), power_1.power(third, bignum_1.integer(3))), multiply_1.multiply(b, third)), c0);
    const disc = add_1.add(power_1.power(multiply_1.divide(Q, bignum_1.integer(2)), bignum_1.integer(2)), power_1.power(multiply_1.divide(P, bignum_1.integer(3)), bignum_1.integer(3)));
    if (is_1.isnegativenumber(disc)) {
        const x = symbol_1.usr_symbol('cubic_root');
        const rs = roots_1.rootsList(evalAt([c0, b, a, defs_1.Constants.one], x), x);
        return rs.length === 3 && rs.every((r) => defs_1.isdouble(float_1.zzfloat(r))) ? rs : undefined;
    }
    const cbrt = (w) => {
        const s = assume_1.constantSign(w);
        return s === undefined ? undefined : multiply_1.multiply(bignum_1.integer(s), power_1.power(abs_1.abs(w), bignum_1.rational(1, 3)));
    };
    const half = multiply_1.negate(multiply_1.divide(Q, bignum_1.integer(2)));
    const root = power_1.power(disc, bignum_1.rational(1, 2));
    const [u, v] = [cbrt(add_1.add(half, root)), cbrt(add_1.subtract(half, root))];
    return u === undefined || v === undefined ? undefined : [add_1.subtract(add_1.add(u, v), third)];
}
exports.realCubicRoots = realCubicRoots;
// polynomials in r as coefficient arrays, lowest first, modulo a monic cubic
function addPoly(u, v) {
    return Array.from({ length: Math.max(u.length, v.length) }, (_, i) => add_1.add(u[i] || defs_1.Constants.zero, v[i] || defs_1.Constants.zero));
}
function subPoly(u, v) {
    return addPoly(u, v.map(multiply_1.negate));
}
function reduceMod(u, m) {
    const w = u.slice();
    for (let d = w.length - 1; d >= 3; d--) {
        for (let i = 0; i < 3; i++) {
            w[d - 3 + i] = add_1.subtract(w[d - 3 + i], multiply_1.multiply(w[d], m[i]));
        }
    }
    while (w.length < 3) {
        w.push(defs_1.Constants.zero);
    }
    return w.slice(0, 3);
}
exports.reduceMod = reduceMod;
function mulMod(u, v, m) {
    const w = Array.from({ length: u.length + v.length - 1 }, () => defs_1.Constants.zero);
    u.forEach((x, i) => v.forEach((y, j) => (w[i + j] = add_1.add(w[i + j], multiply_1.multiply(x, y)))));
    return reduceMod(w, m);
}
exports.mulMod = mulMod;
function degreeOf(u) {
    let d = u.length - 1;
    while (d >= 0 && is_1.isZeroAtomOrTensor(u[d])) {
        d--;
    }
    return d;
}
// [quotient, remainder] of u by v
function divmodPoly(u, v) {
    const dv = degreeOf(v);
    const rem = u.slice();
    const quot = [defs_1.Constants.zero];
    for (let d = degreeOf(rem); d >= dv; d = degreeOf(rem)) {
        const t = multiply_1.divide(rem[d], v[dv]);
        quot[d - dv] = t;
        for (let i = 0; i <= dv; i++) {
            rem[d - dv + i] = add_1.subtract(rem[d - dv + i], multiply_1.multiply(t, v[i]));
        }
    }
    return [Array.from(quot, (t) => t || defs_1.Constants.zero), rem];
}
// the inverse of g modulo the irreducible monic cubic m, by Euclid
function invMod(g, m) {
    let [r0, r1] = [[...m.slice(0, 3), defs_1.Constants.one], g];
    let [s0, s1] = [[defs_1.Constants.zero], [defs_1.Constants.one]];
    while (degreeOf(r1) > 0) {
        const [quot, rem] = divmodPoly(r0, r1);
        [r0, r1] = [r1, rem];
        [s0, s1] = [s1, subPoly(s0, mulMod(quot, s1, m))];
    }
    // r1 is the nonzero constant gcd
    return reduceMod(s1.map((t) => multiply_1.divide(t, r1[0])), m);
}
exports.invMod = invMod;
function evalAt(u, r) {
    return eval_1.Eval(u.reduce((s, t, i) => add_1.add(s, multiply_1.multiply(t, power_1.power(r, bignum_1.integer(i)))), defs_1.Constants.zero));
}
exports.evalAt = evalAt;
// exp together with sinh or cosh: the hyperbolic functions in exp form
function hyperbolicToExp(F, X, depth) {
    const hasExp = findWhere(F, (p) => defs_1.ispower(p) && defs_1.cadr(p) === symbol_1.symbol(defs_1.E) && find_1.Find(defs_1.caddr(p), X));
    const hyp = findWhere(F, (p) => (isFn(p, defs_1.SINH) || isFn(p, defs_1.COSH)) && find_1.Find(defs_1.cadr(p), X));
    if (!hasExp || !hyp) {
        return undefined;
    }
    const u = defs_1.cadr(hyp);
    const plus = power_1.power(symbol_1.symbol(defs_1.E), u);
    const minus = power_1.power(symbol_1.symbol(defs_1.E), multiply_1.negate(u));
    const asExp = multiply_1.divide(isFn(hyp, defs_1.SINH) ? add_1.subtract(plus, minus) : add_1.add(plus, minus), bignum_1.integer(2));
    return tryIntegral(defs_1.doexpand(eval_1.Eval, subst_1.subst(F, hyp, asExp)), X, depth);
}
// 1/(a+b*cos(q)) and 1/(a+b*sin(q)), q linear in X, numbers a^2 > b^2:
//   cos: 2/s*arctan(sqrt((a-b)/(a+b))*tan(q/2)), s = sqrt(a^2-b^2)
//   sin: 2/s*arctan((a*tan(q/2)+b)/s)
// With a^2 < b^2 the half-angle substitution gives real logarithms.
// Tried before the table, whose entry for these is a complex logarithm.
function realTrigReciprocal(F, X, depth) {
    if (!defs_1.ispower(F) || !misc_1.equal(defs_1.caddr(F), defs_1.Constants.negOne)) {
        return undefined;
    }
    const S = defs_1.cadr(F);
    const t = findWhere(S, (p) => (isFn(p, defs_1.SIN) || isFn(p, defs_1.COS)) && find_1.Find(defs_1.cadr(p), X));
    if (!t) {
        return undefined;
    }
    const q = defs_1.cadr(t);
    const slopeQ = slope(q, X);
    const u = symbol_1.usr_symbol('integral_u');
    const Su = subst_1.subst(S, t, u);
    const b = derivative_1.derivative(Su, u);
    const a = eval_1.Eval(add_1.subtract(Su, multiply_1.multiply(b, u)));
    const [an, bn] = [float_1.zzfloat(a), float_1.zzfloat(b)];
    // a = 0 is 1/cos or 1/sin, a^2 = b^2 has a tan without a log: both in the table
    if (!slopeQ || !defs_1.isdouble(an) || !defs_1.isdouble(bn) || an.d === 0 || an.d * an.d === bn.d * bn.d) {
        return undefined;
    }
    if (an.d * an.d < bn.d * bn.d) {
        return weierstrass(F, X, depth);
    }
    if (an.d < 0) {
        const flipped = realTrigReciprocal(power_1.power(multiply_1.negate(S), defs_1.Constants.negOne), X, depth);
        return flipped && multiply_1.negate(flipped);
    }
    const s = power_1.power(add_1.subtract(power_1.power(a, bignum_1.integer(2)), power_1.power(b, bignum_1.integer(2))), bignum_1.rational(1, 2));
    const tanHalf = list_1.makeList(symbol_1.symbol(defs_1.TAN), multiply_1.divide(q, bignum_1.integer(2)));
    const inner = isFn(t, defs_1.COS)
        ? multiply_1.multiply(power_1.power(multiply_1.divide(add_1.subtract(a, b), add_1.add(a, b)), bignum_1.rational(1, 2)), tanHalf)
        : multiply_1.divide(add_1.add(multiply_1.multiply(a, tanHalf), b), s);
    return eval_1.Eval(multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), list_1.makeList(symbol_1.symbol(defs_1.ARCTAN), inner)), multiply_1.multiply(s, slopeQ)));
}
exports.realTrigReciprocal = realTrigReciprocal;
// (c2*X^2+c1*X+c0)^r with c1 != 0, r a root or a negative power: with
// u = X+c1/(2*c2) the quadratic is c2*u^2+c0-c1^2/(4*c2), a table form.
// For an integer r the table picks arctan or log by the sign of
// 4*c0*c2-c1^2 and takes an undecidable sign as met, so it is asked here;
// the entries for the roots ask for the sign of c2 themselves.
function completeSquare(F, X, depth) {
    const u = symbol_1.usr_symbol('integral_v');
    if (X === u) {
        return undefined; // two quadratics would be shifted to and fro
    }
    let k = [];
    const q = findWhere(F, (p) => {
        if (!defs_1.ispower(p) || !defs_1.isNumericAtom(defs_1.caddr(p)) || is_1.isposint(defs_1.caddr(p))) {
            return false;
        }
        if (!is_1.ispolyexpandedform(defs_1.cadr(p), X)) {
            return false;
        }
        k = coeff_1.coeff(defs_1.cadr(p), X);
        return k.length === 3 && !is_1.isZeroAtomOrTensor(k[1]);
    });
    if (!q) {
        return undefined;
    }
    const [c0, c1, c2] = k;
    const D = add_1.subtract(multiply_1.multiply(bignum_1.integer(4), multiply_1.multiply(c0, c2)), power_1.power(c1, bignum_1.integer(2)));
    if (is_1.isinteger(defs_1.caddr(q)) && assume_1.isPositive(D) !== true && assume_1.isNegative(D) !== true) {
        return undefined;
    }
    const h = multiply_1.divide(c1, multiply_1.multiply(bignum_1.integer(2), c2));
    const shifted = add_1.add(multiply_1.multiply(c2, power_1.power(u, bignum_1.integer(2))), add_1.subtract(c0, multiply_1.divide(power_1.power(c1, bignum_1.integer(2)), multiply_1.multiply(bignum_1.integer(4), c2))));
    const G = subst_1.subst(subst_1.subst(F, defs_1.cadr(q), shifted), X, add_1.subtract(u, h));
    const I = tryIntegral(defs_1.doexpand(eval_1.Eval, G), u, depth);
    // log(w) as it is, abs only in what integral() shows: defint needs log(w)
    // where the root is imaginary, log(abs(w)) has derivative Re(w'/w) there
    return I && eval_1.Eval(subst_1.subst(I, u, add_1.add(X, h)));
}
// A term c*log(w), c free of X and w with a root in it, becomes
// c*log(abs(w)): X+sqrt(X^2-4) is negative for X < -2, and
// d/dX log|w| = w'/w wherever w is real, so this is the same antiderivative
// for w > 0 and the real one for w < 0. realLogs of integral.ts asks for a
// provably real w, which a root of a quadratic with real roots is not.
// Only for the result integral() shows: where the root is imaginary,
// log(abs(w)) has derivative Re(w'/w), not w'/w, so defint takes the
// antiderivative without this.
function realRootLogs(F, X) {
    // roots of a polynomial only: the logs of sqrt(tan(X)) are positive as they are
    const isRoot = (p) => defs_1.ispower(p) &&
        defs_1.isrational(defs_1.caddr(p)) &&
        !is_1.isinteger(defs_1.caddr(p)) &&
        find_1.Find(defs_1.cadr(p), X) &&
        is_1.ispolyexpandedform(defs_1.cadr(p), X);
    const term = (t) => {
        const withX = factorsOf(t).filter((f) => find_1.Find(f, X));
        const L = withX[0];
        if (withX.length !== 1 || !isFn(L, defs_1.LOG) || !findWhere(defs_1.cadr(L), isRoot)) {
            return t;
        }
        // a provably real w is left to realLogs, which sees the simplified result
        const w = defs_1.cadr(L);
        // an argument with abs(X) in it has been made real by its table entry
        if (assume_1.isReal(w) === true || assume_1.isPositive(w) === true || find_1.Find(w, symbol_1.symbol(defs_1.ABS))) {
            return t;
        }
        // abs takes the numeric content out, 1/5*abs(...), and log(1/5) is a
        // constant of integration. abs is not idempotent (it may first turn the
        // sign and find the content only in that form), so the final Eval of
        // integral() would bring the constant back: repeat until it is stable.
        let v = w;
        for (let i = 0; i < 3; i++) {
            const A = abs_1.abs(isFn(v, defs_1.ABS) ? defs_1.cadr(v) : v);
            v = defs_1.ismultiply(A) ? partition_1.partition(A, X)[1] : A;
        }
        return multiply_1.multiply(product(factorsOf(t).filter((f) => f !== L)), log_1.logarithm(v));
    };
    return (defs_1.isadd(F) ? F.tail() : [F]).reduce((acc, t) => add_1.add(acc, term(t)), defs_1.Constants.zero);
}
exports.realRootLogs = realRootLogs;
// tan(q)^(1/2) and tan(q)^(-1/2), q linear in X: with u = sqrt(tan(q)) the
// integrand is 2*u^2/(1+u^4) or 2/(1+u^4), so with m = sqrt(2)*u the integral is
// +-(log(u^2-m+1)-log(u^2+m+1))/(2*sqrt(2)) + (arctan(m+1)+arctan(m-1))/sqrt(2).
// A positive constant c in (c*tan(q))^r comes out as c^r.
function sqrtTan(F, X) {
    const inverse = defs_1.ispower(F) && is_1.equalq(defs_1.caddr(F), -1, 2);
    if (!defs_1.ispower(F) || !(inverse || is_1.equalq(defs_1.caddr(F), 1, 2))) {
        return undefined;
    }
    const [c, tan] = defs_1.ismultiply(defs_1.cadr(F)) ? partition_1.partition(defs_1.cadr(F), X) : [defs_1.Constants.one, defs_1.cadr(F)];
    const a = isFn(tan, defs_1.TAN) && assume_1.isPositive(c) === true && slope(defs_1.cadr(tan), X);
    if (!a) {
        return undefined;
    }
    const r2 = power_1.power(bignum_1.integer(2), bignum_1.rational(1, 2));
    const m = multiply_1.multiply(r2, power_1.power(tan, bignum_1.rational(1, 2)));
    const t1 = add_1.add(tan, defs_1.Constants.one);
    // both arguments are positive: (u-1/sqrt(2))^2+1/2 and (u+1/sqrt(2))^2+1/2
    const log = add_1.subtract(list_1.makeList(symbol_1.symbol(defs_1.LOG), add_1.subtract(t1, m)), list_1.makeList(symbol_1.symbol(defs_1.LOG), add_1.add(t1, m)));
    const atan = add_1.add(list_1.makeList(symbol_1.symbol(defs_1.ARCTAN), add_1.add(m, defs_1.Constants.one)), list_1.makeList(symbol_1.symbol(defs_1.ARCTAN), add_1.subtract(m, defs_1.Constants.one)));
    const sum = add_1.add(multiply_1.divide(inverse ? multiply_1.negate(log) : log, multiply_1.multiply(bignum_1.integer(2), r2)), multiply_1.divide(atan, r2));
    return eval_1.Eval(multiply_1.divide(multiply_1.multiply(power_1.power(c, defs_1.caddr(F)), sum), a));
}
// the argument q of the first sin, cos or tan with X in it, if linear in X
function trigArgument(F, X) {
    const t = findWhere(F, (p) => (isFn(p, defs_1.SIN) || isFn(p, defs_1.COS) || isFn(p, defs_1.TAN)) && find_1.Find(defs_1.cadr(p), X));
    return t && slope(defs_1.cadr(t), X) ? defs_1.cadr(t) : undefined;
}
function substTrig(F, q, sin, cos, tan) {
    const at = (name) => list_1.makeList(symbol_1.symbol(name), q);
    return subst_1.subst(subst_1.subst(subst_1.subst(F, at(defs_1.SIN), sin), at(defs_1.COS), cos), at(defs_1.TAN), tan);
}
// rationalize() leaves the fractions inside a denominator: bottom-up, and
// unexpanded, or Eval distributes each numerator over its denominator again
function together(p) {
    return defs_1.iscons(p)
        ? rationalize_1.rationalize(defs_1.noexpand(eval_1.Eval, list_1.makeList(defs_1.car(p), ...p.tail().map(together))))
        : p;
}
exports.together = together;
const MAX_DEGREE = 8;
// N/D in lowest terms, undefined unless both are polynomials in u of a
// degree the partial fractions can take
function lowestTerms(N, D, u) {
    [N, D] = [N, D].map((p) => defs_1.doexpand(eval_1.Eval, p));
    const isPoly = (p) => !find_1.Find(p, u) || (is_1.ispolyexpandedform(p, u) && coeff_1.coeff(p, u).length <= MAX_DEGREE + 1);
    if (!isPoly(N) || !isPoly(D)) {
        return undefined;
    }
    const g = gcd_1.gcd(N, D);
    return find_1.Find(g, u) ? multiply_1.divide(quotient_1.divpoly(N, g, u), quotient_1.divpoly(D, g, u)) : multiply_1.divide(N, D);
}
// A rational function of tan(q), sin(q)^2, cos(q)^2 and sin(q)*cos(q) (it
// has the period pi), q linear in X: u = tan(q), sin = u*c, cos = c,
// c^2 = 1/(1+u^2), dX = du/(q'*(1+u^2)). Numerator and denominator are
// either both even or both odd in c; if odd, both are multiplied by c.
// sin(x)*tan(x), tan(x)/cos(x): tan next to sin or cos is written as
// sin/cos, which the table and the substitutions above integrate in short
// form. tan alone stays for the tan substitution.
function tanWithSinCos(F, X, depth) {
    const tan = findWhere(F, (p) => isFn(p, defs_1.TAN) && find_1.Find(defs_1.cadr(p), X));
    if (!tan || !findWhere(F, (p) => isFn(p, defs_1.SIN) || isFn(p, defs_1.COS))) {
        return;
    }
    const q = defs_1.cadr(tan);
    return tryIntegral(subst_1.subst(F, tan, multiply_1.divide(sin_1.sine(q), cos_1.cosine(q))), X, depth);
}
function tanSubstitution(F, X, depth) {
    const q = trigArgument(F, X);
    if (!q) {
        return undefined;
    }
    const u = symbol_1.usr_symbol('integral_t');
    const c = symbol_1.usr_symbol('integral_c');
    const G = together(substTrig(F, q, multiply_1.multiply(u, c), c, u));
    if (find_1.Find(G, X)) {
        return undefined;
    }
    const w = add_1.add(defs_1.Constants.one, power_1.power(u, bignum_1.integer(2)));
    const inU = (p) => defs_1.doexpand(eval_1.Eval, evenPowers(defs_1.doexpand(eval_1.Eval, p), c, power_1.power(w, defs_1.Constants.negOne)));
    let [N, D] = [numerator_1.numerator(G), denominator_1.denominator(G)].map(inU);
    if (find_1.Find(N, c) || find_1.Find(D, c)) {
        [N, D] = [numerator_1.numerator(G), denominator_1.denominator(G)].map((p) => inU(multiply_1.multiply(p, c)));
    }
    if (find_1.Find(N, c) || find_1.Find(D, c)) {
        return undefined;
    }
    const H = together(multiply_1.divide(N, multiply_1.multiply(D, multiply_1.multiply(slope(q, X), w))));
    const R = lowestTerms(numerator_1.numerator(H), denominator_1.denominator(H), u);
    const I = R && tryIntegral(R, u, depth);
    return I && backSubstitute(I, u, list_1.makeList(symbol_1.symbol(defs_1.TAN), q), q);
}
// sin(2*x)/cos(x): all angles as multiples of one
function multipleAngles(F, X, depth) {
    const q = trigArgument(F, X);
    const G = q && trigexpand_1.trigexpand(F);
    return G && !misc_1.equal(F, G) ? tryIntegral(G, X, depth) : undefined;
}
// Any rational function of sin(q), cos(q), tan(q), q linear in X:
// t = tan(q/2), sin = 2*t/(1+t^2), cos = (1-t^2)/(1+t^2), dX = 2*dt/(q'*(1+t^2))
function weierstrass(F, X, depth) {
    const q = trigArgument(F, X);
    if (!q) {
        return undefined;
    }
    const t = symbol_1.usr_symbol('integral_t');
    const t2 = power_1.power(t, bignum_1.integer(2));
    const w = add_1.add(defs_1.Constants.one, t2);
    const sin = multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), t), w);
    const tan = multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), t), add_1.subtract(defs_1.Constants.one, t2));
    const G = substTrig(F, q, sin, multiply_1.divide(add_1.subtract(defs_1.Constants.one, t2), w), tan);
    if (find_1.Find(G, X)) {
        return undefined;
    }
    const H = together(multiply_1.divide(multiply_1.multiply(bignum_1.integer(2), G), multiply_1.multiply(slope(q, X), w)));
    const R = lowestTerms(numerator_1.numerator(H), denominator_1.denominator(H), t);
    const I = R && tryIntegral(R, t, depth);
    const half = multiply_1.divide(q, bignum_1.integer(2));
    return I && backSubstitute(I, t, list_1.makeList(symbol_1.symbol(defs_1.TAN), half), half);
}
// u = tan(angle) again: arctan(u) is the angle itself (up to a constant on
// each interval between the poles), and every log gets a readable argument
function backSubstitute(I, u, tan, angle) {
    return eval_1.Eval(subst_1.subst(subst_1.subst(realTerms(I, u), list_1.makeList(symbol_1.symbol(defs_1.ARCTAN), u), angle), u, tan));
}
// every log and arctanh in the sum I as logs of absolute values
function realTerms(I, u) {
    const terms = defs_1.isadd(I) ? I.tail() : [I];
    return terms
        .filter((term) => find_1.Find(term, u))
        .reduce((acc, term) => add_1.add(acc, splitLog(term, u)), defs_1.Constants.zero);
}
exports.realTerms = realTerms;
// c*log(N/D) = c*log|N| - c*log|D| up to a constant, where N and D lose
// their numeric content; c*arctanh(w) = c/2*log((1+w)/(1-w)) is only real
// for |w| < 1, the logs of the absolute values everywhere
function splitLog(term, u) {
    const fs = factorsOf(term);
    const withU = fs.filter((f) => find_1.Find(f, u));
    const L = withU[0];
    if (withU.length !== 1 || !(isFn(L, defs_1.LOG) || isFn(L, defs_1.ARCTANH))) {
        return term;
    }
    let c = product(fs.filter((f) => f !== L));
    let w = defs_1.cadr(L);
    if (isFn(L, defs_1.ARCTANH)) {
        c = multiply_1.divide(c, bignum_1.integer(2));
        w = multiply_1.divide(add_1.add(defs_1.Constants.one, w), add_1.subtract(defs_1.Constants.one, w));
    }
    w = together(w);
    const part = (p) => {
        p = primitivePart(isFn(p, defs_1.ABS) ? defs_1.cadr(p) : p, u);
        return !find_1.Find(p, u) ? defs_1.Constants.zero : log_1.logarithm(assume_1.isPositive(p) === true ? p : abs_1.abs(p));
    };
    return multiply_1.multiply(c, add_1.subtract(part(numerator_1.numerator(w)), part(denominator_1.denominator(w))));
}
// 6*u+2 becomes 3*u+1, sqrt(2)*u-2 becomes u-sqrt(2), -u+2 becomes u-2
function primitivePart(p, u) {
    if (!find_1.Find(p, u) || !is_1.ispolyexpandedform(p, u)) {
        return p;
    }
    const k = coeff_1.coeff(p, u);
    const lead = k[k.length - 1];
    let g = k.every((n) => defs_1.isrational(n)) ? k.reduce(gcd_1.gcd) : lead;
    if (is_1.isnegativeterm(lead) !== is_1.isnegativeterm(g)) {
        g = multiply_1.negate(g);
    }
    return defs_1.doexpand(eval_1.Eval, multiply_1.divide(p, g));
}
// tan(u)^2 = 1/cos(u)^2 - 1
function tanSquared(F, X, depth) {
    const t = findWhere(F, (p) => defs_1.ispower(p) && isFn(defs_1.cadr(p), defs_1.TAN) && misc_1.equal(defs_1.caddr(p), bignum_1.integer(2)));
    if (!t) {
        return undefined;
    }
    const u = defs_1.cadr(defs_1.cadr(t));
    const G = eval_1.Eval(subst_1.subst(F, t, add_1.subtract(power_1.power(list_1.makeList(symbol_1.symbol(defs_1.COS), u), bignum_1.integer(-2)), defs_1.Constants.one)));
    return tryIntegral(G, X, depth);
}
function findWhere(p, pred) {
    if (!defs_1.iscons(p)) {
        return undefined;
    }
    if (pred(p)) {
        return p;
    }
    for (const el of p.tail()) {
        const found = findWhere(el, pred);
        if (found) {
            return found;
        }
    }
    return undefined;
}
exports.findWhere = findWhere;
// F = h(g(X))*g'(X): integral of h(u) at u = g. g runs over the
// subexpressions of F containing X, plus sin(X) and cos(X) for odd trig
// powers, where the even powers of the other function become 1-u^2.
function bySubstitution(F, X, depth) {
    const u = symbol_1.usr_symbol('integral_u');
    const bound = boundVariables(F);
    for (const g of candidates(F, X)) {
        // u = t*x in d(f(t*x),x) would hide that f depends on x
        if (bound.some((v) => v !== X && find_1.Find(g, v))) {
            continue;
        }
        const dg = derivative_1.derivative(g, X);
        if (is_1.isZeroAtomOrTensor(dg)) {
            continue;
        }
        const ratio = eval_1.Eval(multiply_1.divide(F, dg));
        let h = subst_1.subst(ratio, g, u);
        if (defs_1.ispower(g) && defs_1.cadr(g) === symbol_1.symbol(defs_1.E)) {
            // 1/exp(p) is kept as exp(-p)
            h = subst_1.subst(h, power_1.power(symbol_1.symbol(defs_1.E), multiply_1.negate(defs_1.caddr(g))), power_1.power(u, defs_1.Constants.negOne));
        }
        if (find_1.Find(h, X) && defs_1.isadd(ratio)) {
            // expanded, arctan(x)/(x^2+1) over 1/(x^2+1) does not cancel
            h = subst_1.subst(defs_1.noexpand(multiply_1.divide, F, dg), g, u);
        }
        if (find_1.Find(h, X) && isFn(g, defs_1.SIN)) {
            h = evenPowers(h, list_1.makeList(symbol_1.symbol(defs_1.COS), X), oneMinusSquare(u));
        }
        else if (find_1.Find(h, X) && isFn(g, defs_1.COS)) {
            h = evenPowers(h, list_1.makeList(symbol_1.symbol(defs_1.SIN), X), oneMinusSquare(u));
        }
        if (find_1.Find(h, X)) {
            continue;
        }
        const I = tryIntegral(eval_1.Eval(h), u, depth);
        if (I !== undefined) {
            return subst_1.subst(I, u, g);
        }
    }
    return undefined;
}
function boundVariables(p) {
    if (!defs_1.iscons(p)) {
        return [];
    }
    const inner = p.tail().reduce((acc, q) => acc.concat(boundVariables(q)), []);
    if (defs_1.car(p) === symbol_1.symbol(defs_1.DEFINT)) {
        return inner.concat(p.tail().filter((_, i) => i % 3 === 1));
    }
    return [defs_1.AT, defs_1.DERIVATIVE, defs_1.INTEGRAL, defs_1.PRODUCT, defs_1.SUM].some((n) => isFn(p, n)) ? inner.concat(defs_1.caddr(p)) : inner;
}
function candidates(F, X) {
    const acc = [];
    const walk = (p, root) => {
        if (!defs_1.iscons(p) || !find_1.Find(p, X)) {
            return;
        }
        if (!root && !acc.some((q) => misc_1.equal(q, p))) {
            acc.push(p);
        }
        p.tail().forEach((el) => walk(el, false));
    };
    walk(F, true);
    if (find_1.Find(F, symbol_1.symbol(defs_1.SIN)) || find_1.Find(F, symbol_1.symbol(defs_1.COS))) {
        for (const fn of [defs_1.SIN, defs_1.COS]) {
            const t = list_1.makeList(symbol_1.symbol(fn), X);
            if (!acc.some((q) => misc_1.equal(q, t))) {
                acc.push(t);
            }
        }
    }
    return acc;
}
function oneMinusSquare(u) {
    return add_1.subtract(defs_1.Constants.one, power_1.power(u, bignum_1.integer(2)));
}
// fn^(2k) becomes square^k
function evenPowers(p, fn, square) {
    if (!defs_1.iscons(p)) {
        return p;
    }
    if (defs_1.ispower(p) && misc_1.equal(defs_1.cadr(p), fn) && is_1.iseveninteger(defs_1.caddr(p))) {
        return power_1.power(square, multiply_1.divide(defs_1.caddr(p), bignum_1.integer(2)));
    }
    return list_1.makeList(...p.map((el) => evenPowers(el, fn, square)));
}
// Integration by parts, u chosen by LIATE: a log, inverse trig or erf
// factor, else a power of X against the rest (exp, trig, ...). With u = X^n
// the smallest power that makes the rest integrable is taken, so that
// x^2*exp(-x^2) becomes x times x*exp(-x^2).
function byParts(F, X, depth) {
    const fs = factorsOf(F).filter((f) => find_1.Find(f, X));
    const isL = (f) => [defs_1.LOG, defs_1.ARCSIN, defs_1.ARCCOS, defs_1.ARCTAN, defs_1.ARCSINH, defs_1.ARCCOSH, defs_1.ARCTANH, defs_1.ERF].some((n) => isFn(f, n)) ||
        (defs_1.ispower(f) && isL(defs_1.cadr(f)) && is_1.isposint(defs_1.caddr(f)));
    const L = fs.filter(isL);
    const rest = fs.filter((f) => !isL(f));
    if (L.length === 1) {
        return parts(L[0], product(rest), X, depth);
    }
    if (L.length > 0) {
        return undefined;
    }
    const P = fs.filter((f) => is_1.ispolyexpandedform(f, X));
    const others = fs.filter((f) => !is_1.ispolyexpandedform(f, X));
    if (P.length === 0 || others.length === 0) {
        return undefined;
    }
    const n = coeff_1.coeff(product(P), X).length - 1;
    for (let k = 1; k <= n; k++) {
        const r = parts(power_1.power(X, bignum_1.integer(k)), multiply_1.multiply(multiply_1.divide(product(P), power_1.power(X, bignum_1.integer(k))), product(others)), X, depth);
        if (r !== undefined) {
            return r;
        }
    }
    return undefined;
}
function product(fs) {
    return fs.reduce(multiply_1.multiply, defs_1.Constants.one);
}
exports.product = product;
// u*v - integral(v*u')
function parts(u, dv, X, depth) {
    const v = tryIntegral(dv, X, depth);
    if (v === undefined) {
        return undefined;
    }
    const rest = eval_1.Eval(multiply_1.multiply(v, derivative_1.derivative(u, X)));
    // log(X+sqrt(X^2+1)) has the derivative 1/sqrt(X^2+1) only when simplified
    const J = tryIntegral(rest, X, depth) || tryIntegral(simplify_1.simplify(rest), X, depth);
    return J === undefined ? undefined : add_1.subtract(multiply_1.multiply(u, v), J);
}
