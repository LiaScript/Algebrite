"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.derivative = exports.regularDerivative = exports.besideJumps = exports.Eval_derivative = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const misc_1 = require("../sources/misc");
const add_1 = require("./add");
const at_1 = require("./at");
const besselj_1 = require("./besselj");
const special_1 = require("./special");
const bessely_1 = require("./bessely");
const bignum_1 = require("./bignum");
const cos_1 = require("./cos");
const cosh_1 = require("./cosh");
const dirac_1 = require("./dirac");
const eval_1 = require("./eval");
const guess_1 = require("./guess");
const hermite_1 = require("./hermite");
const integral_1 = require("./integral");
const is_1 = require("./is");
const list_1 = require("./list");
const log_2 = require("./log");
const multiply_1 = require("./multiply");
const piecewise_1 = require("./piecewise");
const power_1 = require("./power");
const sgn_1 = require("./sgn");
const simplify_1 = require("./simplify");
const sin_1 = require("./sin");
const sinh_1 = require("./sinh");
const subst_1 = require("./subst");
const tensor_1 = require("./tensor");
const quantity_1 = require("./quantity");
// derivative
function Eval_derivative(p1) {
    return at_1.evalAtValue(p1, evalDerivative);
}
exports.Eval_derivative = Eval_derivative;
function evalDerivative(p1) {
    misc_1.checkArgCount(p1, 1, Infinity);
    // evaluate 1st arg to get function F
    p1 = defs_1.cdr(p1);
    let F = eval_1.Eval(defs_1.car(p1));
    // evaluate 2nd arg and then...
    // example  result of 2nd arg  what to do
    //
    // d(f)    nil      guess X, N = nil
    // d(f,2)  2      guess X, N = 2
    // d(f,x)  x      X = x, N = nil
    // d(f,x,2)  x      X = x, N = 2
    // d(f,x,y)  x      X = x, N = y
    p1 = defs_1.cdr(p1);
    let X, N;
    const p2 = eval_1.Eval(defs_1.car(p1));
    if (p2 === symbol_1.symbol(defs_1.NIL)) {
        X = guess_1.guess(F);
        N = symbol_1.symbol(defs_1.NIL);
    }
    else if (defs_1.isNumericAtom(p2)) {
        X = guess_1.guess(F);
        N = p2;
    }
    else {
        X = p2;
        p1 = defs_1.cdr(p1);
        N = eval_1.Eval(defs_1.car(p1));
    }
    while (true) {
        // p5 (N) might be a symbol instead of a number
        let n;
        if (defs_1.isNumericAtom(N)) {
            n = bignum_1.nativeInt(N);
            if (isNaN(n)) {
                run_1.stop('nth derivative: check n');
            }
        }
        else {
            n = 1;
        }
        let temp = F;
        if (n >= 0) {
            for (let i = 0; i < n; i++) {
                temp = derivative(temp, X);
            }
        }
        else {
            n = -n;
            for (let i = 0; i < n; i++) {
                temp = integral_1.integral(temp, X);
            }
        }
        F = temp;
        // if p5 (N) is nil then arglist is exhausted
        if (N === symbol_1.symbol(defs_1.NIL)) {
            break;
        }
        // otherwise...
        // N    arg1    what to do
        //
        // number  nil    break
        // number  number    N = arg1, continue
        // number  symbol    X = arg1, N = arg2, continue
        //
        // symbol  nil    X = N, N = nil, continue
        // symbol  number    X = N, N = arg1, continue
        // symbol  symbol    X = N, N = arg1, continue
        if (defs_1.isNumericAtom(N)) {
            p1 = defs_1.cdr(p1);
            N = eval_1.Eval(defs_1.car(p1));
            if (N === symbol_1.symbol(defs_1.NIL)) {
                break; // arglist exhausted
            }
            if (!defs_1.isNumericAtom(N)) {
                X = N;
                p1 = defs_1.cdr(p1);
                N = eval_1.Eval(defs_1.car(p1));
            }
        }
        else {
            X = N;
            p1 = defs_1.cdr(p1);
            N = eval_1.Eval(defs_1.car(p1));
        }
    }
    return besideJumps(F); // final result
}
// mod(f,g) = f-g*floor(f/g)
function modDerivative(f, g, X) {
    const turns = eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.FLOOR), multiply_1.divide(f, g)));
    return add_1.subtract(derivative(f, X), multiply_1.multiply(derivative(g, X), turns));
}
// The slope of floor(u), ceiling(u) and round(u) is 0 beside the jumps.
// derivative() itself leaves d(floor(x),x): a 0 there would mean a constant.
function besideJumps(p) {
    const replaced = (q) => !defs_1.iscons(q)
        ? q
        : defs_1.car(q) === symbol_1.symbol(defs_1.DERIVATIVE) && [defs_1.FLOOR, defs_1.CEILING, defs_1.ROUND].some((f) => defs_1.car(defs_1.cadr(q)) === symbol_1.symbol(f))
            ? defs_1.Constants.zero
            : defs_1.car(q) === symbol_1.symbol(defs_1.DERIVATIVE) && defs_1.car(defs_1.cadr(q)) === symbol_1.symbol(defs_1.MOD)
                ? replaced(modDerivative(defs_1.cadr(defs_1.cadr(q)), defs_1.caddr(defs_1.cadr(q)), defs_1.caddr(q)))
                : list_1.makeList(...[...q].map(replaced));
    if (defs_1.istensor(p)) {
        p = tensor_1.copy_tensor(p);
        p.tensor.elem = p.tensor.elem.map(besideJumps);
        return p;
    }
    const r = replaced(p);
    return misc_1.equal(r, p) ? p : eval_1.Eval(r);
}
exports.besideJumps = besideJumps;
// The derivative for work at a point where J_n'(x) = J_(n-1)(x)-n/x*J_n(x)
// and W'(x) = W(x)/(x*(1+W(x))) are 0/0: the same in a form without 1/x.
let regularAtZero = false;
function regularDerivative(p1, p2) {
    const previous = regularAtZero;
    regularAtZero = true;
    try {
        return derivative(p1, p2);
    }
    finally {
        regularAtZero = previous;
    }
}
exports.regularDerivative = regularDerivative;
function derivative(p1, p2) {
    const q = quantity_1.mapQuantity(p1, (magnitude) => derivative(magnitude, p2));
    if (q) {
        return q;
    }
    if (defs_1.isNumericAtom(p2)) {
        run_1.stop('undefined function');
    }
    if (defs_1.istensor(p1)) {
        if (defs_1.istensor(p2)) {
            return tensor_1.d_tensor_tensor(p1, p2);
        }
        else {
            return tensor_1.d_tensor_scalar(p1, p2);
        }
    }
    else {
        if (defs_1.istensor(p2)) {
            return tensor_1.d_scalar_tensor(p1, p2);
        }
        else {
            return d_scalar_scalar(p1, p2);
        }
    }
}
exports.derivative = derivative;
function d_scalar_scalar(p1, p2) {
    if (defs_1.issymbol(p2)) {
        return d_scalar_scalar_1(p1, p2);
    }
    // Example: d(sin(cos(x)),cos(x))
    // Replace cos(x) <- X, find derivative, then do X <- cos(x)
    const arg1 = subst_1.subst(p1, p2, symbol_1.symbol(defs_1.SECRETX)); // p1: sin(cos(x)), p2: cos(x), symbol(SECRETX): X => sin(cos(x)) -> sin(X)
    return subst_1.subst(derivative(arg1, symbol_1.symbol(defs_1.SECRETX)), symbol_1.symbol(defs_1.SECRETX), p2); // p2:  cos(x)  =>  cos(X) -> cos(cos(x))
}
function d_scalar_scalar_1(p1, p2) {
    // d(x,x)?
    if (misc_1.equal(p1, p2)) {
        return defs_1.Constants.one;
    }
    // d(a,x)?
    if (!defs_1.iscons(p1)) {
        return defs_1.Constants.zero;
    }
    if (defs_1.isadd(p1)) {
        return dsum(p1, p2);
    }
    switch (defs_1.car(p1)) {
        case symbol_1.symbol(defs_1.MULTIPLY):
            return dproduct(p1, p2);
        case symbol_1.symbol(defs_1.POWER):
            return dpower(p1, p2);
        case symbol_1.symbol(defs_1.DERIVATIVE):
            return dd(p1, p2);
        case symbol_1.symbol(defs_1.LOG):
            return dlog(p1, p2);
        case symbol_1.symbol(defs_1.SIN):
            return dsin(p1, p2);
        case symbol_1.symbol(defs_1.COS):
            return dcos(p1, p2);
        case symbol_1.symbol(defs_1.TAN):
            return dtan(p1, p2);
        case symbol_1.symbol(defs_1.ARCSIN):
            return darcsin(p1, p2);
        case symbol_1.symbol(defs_1.ARCCOS):
            return darccos(p1, p2);
        case symbol_1.symbol(defs_1.ARCTAN):
            return darctan(p1, p2);
        case symbol_1.symbol(defs_1.SINH):
            return dsinh(p1, p2);
        case symbol_1.symbol(defs_1.COSH):
            return dcosh(p1, p2);
        case symbol_1.symbol(defs_1.TANH):
            return dtanh(p1, p2);
        case symbol_1.symbol(defs_1.ARCSINH):
            return darcsinh(p1, p2);
        case symbol_1.symbol(defs_1.ARCCOSH):
            return darccosh(p1, p2);
        case symbol_1.symbol(defs_1.ARCTANH):
            return darctanh(p1, p2);
        case symbol_1.symbol(defs_1.ABS):
            return dabs(p1, p2);
        case symbol_1.symbol(defs_1.SGN):
            return dsgn(p1, p2);
        // no closed form when the order depends on p2
        case symbol_1.symbol(defs_1.HERMITE):
            return find_1.Find(defs_1.cadr(p1), p2) ? dfunction(p1, p2) : dhermite(p1, p2);
        case symbol_1.symbol(defs_1.ERF):
            return derf(p1, p2);
        case symbol_1.symbol(defs_1.ERFC):
            return derfc(p1, p2);
        case symbol_1.symbol(defs_1.BESSELJ):
            return find_1.Find(defs_1.cadr(p1), p2) ? dfunction(p1, p2) : dbesselj(p1, p2);
        case symbol_1.symbol(defs_1.BESSELY):
            return find_1.Find(defs_1.cadr(p1), p2) ? dfunction(p1, p2) : dbessely(p1, p2);
        case symbol_1.symbol(defs_1.FACTORIAL):
            return dfactorial(p1, p2);
        case symbol_1.symbol(defs_1.MIN):
        case symbol_1.symbol(defs_1.MAX):
            // limit() takes the winning argument first; where it cannot tell, a jump
            // would stop it
            return regularAtZero ? dfunction(p1, p2) : derivative(eval_1.Eval(piecewise_1.extremumCases(p1)), p2);
        default:
        // pass through
    }
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.INTEGRAL)) {
        return defs_1.caddr(p1) === p2
            ? derivative_of_integral(p1)
            : eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.INTEGRAL), derivative(defs_1.cadr(p1), p2), defs_1.caddr(p1)));
    }
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.AT) && defs_1.car(defs_1.cadr(p1)) === symbol_1.symbol(defs_1.INTEGRAL)) {
        return dAntiderivativeAt(p1, p2);
    }
    if (defs_1.car(p1) === symbol_1.symbol(defs_1.DEFINT) && misc_1.length(p1) === 5) {
        return ddefint(p1, p2) || dfunction(p1, p2);
    }
    // branch by branch; differentiability at the break points is not decided
    if (piecewise_1.isPiecewise(p1)) {
        return piecewise_1.mapPiecewiseValues(p1, (v) => derivative(v, p2));
    }
    const viaSpecial = special_1.specialDerivative(p1, (q) => derivative(q, p2), regularAtZero);
    if (viaSpecial !== undefined) {
        return viaSpecial;
    }
    return dfunction(p1, p2);
}
function dsum(p1, p2) {
    const toAdd = defs_1.iscons(p1) ? p1.tail().map((el) => derivative(el, p2)) : [];
    return add_1.add_all(toAdd);
}
function dproduct(p1, p2) {
    const n = misc_1.length(p1) - 1;
    const toAdd = [];
    for (let i = 0; i < n; i++) {
        const arr = [];
        let p3 = defs_1.cdr(p1);
        for (let j = 0; j < n; j++) {
            let temp = defs_1.car(p3);
            if (i === j) {
                temp = derivative(temp, p2);
            }
            arr.push(temp);
            p3 = defs_1.cdr(p3);
        }
        toAdd.push(multiply_1.multiply_all(arr));
    }
    return add_1.add_all(toAdd);
}
//-----------------------------------------------------------------------------
//
//       v
//  y = u
//
//  log y = v log u
//
//  1 dy   v du           dv
//  - -- = - -- + (log u) --
//  y dx   u dx           dx
//
//  dy    v  v du           dv
//  -- = u  (- -- + (log u) --)
//  dx       u dx           dx
//
//-----------------------------------------------------------------------------
function dpower(p1, p2) {
    // v/u
    const arg1 = multiply_1.divide(defs_1.caddr(p1), defs_1.cadr(p1));
    // du/dx
    const deriv_1 = derivative(defs_1.cadr(p1), p2);
    // log u
    const log_1 = log_2.logarithm(defs_1.cadr(p1));
    // dv/dx
    const deriv_2 = derivative(defs_1.caddr(p1), p2);
    // u^v
    return multiply_1.multiply(add_1.add(multiply_1.multiply(arg1, deriv_1), multiply_1.multiply(log_1, deriv_2)), p1);
}
function dlog(p1, p2) {
    // d log|u| = u'/u as for log(u); via abs it would be sgn(u) u'/|u|
    const u = defs_1.car(defs_1.cadr(p1)) === symbol_1.symbol(defs_1.ABS) ? defs_1.cadr(defs_1.cadr(p1)) : defs_1.cadr(p1);
    return multiply_1.divide(derivative(u, p2), u);
}
//  derivative of derivative
//
//  example: d(d(f(x,y),y),x)
//
//  p1 = d(f(x,y),y)
//
//  p2 = x
//
//  cadr(p1) = f(x,y)
//
//  caddr(p1) = y
function dd(p1, p2) {
    // d(f(x,y),x)
    const p3 = derivative(defs_1.cadr(p1), p2);
    if (defs_1.car(p3) === symbol_1.symbol(defs_1.DERIVATIVE)) {
        // sort dx terms
        if (misc_1.lessp(defs_1.caddr(p3), defs_1.caddr(p1))) {
            return list_1.makeList(symbol_1.symbol(defs_1.DERIVATIVE), list_1.makeList(symbol_1.symbol(defs_1.DERIVATIVE), defs_1.cadr(p3), defs_1.caddr(p3)), defs_1.caddr(p1));
        }
        else {
            return list_1.makeList(symbol_1.symbol(defs_1.DERIVATIVE), list_1.makeList(symbol_1.symbol(defs_1.DERIVATIVE), defs_1.cadr(p3), defs_1.caddr(p1)), defs_1.caddr(p3));
        }
    }
    return derivative(p3, defs_1.caddr(p1));
}
// derivative of a generic function
function dfunction(p1, p2) {
    const p3 = defs_1.cdr(p1); // p3 is the argument list for the function
    if (p3 === symbol_1.symbol(defs_1.NIL) || find_1.Find(p3, p2)) {
        return list_1.makeList(symbol_1.symbol(defs_1.DERIVATIVE), p1, p2);
    }
    return defs_1.Constants.zero;
}
function dsin(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, cos_1.cosine(defs_1.cadr(p1)));
}
function dcos(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.negate(multiply_1.multiply(deriv, sin_1.sine(defs_1.cadr(p1))));
}
function dtan(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, power_1.power(cos_1.cosine(defs_1.cadr(p1)), bignum_1.integer(-2)));
}
function darcsin(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, power_1.power(add_1.subtract(defs_1.Constants.one, power_1.power(defs_1.cadr(p1), bignum_1.integer(2))), bignum_1.rational(-1, 2)));
}
function darccos(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.negate(multiply_1.multiply(deriv, power_1.power(add_1.subtract(defs_1.Constants.one, power_1.power(defs_1.cadr(p1), bignum_1.integer(2))), bignum_1.rational(-1, 2))));
}
//        Without simplify  With simplify
//
//  d(arctan(y/x),x)  -y/(x^2*(y^2/x^2+1))  -y/(x^2+y^2)
//
//  d(arctan(y/x),y)  1/(x*(y^2/x^2+1))  x/(x^2+y^2)
function darctan(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return simplify_1.simplify(multiply_1.multiply(deriv, multiply_1.inverse(add_1.add(defs_1.Constants.one, power_1.power(defs_1.cadr(p1), bignum_1.integer(2))))));
}
function dsinh(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, cosh_1.ycosh(defs_1.cadr(p1)));
}
function dcosh(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, sinh_1.ysinh(defs_1.cadr(p1)));
}
function dtanh(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, power_1.power(cosh_1.ycosh(defs_1.cadr(p1)), bignum_1.integer(-2)));
}
function darcsinh(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, power_1.power(add_1.add(power_1.power(defs_1.cadr(p1), bignum_1.integer(2)), defs_1.Constants.one), bignum_1.rational(-1, 2)));
}
function darccosh(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, power_1.power(add_1.add(power_1.power(defs_1.cadr(p1), bignum_1.integer(2)), defs_1.Constants.negOne), bignum_1.rational(-1, 2)));
}
function darctanh(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, multiply_1.inverse(add_1.subtract(defs_1.Constants.one, power_1.power(defs_1.cadr(p1), bignum_1.integer(2)))));
}
function dabs(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(deriv, sgn_1.sgn(defs_1.cadr(p1)));
}
function dsgn(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(multiply_1.multiply(deriv, dirac_1.dirac(defs_1.cadr(p1))), bignum_1.integer(2));
}
// hermite(n, x): H_n' = 2*n*H_(n-1)
function dhermite(p1, p2) {
    const n = defs_1.cadr(p1);
    const x = defs_1.caddr(p1);
    return multiply_1.multiply(multiply_1.multiply(derivative(x, p2), multiply_1.multiply(bignum_1.integer(2), n)), hermite_1.hermite(x, add_1.add(n, defs_1.Constants.negOne)));
}
// x! = Gamma(x+1)
function dfactorial(p1, p2) {
    const x = defs_1.cadr(p1);
    const digamma = eval_1.Eval(list_1.makeList(symbol_1.usr_symbol('digamma'), add_1.add(x, defs_1.Constants.one)));
    return multiply_1.multiply(multiply_1.multiply(p1, digamma), derivative(x, p2));
}
function derf(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(multiply_1.multiply(multiply_1.multiply(misc_1.exponential(multiply_1.multiply(power_1.power(defs_1.cadr(p1), bignum_1.integer(2)), defs_1.Constants.negOne)), power_1.power(defs_1.Constants.Pi(), bignum_1.rational(-1, 2))), bignum_1.integer(2)), deriv);
}
function derfc(p1, p2) {
    const deriv = derivative(defs_1.cadr(p1), p2);
    return multiply_1.multiply(multiply_1.multiply(multiply_1.multiply(misc_1.exponential(multiply_1.multiply(power_1.power(defs_1.cadr(p1), bignum_1.integer(2)), defs_1.Constants.negOne)), power_1.power(defs_1.Constants.Pi(), bignum_1.rational(-1, 2))), bignum_1.integer(-2)), deriv);
}
// besselj(n, x) and bessely(n, x): J0' = -J1, Jn' = J(n-1) - n/x*Jn, and the
// same for Y
function dbesselj(p1, p2) {
    const [n, x] = [defs_1.cadr(p1), defs_1.caddr(p1)];
    if (regularAtZero && is_1.isposint(n)) {
        const neighbours = add_1.subtract(besselj_1.besselj(x, add_1.subtract(n, defs_1.Constants.one)), besselj_1.besselj(x, add_1.add(n, defs_1.Constants.one)));
        return multiply_1.multiply(multiply_1.multiply(bignum_1.rational(1, 2), derivative(x, p2)), neighbours);
    }
    return dbessel(besselj_1.besselj, n, x, p2);
}
function dbessely(p1, p2) {
    return dbessel(bessely_1.bessely, defs_1.cadr(p1), defs_1.caddr(p1), p2);
}
function dbessel(f, n, x, p2) {
    const deriv = derivative(x, p2);
    if (is_1.isZeroAtomOrTensor(n)) {
        return multiply_1.negate(multiply_1.multiply(deriv, f(x, defs_1.Constants.one)));
    }
    return multiply_1.multiply(deriv, add_1.subtract(f(x, add_1.subtract(n, defs_1.Constants.one)), multiply_1.multiply(multiply_1.divide(n, x), f(x, n))));
}
// Leibniz: d/dx int_a^b f(t,x) dt = f(b,x)*b' - f(a,x)*a' + int_a^b df/dx dt.
// undefined when the last integral has no solution.
function ddefint(p1, p2) {
    const [f, t, a, b] = p1.tail();
    const at = (bound) => {
        const slope = derivative(bound, p2);
        return is_1.isZeroAtomOrTensor(slope) ? slope : multiply_1.multiply(eval_1.Eval(subst_1.subst(f, t, bound)), slope);
    };
    const df = t === p2 ? defs_1.Constants.zero : derivative(f, p2);
    try {
        const inner = is_1.isZeroAtomOrTensor(df) ? df : eval_1.Eval(list_1.makeList(symbol_1.symbol(defs_1.DEFINT), df, t, a, b));
        return add_1.add(add_1.subtract(at(b), at(a)), inner);
    }
    catch (e) {
        run_1.check_esc_flag();
        return undefined;
    }
}
// at(integral(f,t),t,v), the antiderivative at t = v: f(v)*v' plus the
// derivative of f with respect to a parameter
function dAntiderivativeAt(p1, p2) {
    const [F, t, v] = p1.tail();
    const slope = derivative(v, p2);
    const chain = is_1.isZeroAtomOrTensor(slope) ? slope : multiply_1.multiply(eval_1.Eval(subst_1.subst(defs_1.cadr(F), t, v)), slope);
    return t === p2 ? chain : add_1.add(chain, at_1.at(derivative(F, p2), t, v));
}
function derivative_of_integral(p1) {
    return defs_1.cadr(p1);
}
