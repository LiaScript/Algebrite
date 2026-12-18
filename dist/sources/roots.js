"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.rootsList = exports.roots = exports.keepAssumedRoots = exports.Eval_roots = exports.decimalsToFractions = exports.withDecimals = exports.normalizeEquation = exports.equationToExpr = void 0;
const big_integer_1 = __importDefault(require("big-integer"));
const alloc_1 = require("../runtime/alloc");
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const misc_1 = require("../sources/misc");
const abs_1 = require("./abs");
const at_1 = require("./at");
const assume_1 = require("./assume");
const add_1 = require("./add");
const bignum_1 = require("./bignum");
const coeff_1 = require("./coeff");
const cos_1 = require("./cos");
const eval_1 = require("./eval");
const float_1 = require("./float");
const factorpoly_1 = require("./factorpoly");
const guess_1 = require("./guess");
const list_1 = require("./list");
const is_1 = require("./is");
const multiply_1 = require("./multiply");
const power_1 = require("./power");
const scan_1 = require("./scan");
const simplify_1 = require("./simplify");
const log = {
    debug: (str) => {
        if (defs_1.DEBUG) {
            console.log(str);
        }
    },
};
const flatten = (arr) => [].concat(...arr);
// Normalizes a call expression of the form `f(expr, x)` or `f(lhs == rhs, x)`
// into a [POLY1, X1] pair where POLY1 is `lhs - rhs` (or the bare expr) and
// X1 is the given variable, or a guessed one if omitted. Shared by roots()
// and solve(), which both solve POLY1 == 0 for X1, just via different means.
// A = B / A == B -> A - B (evaluated), anything else is just evaluated.
// The unevaluated SETQ must be caught here: Eval would treat x+y=3 as an
// assignment/function definition.
function equationToExpr(e) {
    if (defs_1.car(e) !== symbol_1.symbol(defs_1.SETQ) && defs_1.car(e) !== symbol_1.symbol(defs_1.TESTEQ)) {
        e = eval_1.Eval(e);
    }
    if (defs_1.car(e) === symbol_1.symbol(defs_1.SETQ) || defs_1.car(e) === symbol_1.symbol(defs_1.TESTEQ)) {
        return add_1.subtract(eval_1.Eval(defs_1.cadr(e)), eval_1.Eval(defs_1.caddr(e)));
    }
    return e;
}
exports.equationToExpr = equationToExpr;
function normalizeEquation(callExpr) {
    const POLY1 = equationToExpr(defs_1.cadr(callExpr));
    // 2nd arg, x
    const X = eval_1.Eval(defs_1.caddr(callExpr));
    const X1 = X === symbol_1.symbol(defs_1.NIL) ? guess_1.guess(POLY1) : X;
    return [POLY1, X1];
}
exports.normalizeEquation = normalizeEquation;
// solve and roots with decimal numbers in the equation: 0.5 is taken as 1/2,
// the exact algorithm runs and its result is converted back. The numbers may
// also come out of variables and functions, so each side is evaluated here;
// not the equation itself, x+y=3 would define a function.
function withDecimals(f) {
    return (p1) => {
        let found = false;
        const exact = (p) => {
            found = found || hasDouble(p);
            return decimalsToFractions(p);
        };
        const relations = [defs_1.SETQ, defs_1.TESTEQ, defs_1.TESTLT, defs_1.TESTLE, defs_1.TESTGT, defs_1.TESTGE];
        const sides = (p) => {
            if (defs_1.istensor(p)) {
                return p.ndim === 1 ? scan_1.build_tensor(p.elem.map(sides)) : p;
            }
            if (defs_1.iscons(p) && relations.some((op) => defs_1.car(p) === symbol_1.symbol(op))) {
                return list_1.makeList(defs_1.car(p), ...p.tail().map((q) => exact(eval_1.Eval(q))));
            }
            // a name may stand for an equation or a list of them
            const value = eval_1.Eval(p);
            return defs_1.issymbol(p) && value !== p ? sides(value) : exact(value);
        };
        const equation = sides(exact(defs_1.cadr(p1)));
        if (!found) {
            return f(p1);
        }
        return float_1.zzfloat(f(list_1.makeList(defs_1.car(p1), equation, ...p1.tail().slice(1))));
    };
}
exports.withDecimals = withDecimals;
// isfloating() does not look into lists
function hasDouble(p) {
    return (defs_1.isdouble(p) ||
        (defs_1.istensor(p) && p.elem.some(hasDouble)) ||
        (defs_1.iscons(p) && [...p].some(hasDouble)));
}
// p with fractions in place of its decimal numbers, 0.5*x is 1/2*x
function decimalsToFractions(p) {
    if (defs_1.isdouble(p)) {
        return Number.isFinite(p.d) ? decimalToRational(p.d) : p;
    }
    if (defs_1.istensor(p)) {
        return p.ndim === 1 ? scan_1.build_tensor(p.elem.map(decimalsToFractions)) : p;
    }
    return defs_1.iscons(p) ? list_1.makeList(...[...p].map(decimalsToFractions)) : p;
}
exports.decimalsToFractions = decimalsToFractions;
// The decimal number that d is printed as, without the rounding error of
// 0.1+0.2 = 0.30000000000000004.
function decimalToRational(d) {
    const short = Number(d.toPrecision(14));
    const clean = Math.abs(short - d) <= 5e-16 * Math.abs(d) ? short : d;
    const [mantissa, exponent] = clean.toExponential().split('e');
    const [whole, digits = ''] = mantissa.split('.');
    const shift = Number(exponent) - digits.length;
    const a = big_integer_1.default(whole + digits).multiply(big_integer_1.default(10).pow(Math.max(shift, 0)));
    const b = big_integer_1.default(10).pow(Math.max(-shift, 0));
    const g = big_integer_1.default.gcd(a, b);
    return bignum_1.rational(a.divide(g), b.divide(g));
}
function Eval_roots(p1) {
    return at_1.evalFree(p1, (p) => float_1.evalExactly(withDecimals(evalRoots), p));
}
exports.Eval_roots = Eval_roots;
function evalRoots(POLY) {
    const [POLY1, X1] = normalizeEquation(POLY);
    if (!is_1.ispolyexpandedform(POLY1, X1)) {
        run_1.stop('roots: 1st argument is not a polynomial in the variable ' + X1);
    }
    return keepAssumedRoots(roots(POLY1, X1), X1, 'roots');
}
// Drops the roots known to violate the assumptions about x. What is left
// has the shape roots() gives: a lone root bare, several as a list, none
// is a stop, as for a polynomial roots() can't solve.
function keepAssumedRoots(result, x, fn) {
    const all = defs_1.istensor(result) ? result.tensor.elem : [result];
    const kept = all.filter((r) => !assume_1.violatesAssumptions(r, x));
    if (kept.length === all.length) {
        return result;
    }
    if (kept.length === 0) {
        run_1.stop(`${fn}: no solution satisfies the assumptions about ${x}`);
    }
    return kept.length === 1 ? kept[0] : scan_1.build_tensor(kept);
}
exports.keepAssumedRoots = keepAssumedRoots;
function hasImaginaryCoeff(k) {
    return k.some((c) => is_1.iscomplexnumber(c));
}
// k[0]      Coefficient of x^0
// k[n-1]    Coefficient of x^(n-1)
function isSimpleRoot(k) {
    if (k.length <= 2) {
        return false;
    }
    if (is_1.isZeroAtomOrTensor(k[0])) {
        return false;
    }
    return k.slice(1, k.length - 1).every((el) => is_1.isZeroAtomOrTensor(el));
}
// coefficients divided by the leading one, which becomes exactly 1:
// divide() of a sum by itself expands to 1/(a+b)*a+1/(a+b)*b instead
function normalisedCoeff(poly, x) {
    const miniStack = coeff_1.coeff(poly, x);
    const divideBy = miniStack[miniStack.length - 1];
    return miniStack.map((item, i) => i === miniStack.length - 1 ? defs_1.Constants.one : multiply_1.divide(item, divideBy));
}
function roots(POLY, X) {
    // the simplification of nested radicals uses "roots", which in turn uses
    // simplification of nested radicals. Usually there is no problem, one level
    // of recursion does the job. Beyond that, we probably got stuck in a
    // strange case of infinite recursion, so bail out and return NIL.
    if (defs_1.defs.recursionLevelNestedRadicalsRemoval > 1) {
        return symbol_1.symbol(defs_1.NIL);
    }
    log.debug(`checking if ${POLY} is a case of simple roots`);
    const k = normalisedCoeff(POLY, X);
    const results = [];
    if (isSimpleRoot(k)) {
        log.debug(`yes, ${k[k.length - 1]} is a case of simple roots`);
        const kn = k.length;
        const lastCoeff = k[0];
        const leadingCoeff = k.pop();
        const simpleRoots = getSimpleRoots(kn, leadingCoeff, lastCoeff);
        results.push(...simpleRoots);
    }
    else {
        const roots = roots2(POLY, X);
        results.push(...roots);
    }
    const n = results.length;
    if (n === 0) {
        run_1.stop('roots: the polynomial is not factorable, try nroots');
    }
    if (n === 1) {
        return results[0];
    }
    misc_1.sort(results);
    // the trigonometric roots of a cubic read best by ascending value; any
    // other list keeps the term order it always had
    const values = results.map((r) => float_1.zzfloat(r));
    if (results.some((r) => find_1.Find(r, symbol_1.symbol(defs_1.COS))) && values.every(defs_1.isdouble)) {
        const value = new Map(results.map((r, i) => [r, values[i].d]));
        results.sort((a, b) => value.get(a) - value.get(b));
    }
    const tensor = alloc_1.alloc_tensor(n);
    tensor.tensor.ndim = 1;
    tensor.tensor.dim[0] = n;
    for (let i = 0; i < n; i++) {
        tensor.tensor.elem[i] = results[i];
    }
    return tensor;
}
exports.roots = roots;
// roots() returns a lone root bare instead of as a one element list,
// e.g. for the repeated root of the resolvent of (x^2+2)^2
function rootsList(poly, x) {
    const r = roots(poly, x);
    return defs_1.istensor(r) ? r.tensor.elem : [r];
}
exports.rootsList = rootsList;
// ok to generate these roots take a look at their form
// in the case of even and odd exponents here:
// http://www.wolframalpha.com/input/?i=roots+x%5E14+%2B+1
// http://www.wolframalpha.com/input/?i=roots+ax%5E14+%2B+b
// http://www.wolframalpha.com/input/?i=roots+x%5E15+%2B+1
// http://www.wolframalpha.com/input/?i=roots+a*x%5E15+%2B+b
// leadingCoeff    Coefficient of x^0
// lastCoeff       Coefficient of x^(n-1)
function getSimpleRoots(n, leadingCoeff, lastCoeff) {
    log.debug('getSimpleRoots');
    n = n - 1;
    // x^n = m for a negative-looking constant term -m: m^(1/n) times the
    // n-th roots of unity, so x^2 = a gives +-a^(1/2), not +-i*(-a)^(1/2)
    if (is_1.isnegativeterm(lastCoeff)) {
        const root = multiply_1.divide(power_1.power(multiply_1.negate(lastCoeff), bignum_1.rational(1, n)), power_1.power(leadingCoeff, bignum_1.rational(1, n)));
        const unity = (k) => power_1.power(defs_1.Constants.negOne, bignum_1.rational(2 * k, n));
        const found = [];
        for (let k = 0; k < (n % 2 === 0 ? n / 2 : n); k++) {
            const r = multiply_1.multiply(root, unity(k));
            found.push(r);
            if (n % 2 === 0) {
                found.push(multiply_1.negate(r));
            }
        }
        return found;
    }
    const commonPart = multiply_1.divide(power_1.power(lastCoeff, bignum_1.rational(1, n)), power_1.power(leadingCoeff, bignum_1.rational(1, n)));
    const results = [];
    if (n % 2 === 0) {
        for (let i = 1; i <= n; i += 2) {
            const aSol = multiply_1.multiply(commonPart, power_1.power(defs_1.Constants.negOne, bignum_1.rational(i, n)));
            results.push(aSol);
            results.push(multiply_1.negate(aSol));
        }
        return results;
    }
    for (let i = 1; i <= n; i++) {
        let sol = multiply_1.multiply(commonPart, power_1.power(defs_1.Constants.negOne, bignum_1.rational(i, n)));
        if (i % 2 === 0) {
            sol = multiply_1.negate(sol);
        }
        results.push(sol);
    }
    return results;
}
function roots2(POLY, X) {
    const k = normalisedCoeff(POLY, X);
    if (!hasImaginaryCoeff(k)) {
        POLY = factorpoly_1.factorpoly(POLY, X);
    }
    if (defs_1.ismultiply(POLY)) {
        // scan through all the factors and find the roots of each of them
        const mapped = POLY.tail().map((p) => roots3(p, X));
        return flatten(mapped);
    }
    return roots3(POLY, X);
}
function roots3(POLY, X) {
    if (defs_1.ispower(POLY) &&
        is_1.ispolyexpandedform(defs_1.cadr(POLY), X) &&
        is_1.isposint(defs_1.caddr(POLY))) {
        return solveFactor(normalisedCoeff(defs_1.cadr(POLY), X));
    }
    if (is_1.ispolyexpandedform(POLY, X)) {
        return solveFactor(normalisedCoeff(POLY, X));
    }
    return [];
}
// a factor x^n+c gets the same roots as roots(x^n+c) on its own
function solveFactor(k) {
    return isSimpleRoot(k)
        ? getSimpleRoots(k.length, k[k.length - 1], k[0])
        : mini_solve(k);
}
// note that for many quadratic, cubic and quartic polynomials we don't
// actually end up using the quadratic/cubic/quartic formulas in here,
// since there is a chance we factored the polynomial and in so
// doing we found some solutions and lowered the degree.
function mini_solve(coefficients) {
    const n = coefficients.length;
    // AX + B, X = -B/A
    if (n === 2) {
        const A = coefficients.pop();
        const B = coefficients.pop();
        return _solveDegree1(A, B);
    }
    // AX^2 + BX + C, X = (-B +/- (B^2 - 4AC)^(1/2)) / (2A)
    if (n === 3) {
        const A = coefficients.pop();
        const B = coefficients.pop();
        const C = coefficients.pop();
        return _solveDegree2(A, B, C);
    }
    if (n === 4) {
        const A = coefficients.pop();
        const B = coefficients.pop();
        const C = coefficients.pop();
        const D = coefficients.pop();
        return _solveDegree3(A, B, C, D);
    }
    // See http://www.sscc.edu/home/jdavidso/Math/Catalog/Polynomials/Fourth/Fourth.html
    // for a description of general shapes and properties of fourth degree polynomials
    if (n === 5) {
        const A = coefficients.pop();
        const B = coefficients.pop();
        const C = coefficients.pop();
        const D = coefficients.pop();
        const E = coefficients.pop();
        return _solveDegree4(A, B, C, D, E);
    }
    // an unsolved factor of degree > 4: returning the roots of the other
    // factors only would silently drop roots
    return run_1.stop('roots: the polynomial is not factorable, try nroots');
}
function _solveDegree1(A, B) {
    return [multiply_1.negate(multiply_1.divide(B, A))];
}
function _solveDegree2(A, B, C) {
    //(B^2 - 4AC)^(1/2)
    const p6 = power_1.power(
    // prettier-ignore
    add_1.subtract(power_1.power(B, bignum_1.integer(2)), multiply_1.multiply(multiply_1.multiply(bignum_1.integer(4), A), C)), bignum_1.rational(1, 2));
    // ((B^2 - 4AC)^(1/2) - B)/ (2A)
    const result1 = multiply_1.divide(add_1.subtract(p6, B), multiply_1.multiply(A, bignum_1.integer(2)));
    // 1/2 * -(B + (B^2 - 4AC)^(1/2)) / A
    const result2 = multiply_1.multiply(multiply_1.divide(multiply_1.negate(add_1.add(p6, B)), A), bignum_1.rational(1, 2));
    return [result1, result2];
}
// Casus irreducibilis: three distinct real roots, for which Cardano's
// formula needs cube roots of complex numbers. With x = t - b/3 the monic
// cubic is t^3+p*t+q, and for 4*p^3+27*q^2 < 0 (so p < 0)
//   t = 2*sqrt(-p/3)*cos(theta + 2*pi*k/3), theta = arccos(3*q/(2*p)*sqrt(-3/p))/3
// theta lies in [0, pi/3], so k = 1, -1, 0 gives ascending values.
// undefined unless the coefficients are known to be real and the
// discriminant is known to be negative.
function trigonometricCubic(A, B, C, D) {
    const [b, c, d] = [B, C, D].map((k) => multiply_1.divide(k, A));
    if (![b, c, d].every((k) => assume_1.isReal(k) === true)) {
        return undefined;
    }
    const p = add_1.subtract(c, multiply_1.divide(power_1.power(b, bignum_1.integer(2)), bignum_1.integer(3)));
    const q = add_1.add_all([
        multiply_1.multiply(bignum_1.rational(2, 27), power_1.power(b, bignum_1.integer(3))),
        multiply_1.multiply(bignum_1.rational(-1, 3), multiply_1.multiply(b, c)),
        d,
    ]);
    const discriminant = add_1.add(multiply_1.multiply(bignum_1.integer(4), power_1.power(p, bignum_1.integer(3))), multiply_1.multiply(bignum_1.integer(27), power_1.power(q, bignum_1.integer(2))));
    if (assume_1.isNegative(discriminant) !== true) {
        return undefined;
    }
    // sqrt(-3*p) keeps the radicals in the numerators:
    // 2*sqrt(-p/3) = 2/3*sqrt(-3*p), 3*q/(2*p)*sqrt(-3/p) = -3*q*sqrt(-3*p)/(2*p^2)
    const root = power_1.power(multiply_1.multiply(bignum_1.integer(-3), p), bignum_1.rational(1, 2));
    const radius = multiply_1.multiply(bignum_1.rational(2, 3), root);
    const cosine3theta = multiply_1.divide(multiply_1.multiply(multiply_1.multiply(bignum_1.integer(-3), q), root), multiply_1.multiply(bignum_1.integer(2), power_1.power(p, bignum_1.integer(2))));
    const theta = multiply_1.divide(eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.ARCCOS), cosine3theta)), bignum_1.integer(3));
    const turn = multiply_1.multiply(bignum_1.rational(2, 3), defs_1.Constants.Pi());
    return [add_1.add(theta, turn), add_1.subtract(theta, turn), theta].map((angle) => add_1.subtract(multiply_1.multiply(radius, cos_1.cosine(angle)), multiply_1.divide(b, bignum_1.integer(3))));
}
function _solveDegree3(A, B, C, D) {
    const trigonometric = trigonometricCubic(A, B, C, D);
    if (trigonometric !== undefined) {
        return trigonometric;
    }
    // C - only related calculations
    const R_c3 = multiply_1.multiply(multiply_1.multiply(C, C), C);
    // B - only related calculations
    const R_b2 = multiply_1.multiply(B, B);
    const R_b3 = multiply_1.multiply(R_b2, B);
    const R_m4_b3_d = multiply_1.multiply(multiply_1.multiply(R_b3, D), bignum_1.integer(-4));
    const R_2_b3 = multiply_1.multiply(R_b3, bignum_1.integer(2));
    // A - only related calculations
    const R_3_a = multiply_1.multiply(bignum_1.integer(3), A);
    const R_a2_d = multiply_1.multiply(multiply_1.multiply(A, A), D);
    const R_27_a2_d = multiply_1.multiply(R_a2_d, bignum_1.integer(27));
    const R_m27_a2_d2 = multiply_1.multiply(multiply_1.multiply(R_a2_d, D), bignum_1.integer(-27));
    // mixed calculations
    const R_a_b_c = multiply_1.multiply(multiply_1.multiply(A, C), B);
    const R_3_a_c = multiply_1.multiply(multiply_1.multiply(A, C), bignum_1.integer(3));
    const R_m4_a_c3 = multiply_1.multiply(bignum_1.integer(-4), multiply_1.multiply(A, R_c3));
    const R_m9_a_b_c = multiply_1.negate(multiply_1.multiply(R_a_b_c, bignum_1.integer(9)));
    const R_18_a_b_c_d = multiply_1.multiply(multiply_1.multiply(R_a_b_c, D), bignum_1.integer(18));
    const R_DELTA0 = add_1.subtract(R_b2, R_3_a_c);
    const R_b2_c2 = multiply_1.multiply(R_b2, multiply_1.multiply(C, C));
    const R_m_b_over_3a = multiply_1.divide(multiply_1.negate(B), R_3_a);
    const R_4_DELTA03 = multiply_1.multiply(power_1.power(R_DELTA0, bignum_1.integer(3)), bignum_1.integer(4));
    const R_DELTA0_toBeCheckedIfZero = abs_1.absValFloat(simplify_1.simplify(R_DELTA0));
    const R_determinant = abs_1.absValFloat(simplify_1.simplify(add_1.add_all([R_18_a_b_c_d, R_m4_b3_d, R_b2_c2, R_m4_a_c3, R_m27_a2_d2])));
    const R_DELTA1 = add_1.add_all([R_2_b3, R_m9_a_b_c, R_27_a2_d]);
    const R_Q = simplify_1.simplify(power_1.power(add_1.subtract(power_1.power(R_DELTA1, bignum_1.integer(2)), R_4_DELTA03), bignum_1.rational(1, 2)));
    log.debug('>>>>>>>>>>>>>>>> actually using cubic formula <<<<<<<<<<<<<<< ');
    log.debug(`cubic: D0: ${R_DELTA0}`);
    log.debug(`cubic: D0 as float: ${R_DELTA0_toBeCheckedIfZero}`);
    log.debug(`cubic: DETERMINANT: ${R_determinant}`);
    log.debug(`cubic: D1: ${R_DELTA1}`);
    if (is_1.isZeroAtomOrTensor(R_determinant)) {
        const data = {
            R_DELTA0_toBeCheckedIfZero,
            R_m_b_over_3a,
            R_DELTA0,
            R_b3,
            R_a_b_c,
        };
        return _solveDegree3ZeroRDeterminant(A, B, C, D, data);
    }
    let C_CHECKED_AS_NOT_ZERO = false;
    let flipSignOFQSoCIsNotZero = false;
    let R_C;
    // C will go as denominator, we have to check that is not zero
    while (!C_CHECKED_AS_NOT_ZERO) {
        const arg1 = flipSignOFQSoCIsNotZero ? multiply_1.negate(R_Q) : R_Q;
        R_C = simplify_1.simplify(power_1.power(multiply_1.multiply(add_1.add(arg1, R_DELTA1), bignum_1.rational(1, 2)), bignum_1.rational(1, 3)));
        const R_C_simplified_toCheckIfZero = abs_1.absValFloat(simplify_1.simplify(R_C));
        log.debug(`cubic: C: ${R_C}`);
        log.debug(`cubic: C as absval and float: ${R_C_simplified_toCheckIfZero}`);
        if (is_1.isZeroAtomOrTensor(R_C_simplified_toCheckIfZero)) {
            log.debug(' cubic: C IS ZERO flipping the sign');
            flipSignOFQSoCIsNotZero = true;
        }
        else {
            C_CHECKED_AS_NOT_ZERO = true;
        }
    }
    const R_6_a_C = multiply_1.multiply(multiply_1.multiply(R_C, R_3_a), bignum_1.integer(2));
    // imaginary parts calculations
    const i_sqrt3 = multiply_1.multiply(defs_1.Constants.imaginaryunit, power_1.power(bignum_1.integer(3), bignum_1.rational(1, 2)));
    const one_plus_i_sqrt3 = add_1.add(defs_1.Constants.one, i_sqrt3);
    const one_minus_i_sqrt3 = add_1.subtract(defs_1.Constants.one, i_sqrt3);
    const R_C_over_3a = multiply_1.divide(R_C, R_3_a);
    // first solution
    const firstSolTerm1 = R_m_b_over_3a;
    const firstSolTerm2 = multiply_1.negate(R_C_over_3a);
    const firstSolTerm3 = multiply_1.negate(multiply_1.divide(R_DELTA0, multiply_1.multiply(R_C, R_3_a)));
    const firstSolution = simplify_1.simplify(add_1.add_all([firstSolTerm1, firstSolTerm2, firstSolTerm3]));
    // second solution
    const secondSolTerm1 = R_m_b_over_3a;
    const secondSolTerm2 = multiply_1.divide(multiply_1.multiply(R_C_over_3a, one_plus_i_sqrt3), bignum_1.integer(2));
    const secondSolTerm3 = multiply_1.divide(multiply_1.multiply(one_minus_i_sqrt3, R_DELTA0), R_6_a_C);
    const secondSolution = simplify_1.simplify(add_1.add_all([secondSolTerm1, secondSolTerm2, secondSolTerm3]));
    // third solution
    const thirdSolTerm1 = R_m_b_over_3a;
    const thirdSolTerm2 = multiply_1.divide(multiply_1.multiply(R_C_over_3a, one_minus_i_sqrt3), bignum_1.integer(2));
    const thirdSolTerm3 = multiply_1.divide(multiply_1.multiply(one_plus_i_sqrt3, R_DELTA0), R_6_a_C);
    const thirdSolution = simplify_1.simplify(add_1.add_all([thirdSolTerm1, thirdSolTerm2, thirdSolTerm3]));
    return [firstSolution, secondSolution, thirdSolution];
}
function _solveDegree3ZeroRDeterminant(A, B, C, D, common) {
    const { R_DELTA0_toBeCheckedIfZero, R_m_b_over_3a, R_DELTA0, R_b3, R_a_b_c, } = common;
    if (is_1.isZeroAtomOrTensor(R_DELTA0_toBeCheckedIfZero)) {
        log.debug(' cubic: DETERMINANT IS ZERO and delta0 is zero');
        return [R_m_b_over_3a]; // just same solution three times
    }
    log.debug(' cubic: DETERMINANT IS ZERO and delta0 is not zero');
    const rootSolution = multiply_1.divide(add_1.subtract(multiply_1.multiply(A, multiply_1.multiply(D, bignum_1.integer(9))), multiply_1.multiply(B, C)), multiply_1.multiply(R_DELTA0, bignum_1.integer(2)));
    // second solution here
    // -9*b^3
    const numer_term1 = multiply_1.negate(R_b3);
    // -9a*a*d
    const numer_term2 = multiply_1.negate(multiply_1.multiply(A, multiply_1.multiply(A, multiply_1.multiply(D, bignum_1.integer(9)))));
    // 4*a*b*c
    const numer_term3 = multiply_1.multiply(R_a_b_c, bignum_1.integer(4));
    // build the fraction
    // numerator: sum the three terms
    // denominator: a*delta0
    const secondSolution = multiply_1.divide(add_1.add_all([numer_term3, numer_term2, numer_term1]), multiply_1.multiply(A, R_DELTA0));
    return [rootSolution, rootSolution, secondSolution];
}
function _solveDegree4(A, B, C, D, E) {
    log.debug('>>>>>>>>>>>>>>>> actually using quartic formula <<<<<<<<<<<<<<< ');
    if (is_1.isZeroAtomOrTensor(B) &&
        is_1.isZeroAtomOrTensor(D) &&
        !is_1.isZeroAtomOrTensor(C) &&
        !is_1.isZeroAtomOrTensor(E)) {
        return _solveDegree4Biquadratic(A, B, C, D, E);
    }
    if (!is_1.isZeroAtomOrTensor(B)) {
        return _solveDegree4NonzeroB(A, B, C, D, E);
    }
    else {
        return _solveDegree4ZeroB(A, B, C, D, E);
    }
}
function _solveDegree4Biquadratic(A, B, C, D, E) {
    log.debug('biquadratic case');
    const biquadraticSolutions = rootsList(add_1.add(multiply_1.multiply(A, power_1.power(symbol_1.symbol(defs_1.SECRETX), bignum_1.integer(2))), add_1.add(multiply_1.multiply(C, symbol_1.symbol(defs_1.SECRETX)), E)), symbol_1.symbol(defs_1.SECRETX));
    const results = [];
    for (const sol of biquadraticSolutions) {
        results.push(simplify_1.simplify(power_1.power(sol, bignum_1.rational(1, 2))));
        results.push(simplify_1.simplify(multiply_1.negate(power_1.power(sol, bignum_1.rational(1, 2)))));
    }
    return results;
}
function _solveDegree4ZeroB(A, B, C, D, E) {
    const R_p = C;
    const R_q = D;
    const R_r = E;
    // Ferrari's solution
    // https://en.wikipedia.org/wiki/Quartic_function#Ferrari.27s_solution
    // finding the "m" in the depressed equation
    const coeff2 = multiply_1.multiply(bignum_1.rational(5, 2), R_p);
    const coeff3 = add_1.subtract(multiply_1.multiply(bignum_1.integer(2), power_1.power(R_p, bignum_1.integer(2))), R_r);
    const coeff4 = add_1.add(multiply_1.multiply(bignum_1.rational(-1, 2), multiply_1.multiply(R_p, R_r)), add_1.add(multiply_1.divide(power_1.power(R_p, bignum_1.integer(3)), bignum_1.integer(2)), multiply_1.multiply(bignum_1.rational(-1, 8), power_1.power(R_q, bignum_1.integer(2)))));
    const arg1 = add_1.add(power_1.power(symbol_1.symbol(defs_1.SECRETX), bignum_1.integer(3)), add_1.add(multiply_1.multiply(coeff2, power_1.power(symbol_1.symbol(defs_1.SECRETX), bignum_1.integer(2))), add_1.add(multiply_1.multiply(coeff3, symbol_1.symbol(defs_1.SECRETX)), coeff4)));
    log.debug(`resolventCubic: ${arg1}`);
    const resolventCubicSolutions = rootsList(arg1, symbol_1.symbol(defs_1.SECRETX));
    log.debug(`resolventCubicSolutions: ${resolventCubicSolutions}`);
    let R_m = null;
    for (const sol of resolventCubicSolutions) {
        log.debug(`examining solution: ${sol}`);
        const toBeCheckedIfZero = abs_1.absValFloat(add_1.add(multiply_1.multiply(sol, bignum_1.integer(2)), R_p));
        log.debug(`abs value is: ${sol}`);
        if (!is_1.isZeroAtomOrTensor(toBeCheckedIfZero)) {
            R_m = sol;
            break;
        }
    }
    log.debug(`chosen solution: ${R_m}`);
    const sqrtPPlus2M = simplify_1.simplify(power_1.power(add_1.add(multiply_1.multiply(R_m, bignum_1.integer(2)), R_p), bignum_1.rational(1, 2)));
    const twoQOversqrtPPlus2M = simplify_1.simplify(multiply_1.divide(multiply_1.multiply(R_q, bignum_1.integer(2)), sqrtPPlus2M));
    const threePPlus2M = add_1.add(multiply_1.multiply(R_p, bignum_1.integer(3)), multiply_1.multiply(R_m, bignum_1.integer(2)));
    // solution1
    const sol1Arg = simplify_1.simplify(power_1.power(multiply_1.negate(add_1.add(threePPlus2M, twoQOversqrtPPlus2M)), bignum_1.rational(1, 2)));
    const solution1 = multiply_1.divide(add_1.add(sqrtPPlus2M, sol1Arg), bignum_1.integer(2));
    // solution2
    const sol2Arg = simplify_1.simplify(power_1.power(multiply_1.negate(add_1.add(threePPlus2M, twoQOversqrtPPlus2M)), bignum_1.rational(1, 2)));
    const solution2 = multiply_1.divide(add_1.subtract(sqrtPPlus2M, sol2Arg), bignum_1.integer(2));
    // solution3
    const sol3Arg = simplify_1.simplify(power_1.power(multiply_1.negate(add_1.subtract(threePPlus2M, twoQOversqrtPPlus2M)), bignum_1.rational(1, 2)));
    const solution3 = multiply_1.divide(add_1.add(multiply_1.negate(sqrtPPlus2M), sol3Arg), bignum_1.integer(2));
    // solution4
    const sol4Arg = simplify_1.simplify(power_1.power(multiply_1.negate(add_1.subtract(threePPlus2M, twoQOversqrtPPlus2M)), bignum_1.rational(1, 2)));
    const solution4 = multiply_1.divide(add_1.subtract(multiply_1.negate(sqrtPPlus2M), sol4Arg), bignum_1.integer(2));
    return [solution1, solution2, solution3, solution4];
}
function _solveDegree4NonzeroB(A, B, C, D, E) {
    const R_p = multiply_1.divide(add_1.add(multiply_1.multiply(bignum_1.integer(8), multiply_1.multiply(C, A)), multiply_1.multiply(bignum_1.integer(-3), power_1.power(B, bignum_1.integer(2)))), multiply_1.multiply(bignum_1.integer(8), power_1.power(A, bignum_1.integer(2))));
    const R_q = multiply_1.divide(add_1.add(power_1.power(B, bignum_1.integer(3)), add_1.add(multiply_1.multiply(bignum_1.integer(-4), multiply_1.multiply(A, multiply_1.multiply(B, C))), multiply_1.multiply(bignum_1.integer(8), multiply_1.multiply(D, power_1.power(A, bignum_1.integer(2)))))), multiply_1.multiply(bignum_1.integer(8), power_1.power(A, bignum_1.integer(3))));
    const R_a3 = multiply_1.multiply(multiply_1.multiply(A, A), A);
    const R_b2 = multiply_1.multiply(B, B);
    const R_a2_d = multiply_1.multiply(multiply_1.multiply(A, A), D);
    // convert to depressed quartic
    let R_r = multiply_1.divide(add_1.add(multiply_1.multiply(power_1.power(B, bignum_1.integer(4)), bignum_1.integer(-3)), add_1.add(multiply_1.multiply(bignum_1.integer(256), multiply_1.multiply(R_a3, E)), add_1.add(multiply_1.multiply(bignum_1.integer(-64), multiply_1.multiply(R_a2_d, B)), multiply_1.multiply(bignum_1.integer(16), multiply_1.multiply(R_b2, multiply_1.multiply(A, C)))))), multiply_1.multiply(bignum_1.integer(256), power_1.power(A, bignum_1.integer(4))));
    const four_x_4 = power_1.power(symbol_1.symbol(defs_1.SECRETX), bignum_1.integer(4));
    const r_q_x_2 = multiply_1.multiply(R_p, power_1.power(symbol_1.symbol(defs_1.SECRETX), bignum_1.integer(2)));
    const r_q_x = multiply_1.multiply(R_q, symbol_1.symbol(defs_1.SECRETX));
    const simplified = simplify_1.simplify(add_1.add_all([four_x_4, r_q_x_2, r_q_x, R_r]));
    const depressedSolutions = rootsList(simplified, symbol_1.symbol(defs_1.SECRETX));
    log.debug(`p for depressed quartic: ${R_p}`);
    log.debug(`q for depressed quartic: ${R_q}`);
    log.debug(`r for depressed quartic: ${R_r}`);
    log.debug(`4 * x^4: ${four_x_4}`);
    log.debug(`R_p * x^2: ${r_q_x_2}`);
    log.debug(`R_q * x: ${r_q_x}`);
    log.debug(`R_r: ${R_r}`);
    log.debug(`solving depressed quartic: ${simplified}`);
    log.debug(`depressedSolutions: ${depressedSolutions}`);
    return depressedSolutions.map((sol) => {
        const result = simplify_1.simplify(add_1.subtract(sol, multiply_1.divide(B, multiply_1.multiply(bignum_1.integer(4), A))));
        log.debug(`solution from depressed: ${result}`);
        return result;
    });
}
