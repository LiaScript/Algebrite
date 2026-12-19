import {
  AT,
  Cons,
  DEFINT,
  ABS,
  ARCCOS,
  ARCCOSH,
  ARCSIN,
  ARCSINH,
  ARCTAN,
  ARCTANH,
  BESSELJ,
  BESSELY,
  caddr,
  cadr,
  car,
  cdr,
  CEILING,
  Constants,
  COS,
  COSH,
  DERIVATIVE,
  ERF,
  ERFC,
  FACTORIAL,
  FLOOR,
  HERMITE,
  INTEGRAL,
  isadd,
  iscons,
  isNumericAtom,
  issymbol,
  istensor,
  LOG,
  MOD,
  MAX,
  MIN,
  MULTIPLY,
  NIL,
  POWER,
  ROUND,
  SECRETX,
  SGN,
  SIN,
  SINH,
  Sym,
  TAN,
  TANH,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { check_esc_flag, stop } from '../runtime/run';
import { symbol, usr_symbol } from "../runtime/symbol";
import { checkArgCount, equal, exponential, length, lessp } from '../sources/misc';
import { add, add_all, subtract } from './add';
import { at, evalAtValue } from './at';
import { besselj } from './besselj';
import { specialDerivative } from './special';
import { bessely } from './bessely';
import { integer, nativeInt, rational } from './bignum';
import { cosine } from './cos';
import { ycosh } from './cosh';
import { dirac } from './dirac';
import { Eval } from './eval';
import { guess } from './guess';
import { hermite } from './hermite';
import { integral } from './integral';
import { isposint, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { logarithm } from './log';
import { divide, inverse, multiply, multiply_all, negate } from './multiply';
import { extremumCases, isPiecewise, mapPiecewiseValues } from './piecewise';
import { power } from './power';
import { sgn } from './sgn';
import { simplify } from './simplify';
import { sine } from './sin';
import { ysinh } from './sinh';
import { subst } from './subst';
import { copy_tensor, d_scalar_tensor, d_tensor_scalar, d_tensor_tensor } from './tensor';
import { mapQuantity } from './quantity';

// derivative

export function Eval_derivative(p1: U): U {
  return evalAtValue(p1, evalDerivative);
}

function evalDerivative(p1: U): U {
  checkArgCount(p1, 1, Infinity);
  // evaluate 1st arg to get function F
  p1 = cdr(p1);
  let F = Eval(car(p1));

  // evaluate 2nd arg and then...

  // example  result of 2nd arg  what to do
  //
  // d(f)    nil      guess X, N = nil
  // d(f,2)  2      guess X, N = 2
  // d(f,x)  x      X = x, N = nil
  // d(f,x,2)  x      X = x, N = 2
  // d(f,x,y)  x      X = x, N = y

  p1 = cdr(p1);

  let X: U, N: U;
  const p2 = Eval(car(p1));
  if (p2 === symbol(NIL)) {
    X = guess(F);
    N = symbol(NIL);
  } else if (isNumericAtom(p2)) {
    X = guess(F);
    N = p2;
  } else {
    X = p2;
    p1 = cdr(p1);
    N = Eval(car(p1));
  }

  while (true) {
    // p5 (N) might be a symbol instead of a number
    let n: number;
    if (isNumericAtom(N)) {
      n = nativeInt(N);
      if (isNaN(n)) {
        stop('nth derivative: check n');
      }
    } else {
      n = 1;
    }

    let temp = F;
    if (n >= 0) {
      for (let i = 0; i < n; i++) {
        temp = derivative(temp, X);
      }
    } else {
      n = -n;
      for (let i = 0; i < n; i++) {
        temp = integral(temp, X);
      }
    }

    F = temp;

    // if p5 (N) is nil then arglist is exhausted
    if (N === symbol(NIL)) {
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

    if (isNumericAtom(N)) {
      p1 = cdr(p1);
      N = Eval(car(p1));
      if (N === symbol(NIL)) {
        break; // arglist exhausted
      }
      if (!isNumericAtom(N)) {
        X = N;
        p1 = cdr(p1);
        N = Eval(car(p1));
      }
    } else {
      X = N;
      p1 = cdr(p1);
      N = Eval(car(p1));
    }
  }

  return besideJumps(F); // final result
}

// mod(f,g) = f-g*floor(f/g)
function modDerivative(f: U, g: U, X: U): U {
  const turns = Eval(makeList(symbol(FLOOR), divide(f, g)));
  return subtract(derivative(f, X), multiply(derivative(g, X), turns));
}

// The slope of floor(u), ceiling(u) and round(u) is 0 beside the jumps.
// derivative() itself leaves d(floor(x),x): a 0 there would mean a constant.
export function besideJumps(p: U): U {
  const replaced = (q: U): U =>
    !iscons(q)
      ? q
      : car(q) === symbol(DERIVATIVE) && [FLOOR, CEILING, ROUND].some((f) => car(cadr(q)) === symbol(f))
      ? Constants.zero
      : car(q) === symbol(DERIVATIVE) && car(cadr(q)) === symbol(MOD)
      ? replaced(modDerivative(cadr(cadr(q)), caddr(cadr(q)), caddr(q)))
      : makeList(...[...q].map(replaced));
  if (istensor(p)) {
    p = copy_tensor(p);
    p.tensor.elem = p.tensor.elem.map(besideJumps);
    return p;
  }
  const r = replaced(p);
  return equal(r, p) ? p : Eval(r);
}

// The derivative for work at a point where J_n'(x) = J_(n-1)(x)-n/x*J_n(x)
// and W'(x) = W(x)/(x*(1+W(x))) are 0/0: the same in a form without 1/x.
let regularAtZero = false;
export function regularDerivative(p1: U, p2: U): U {
  const previous = regularAtZero;
  regularAtZero = true;
  try {
    return derivative(p1, p2);
  } finally {
    regularAtZero = previous;
  }
}

export function derivative(p1: U, p2: U): U {
  const q = mapQuantity(p1, (magnitude) => derivative(magnitude, p2));
  if (q) {
    return q;
  }
  if (isNumericAtom(p2)) {
    stop('undefined function');
  }
  if (istensor(p1)) {
    if (istensor(p2)) {
      return d_tensor_tensor(p1, p2);
    } else {
      return d_tensor_scalar(p1, p2);
    }
  } else {
    if (istensor(p2)) {
      return d_scalar_tensor(p1, p2);
    } else {
      return d_scalar_scalar(p1, p2);
    }
  }
}

function d_scalar_scalar(p1: U, p2: U): U {
  if (issymbol(p2)) {
    return d_scalar_scalar_1(p1, p2);
  }

  // Example: d(sin(cos(x)),cos(x))
  // Replace cos(x) <- X, find derivative, then do X <- cos(x)
  const arg1 = subst(p1, p2, symbol(SECRETX)); // p1: sin(cos(x)), p2: cos(x), symbol(SECRETX): X => sin(cos(x)) -> sin(X)
  return subst(derivative(arg1, symbol(SECRETX)), symbol(SECRETX), p2); // p2:  cos(x)  =>  cos(X) -> cos(cos(x))
}

type DerivativeFunction = (p1: U, p2: Sym) => U;

function d_scalar_scalar_1(p1: U, p2: Sym): U {
  // d(x,x)?
  if (equal(p1, p2)) {
    return Constants.one;
  }

  // d(a,x)?
  if (!iscons(p1)) {
    return Constants.zero;
  }

  if (isadd(p1)) {
    return dsum(p1, p2);
  }

  switch (car(p1)) {
    case symbol(MULTIPLY):
      return dproduct(p1, p2);
    case symbol(POWER):
      return dpower(p1, p2);
    case symbol(DERIVATIVE):
      return dd(p1, p2);
    case symbol(LOG):
      return dlog(p1, p2);
    case symbol(SIN):
      return dsin(p1, p2);
    case symbol(COS):
      return dcos(p1, p2);
    case symbol(TAN):
      return dtan(p1, p2);
    case symbol(ARCSIN):
      return darcsin(p1, p2);
    case symbol(ARCCOS):
      return darccos(p1, p2);
    case symbol(ARCTAN):
      return darctan(p1, p2);
    case symbol(SINH):
      return dsinh(p1, p2);
    case symbol(COSH):
      return dcosh(p1, p2);
    case symbol(TANH):
      return dtanh(p1, p2);
    case symbol(ARCSINH):
      return darcsinh(p1, p2);
    case symbol(ARCCOSH):
      return darccosh(p1, p2);
    case symbol(ARCTANH):
      return darctanh(p1, p2);
    case symbol(ABS):
      return dabs(p1, p2);
    case symbol(SGN):
      return dsgn(p1, p2);
    // no closed form when the order depends on p2
    case symbol(HERMITE):
      return Find(cadr(p1), p2) ? dfunction(p1, p2) : dhermite(p1, p2);
    case symbol(ERF):
      return derf(p1, p2);
    case symbol(ERFC):
      return derfc(p1, p2);
    case symbol(BESSELJ):
      return Find(cadr(p1), p2) ? dfunction(p1, p2) : dbesselj(p1, p2);
    case symbol(BESSELY):
      return Find(cadr(p1), p2) ? dfunction(p1, p2) : dbessely(p1, p2);
    case symbol(FACTORIAL):
      return dfactorial(p1, p2);
    case symbol(MIN):
    case symbol(MAX):
      // limit() takes the winning argument first; where it cannot tell, a jump
      // would stop it
      return regularAtZero ? dfunction(p1, p2) : derivative(Eval(extremumCases(p1)), p2);
    default:
    // pass through
  }

  if (car(p1) === symbol(INTEGRAL)) {
    return caddr(p1) === p2
      ? derivative_of_integral(p1)
      : Eval(makeList(symbol(INTEGRAL), derivative(cadr(p1), p2), caddr(p1)));
  }
  if (car(p1) === symbol(AT) && car(cadr(p1)) === symbol(INTEGRAL)) {
    return dAntiderivativeAt(p1, p2);
  }
  if (car(p1) === symbol(DEFINT) && length(p1) === 5) {
    return ddefint(p1, p2) || dfunction(p1, p2);
  }

  // branch by branch; differentiability at the break points is not decided
  if (isPiecewise(p1)) {
    return mapPiecewiseValues(p1, (v) => derivative(v, p2));
  }

  const viaSpecial = specialDerivative(p1, (q) => derivative(q, p2), regularAtZero);
  if (viaSpecial !== undefined) {
    return viaSpecial;
  }

  return dfunction(p1, p2);
}

function dsum(p1: U, p2: Sym): U {
  const toAdd = iscons(p1) ? p1.tail().map((el) => derivative(el, p2)) : [];
  return add_all(toAdd);
}

function dproduct(p1: U, p2: Sym): U {
  const n = length(p1) - 1;
  const toAdd: U[] = [];
  for (let i = 0; i < n; i++) {
    const arr: U[] = [];
    let p3 = cdr(p1);
    for (let j = 0; j < n; j++) {
      let temp = car(p3);
      if (i === j) {
        temp = derivative(temp, p2);
      }
      arr.push(temp);
      p3 = cdr(p3);
    }
    toAdd.push(multiply_all(arr));
  }
  return add_all(toAdd);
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

function dpower(p1: U, p2: Sym): U {
  // v/u
  const arg1 = divide(caddr(p1), cadr(p1));

  // du/dx
  const deriv_1 = derivative(cadr(p1), p2);

  // log u
  const log_1 = logarithm(cadr(p1));

  // dv/dx
  const deriv_2 = derivative(caddr(p1), p2);

  // u^v
  return multiply(add(multiply(arg1, deriv_1), multiply(log_1, deriv_2)), p1);
}

function dlog(p1: U, p2: Sym): U {
  // d log|u| = u'/u as for log(u); via abs it would be sgn(u) u'/|u|
  const u = car(cadr(p1)) === symbol(ABS) ? cadr(cadr(p1)) : cadr(p1);
  return divide(derivative(u, p2), u);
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
function dd(p1: U, p2: Sym): U {
  // d(f(x,y),x)
  const p3 = derivative(cadr(p1), p2);

  if (car(p3) === symbol(DERIVATIVE)) {
    // sort dx terms
    if (lessp(caddr(p3), caddr(p1))) {
      return makeList(
        symbol(DERIVATIVE),
        makeList(symbol(DERIVATIVE), cadr(p3), caddr(p3)),
        caddr(p1)
      );
    } else {
      return makeList(
        symbol(DERIVATIVE),
        makeList(symbol(DERIVATIVE), cadr(p3), caddr(p1)),
        caddr(p3)
      );
    }
  }

  return derivative(p3, caddr(p1));
}

// derivative of a generic function
function dfunction(p1: U, p2: Sym): U {
  const p3 = cdr(p1); // p3 is the argument list for the function

  if (p3 === symbol(NIL) || Find(p3, p2)) {
    return makeList(symbol(DERIVATIVE), p1, p2);
  }
  return Constants.zero;
}

function dsin(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(deriv, cosine(cadr(p1)));
}

function dcos(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return negate(multiply(deriv, sine(cadr(p1))));
}

function dtan(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(deriv, power(cosine(cadr(p1)), integer(-2)));
}

function darcsin(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(
    deriv,
    power(subtract(Constants.one, power(cadr(p1), integer(2))), rational(-1, 2))
  );
}

function darccos(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return negate(
    multiply(
      deriv,
      power(
        subtract(Constants.one, power(cadr(p1), integer(2))),
        rational(-1, 2)
      )
    )
  );
}

//        Without simplify  With simplify
//
//  d(arctan(y/x),x)  -y/(x^2*(y^2/x^2+1))  -y/(x^2+y^2)
//
//  d(arctan(y/x),y)  1/(x*(y^2/x^2+1))  x/(x^2+y^2)
function darctan(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return simplify(
    multiply(deriv, inverse(add(Constants.one, power(cadr(p1), integer(2)))))
  );
}

function dsinh(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(deriv, ycosh(cadr(p1)));
}

function dcosh(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(deriv, ysinh(cadr(p1)));
}

function dtanh(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(deriv, power(ycosh(cadr(p1)), integer(-2)));
}

function darcsinh(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(
    deriv,
    power(add(power(cadr(p1), integer(2)), Constants.one), rational(-1, 2))
  );
}

function darccosh(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(
    deriv,
    power(add(power(cadr(p1), integer(2)), Constants.negOne), rational(-1, 2))
  );
}

function darctanh(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(
    deriv,
    inverse(subtract(Constants.one, power(cadr(p1), integer(2))))
  );
}

function dabs(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(deriv, sgn(cadr(p1)));
}

function dsgn(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(multiply(deriv, dirac(cadr(p1))), integer(2));
}

// hermite(n, x): H_n' = 2*n*H_(n-1)
function dhermite(p1: U, p2: Sym): U {
  const n = cadr(p1);
  const x = caddr(p1);
  return multiply(
    multiply(derivative(x, p2), multiply(integer(2), n)),
    hermite(x, add(n, Constants.negOne))
  );
}

// x! = Gamma(x+1)
function dfactorial(p1: U, p2: Sym): U {
  const x = cadr(p1);
  const digamma = Eval(makeList(usr_symbol('digamma'), add(x, Constants.one)));
  return multiply(multiply(p1, digamma), derivative(x, p2));
}

function derf(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(
    multiply(
      multiply(
        exponential(multiply(power(cadr(p1), integer(2)), Constants.negOne)),
        power(Constants.Pi(), rational(-1, 2))
      ),
      integer(2)
    ),
    deriv
  );
}

function derfc(p1: U, p2: Sym): U {
  const deriv = derivative(cadr(p1), p2);
  return multiply(
    multiply(
      multiply(
        exponential(multiply(power(cadr(p1), integer(2)), Constants.negOne)),
        power(Constants.Pi(), rational(-1, 2))
      ),
      integer(-2)
    ),
    deriv
  );
}

// besselj(n, x) and bessely(n, x): J0' = -J1, Jn' = J(n-1) - n/x*Jn, and the
// same for Y
function dbesselj(p1: U, p2: Sym): U {
  const [n, x] = [cadr(p1), caddr(p1)];
  if (regularAtZero && isposint(n)) {
    const neighbours = subtract(besselj(x, subtract(n, Constants.one)), besselj(x, add(n, Constants.one)));
    return multiply(multiply(rational(1, 2), derivative(x, p2)), neighbours);
  }
  return dbessel(besselj, n, x, p2);
}

function dbessely(p1: U, p2: Sym): U {
  return dbessel(bessely, cadr(p1), caddr(p1), p2);
}

function dbessel(f: (x: U, n: U) => U, n: U, x: U, p2: Sym): U {
  const deriv = derivative(x, p2);
  if (isZeroAtomOrTensor(n)) {
    return negate(multiply(deriv, f(x, Constants.one)));
  }
  return multiply(
    deriv,
    subtract(f(x, subtract(n, Constants.one)), multiply(divide(n, x), f(x, n)))
  );
}

// Leibniz: d/dx int_a^b f(t,x) dt = f(b,x)*b' - f(a,x)*a' + int_a^b df/dx dt.
// undefined when the last integral has no solution.
function ddefint(p1: U, p2: Sym): U | undefined {
  const [f, t, a, b] = (p1 as Cons).tail();
  const at = (bound: U) => {
    const slope = derivative(bound, p2);
    return isZeroAtomOrTensor(slope) ? slope : multiply(Eval(subst(f, t, bound)), slope);
  };
  const df = t === p2 ? Constants.zero : derivative(f, p2);
  try {
    const inner = isZeroAtomOrTensor(df) ? df : Eval(makeList(symbol(DEFINT), df, t, a, b));
    return add(subtract(at(b), at(a)), inner);
  } catch (e) {
    check_esc_flag();
    return undefined;
  }
}

// at(integral(f,t),t,v), the antiderivative at t = v: f(v)*v' plus the
// derivative of f with respect to a parameter
function dAntiderivativeAt(p1: U, p2: Sym): U {
  const [F, t, v] = (p1 as Cons).tail();
  const slope = derivative(v, p2);
  const chain = isZeroAtomOrTensor(slope) ? slope : multiply(Eval(subst(cadr(F), t, v)), slope);
  return t === p2 ? chain : add(chain, at(derivative(F, p2), t, v));
}

function derivative_of_integral(p1: U): U {
  return cadr(p1);
}
