"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.coefficients = exports.taylor = exports.Eval_taylor = void 0;
const defs_1 = require("../runtime/defs");
const run_1 = require("../runtime/run");
const find_1 = require("../runtime/find");
const symbol_1 = require("../runtime/symbol");
const add_1 = require("./add");
const assume_1 = require("./assume");
const at_1 = require("./at");
const bignum_1 = require("./bignum");
const derivative_1 = require("./derivative");
const eval_1 = require("./eval");
const factorial_1 = require("./factorial");
const float_1 = require("./float");
const guess_1 = require("./guess");
const fourier_1 = require("./fourier");
const is_1 = require("./is");
const denominator_1 = require("./denominator");
const numerator_1 = require("./numerator");
const piecewise_1 = require("./piecewise");
const power_1 = require("./power");
const limit_1 = require("./limit");
const list_1 = require("./list");
const mod_1 = require("./mod");
const root_series_1 = require("./root_series");
const multiply_1 = require("./multiply");
const simplify_1 = require("./simplify");
const subst_1 = require("./subst");
const misc_1 = require("./misc");
// taylor(F, X, N, A): Taylor polynomial of F in X of degree N at A
function Eval_taylor(p1) {
    misc_1.checkArgCount(p1, 1, 4);
    return at_1.evalAtValue(at_1.evalRest(p1), evalTaylor);
}
exports.Eval_taylor = Eval_taylor;
function evalTaylor(p1) {
    // 1st arg
    p1 = defs_1.cdr(p1);
    const F = eval_1.Eval(defs_1.car(p1));
    // 2nd arg
    p1 = defs_1.cdr(p1);
    let p2 = eval_1.Eval(defs_1.car(p1));
    const X = p2 === symbol_1.symbol(defs_1.NIL) ? guess_1.guess(F) : p2;
    // 3rd arg
    p1 = defs_1.cdr(p1);
    p2 = eval_1.Eval(defs_1.car(p1));
    const N = p2 === symbol_1.symbol(defs_1.NIL) ? bignum_1.integer(24) : p2; // 24: default number of terms
    // 4th arg
    p1 = defs_1.cdr(p1);
    p2 = eval_1.Eval(defs_1.car(p1));
    const A = p2 === symbol_1.symbol(defs_1.NIL) ? defs_1.Constants.zero : p2; // 0: default expansion point
    return taylor(mod_1.modAsFloor(F, X), X, N, A);
}
function taylor(F, X, N, A) {
    const k = bignum_1.nativeInt(N);
    if (isNaN(k)) {
        return list_1.makeList(symbol_1.symbol(defs_1.TAYLOR), F, X, N, A);
    }
    // roots and abs: the series of both sides must be the same
    const bySides = (count) => {
        const Gs = [1, -1].map((side) => root_series_1.rootsAsSeries(F, X, A, count, side));
        const Ts = Gs.map((G) => seriesAt(G, X, k, A));
        if (Ts.some(root_series_1.hasRootRest)) {
            return undefined;
        }
        return is_1.isZeroAtomOrTensor(simplify_1.simplify(add_1.subtract(Ts[0], Ts[1])))
            ? Ts[0]
            : run_1.stop('taylor: the function has no Taylor series there');
    };
    if (root_series_1.hasRootRest(root_series_1.rootsAsSeries(F, X, A, 0, 1))) {
        // a pole beside the root costs terms of its series
        const T = bySides(k) || bySides(k + 6) || bySides(k + 12);
        if (T) {
            return T;
        }
    }
    try {
        return seriesAt(F, X, k, A);
    }
    catch (e) {
        // cos(abs(x))
        if (find_1.Find(F, symbol_1.symbol(defs_1.ABS)) && !misc_1.equal(root_series_1.rootsAsSeries(F, X, A, 0, 1), F)) {
            return bySides(0) || run_1.stop('taylor: the function has no Taylor series there');
        }
        throw e;
    }
}
exports.taylor = taylor;
function seriesAt(F, X, k, A) {
    // the branches of a piecewise must agree at A, derivative by derivative
    const hasCases = piecewise_1.hasPiecewise(F) || (piecewise_1.hasExtremum(F, X) && defs_1.isdouble(float_1.zzfloat(subst_1.subst(F, X, A))));
    const byLimit = hasCases && defs_1.isdouble(float_1.zzfloat(A));
    try {
        return regularTaylor(F, X, k, A, (f) => (byLimit ? finiteLimit(f, X, A) : eval_1.Eval(subst_1.subst(f, X, A))));
    }
    catch (e) {
        // not analytic at A: a removable singularity or a pole still has a
        // (Laurent) series, from dividing numerator and denominator series
        // these have a logarithm there, no series
        const hasLog = [symbol_1.usr_symbol('Ei'), symbol_1.usr_symbol('Ci'), symbol_1.symbol(defs_1.BESSELY), symbol_1.usr_symbol(defs_1.BESSELK)].some((f) => find_1.Find(F, f));
        const q = quotientSeries(hasLog ? F : limit_1.regularizePoles(F, X, A), X, k, A);
        if (q !== undefined) {
            return q;
        }
        // Si(x), cos(sqrt(x)): analytic, but the derivatives are quotients 0/0
        try {
            return regularTaylor(F, X, k, A, (f) => finiteLimit(f, X, A), derivative_1.regularDerivative);
        }
        catch (_) {
            if (hasSymbolicOrder(F, X)) {
                run_1.stop('taylor: the order of a Bessel function must be a number');
            }
            throw e;
        }
    }
}
// besselj(n,x) and besseli(n,x) start with x^n
function hasSymbolicOrder(p, X) {
    return (defs_1.iscons(p) &&
        find_1.Find(p, X) &&
        (([symbol_1.symbol(defs_1.BESSELJ), symbol_1.symbol(defs_1.BESSELY), symbol_1.usr_symbol(defs_1.BESSELI), symbol_1.usr_symbol(defs_1.BESSELK)].includes(defs_1.car(p)) && assume_1.hasSymbol(defs_1.cadr(p))) ||
            p.tail().some((q) => hasSymbolicOrder(q, X))));
}
function finiteLimit(F, X, A) {
    const L = limit_1.limit(F, X, A, [1, -1]);
    return find_1.Find(L, symbol_1.symbol(defs_1.INF)) || find_1.Find(L, symbol_1.symbol(defs_1.LIMIT)) ? run_1.stop('taylor: no finite limit') : L;
}
// log(0) stays symbolic, and sgn has the value 0 at its jump: only the next
// derivative, the impulse dirac(0), shows that abs(x) has no derivative at 0
function regularValue(value) {
    if ([defs_1.DIRAC, defs_1.LOG].some((f) => find_1.Find(value, list_1.makeList(symbol_1.symbol(f), defs_1.Constants.zero)))) {
        run_1.stop('taylor: the function has no Taylor series there');
    }
    return value;
}
const mayJump = (F) => !!find_1.Find(F, symbol_1.symbol(defs_1.SGN)) || !!find_1.Find(F, symbol_1.symbol(defs_1.ABS));
function regularTaylor(F, X, k, A, valueAtA, derive = derivative_1.derivative) {
    let p5 = defs_1.Constants.one;
    // floor(x) at 1, round(x) at 1/2
    const jumps = fourier_1.steps(F, X).map((p) => {
        const u = eval_1.Eval(subst_1.subst(defs_1.cadr(p), X, A));
        return is_1.isinteger(defs_1.car(p) === symbol_1.symbol(defs_1.ROUND) ? add_1.add(u, bignum_1.rational(1, 2)) : u);
    });
    if (k > 0 && jumps.includes(true)) {
        run_1.stop('taylor: the function has no Taylor series there');
    }
    let temp = regularValue(valueAtA(F)); // F: f(a)
    for (let i = 1; i <= k; i++) {
        F = derive(F, X); // F: f = f'
        if (is_1.isZeroAtomOrTensor(F)) {
            break;
        }
        // c = c * (x - a)
        p5 = multiply_1.multiply(p5, add_1.subtract(X, A));
        const arg1a = regularValue(valueAtA(F)); // F: f(a)
        temp = add_1.add(temp, multiply_1.divide(multiply_1.multiply(arg1a, p5), factorial_1.factorial(bignum_1.integer(i))));
    }
    if (k > 0 && mayJump(F)) {
        regularValue(valueAtA(derive(F, X)));
    }
    return temp;
}
// the Taylor coefficients of F at A, one per call
function coefficients(F, X, A) {
    let i = 0;
    return () => {
        const c = multiply_1.divide(regularValue(eval_1.Eval(subst_1.subst(F, X, A))), factorial_1.factorial(bignum_1.integer(i)));
        F = derivative_1.regularDerivative(F, X);
        i++;
        return c;
    };
}
exports.coefficients = coefficients;
// F = num/den with num = (X-A)^n0 * (n_0 + n_1 (X-A) + ...) and the same for
// den with d0: the quotient series q_j = (n_j - sum_{i=1..j} d_i q_(j-i)) / d_0
// times (X-A)^(n0-d0), up to the power k. undefined when F is no quotient or
// a series does not start within MAX_ORDER terms.
const MAX_ORDER = 12;
function quotientSeries(F, X, k, A) {
    const den = denominator_1.denominator(F);
    if (is_1.isone(den)) {
        return undefined;
    }
    let nextN;
    let nextD;
    let n;
    let d;
    let n0 = 0;
    let d0 = 0;
    try {
        nextN = coefficients(numerator_1.numerator(F), X, A);
        nextD = coefficients(den, X, A);
        n = [nextN()];
        d = [nextD()];
        for (; is_1.isZeroAtomOrTensor(n[0]); n0++) {
            if (n0 === MAX_ORDER) {
                return undefined;
            }
            n = [nextN()];
        }
        for (; is_1.isZeroAtomOrTensor(d[0]); d0++) {
            if (d0 === MAX_ORDER) {
                return undefined;
            }
            d = [nextD()];
        }
        const shift = n0 - d0;
        const q = [];
        let result = defs_1.Constants.zero;
        let pow = defs_1.Constants.one; // (X-A)^j, expanded like regularTaylor does
        for (let j = 0; j + shift <= k; j++) {
            if (j > 0) {
                n.push(nextN());
                d.push(nextD());
                pow = multiply_1.multiply(pow, add_1.subtract(X, A));
            }
            let c = n[j];
            for (let i = 1; i <= j; i++) {
                c = add_1.subtract(c, multiply_1.multiply(d[i], q[j - i]));
            }
            q.push(multiply_1.divide(c, d[0]));
            const e = j + shift;
            const term = e >= 0
                ? multiply_1.multiply(q[j], e === j ? pow : power_1.power(add_1.subtract(X, A), bignum_1.integer(e)))
                : multiply_1.multiply(q[j], power_1.power(add_1.subtract(X, A), bignum_1.integer(e)));
            result = add_1.add(result, e >= 0 && e !== j ? eval_1.Eval(term) : term);
        }
        if (mayJump(F)) {
            nextN();
            nextD();
        }
        return result;
    }
    catch (e) {
        return undefined;
    }
}
