import {
  BESSELJ,
  caddr,
  cadr,
  Constants,
  defs,
  isdouble,
  isNumericAtom,
  isrational,
  MEQUAL,
  MSIGN,
  NUM,
  Num,
  PI,
  U
} from '../runtime/defs';
import { jn } from '../runtime/otherCFunctions';
import { stop } from '../runtime/run';
import { symbol } from "../runtime/symbol";
import { subtract } from './add';
import { isInteger } from './assume';
import { double, integer, nativeDouble, nativeInt, rational } from './bignum';
import { cosine } from './cos';
import { Eval } from './eval';
import { infinitySign } from './infinity';
import { isinteger, isnegativenumber, isnegativeterm, ispositivenumber, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { divide, multiply, negate } from './multiply';
import { power } from './power';
import { sine } from './sin';
import { checkArgCount } from './misc';

/* besselj =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
n,x

General description
-------------------

Returns a solution to the Bessel differential equation (Bessel function of first kind).

Recurrence relation:

  besselj(n,x) = (2/x) (n-1) besselj(n-1,x) - besselj(n-2,x)

  besselj(1/2,x) = sqrt(2/pi/x) sin(x)

  besselj(-1/2,x) = sqrt(2/pi/x) cos(x)

For negative n, reorder the recurrence relation as:

  besselj(n-2,x) = (2/x) (n-1) besselj(n-1,x) - besselj(n,x)

Substitute n+2 for n to obtain

  besselj(n,x) = (2/x) (n+1) besselj(n+1,x) - besselj(n+2,x)

Examples:

  besselj(3/2,x) = (1/x) besselj(1/2,x) - besselj(-1/2,x)

  besselj(-3/2,x) = -(1/x) besselj(-1/2,x) - besselj(1/2,x)

*/
export function Eval_besselj(p1: U) {
  checkArgCount(p1, 2);
  // besselj(n, x): order first, then the argument
  return besselj(Eval(caddr(p1)), Eval(cadr(p1)));
}

export function besselj(p1: U, p2: U): U {
  return yybesselj(p1, p2);
}

// Orders n+1/2 in terms of sin and cos, besseli and besselk with exp: up to
// 41/2, the recursion takes twice as long for every step, and not for a
// number x below the order, where the terms cancel: float(besselj(21/2,1/100))
// was wrong.
export function hasClosedForm(N: U, X: U): N is Num {
  if (N.k !== NUM || !MEQUAL(N.b, 2)) {
    return false;
  }
  const n = Math.abs(nativeDouble(N));
  return n === 0.5 || (n < 21 && !(isNumericAtom(X) && Math.abs(nativeDouble(X)) < n));
}

function yybesselj(X: U, N: U): U {
  const n = nativeInt(N);

  // numerical result
  if (isdouble(X) && (!isNaN(n) || (isNumericAtom(N) && X.d > 0))) {
    return double(jn(nativeDouble(N), X.d));
  }

  // the oscillation dies off like 1/sqrt(x)
  if (isrational(N) && (infinitySign(X) > 0 || (infinitySign(X) < 0 && isinteger(N)))) {
    return Constants.zero;
  }

  // besselj(0,0) = 1
  if (isZeroAtomOrTensor(X) && isZeroAtomOrTensor(N)) {
    return Constants.one;
  }

  // J_n(0) = 0 for integer n != 0 and for n > 0
  if (isZeroAtomOrTensor(X) && (!isNaN(n) || ispositivenumber(N))) {
    return Constants.zero;
  }

  if (isZeroAtomOrTensor(X) && isnegativenumber(N)) {
    stop('divide by zero'); // the pole: 0*besselj(-1/3,0) is not 0
  }

  // J_n(-x) = (-x)^n/x^n J_n(x), also for (2/(pi*x))^(1/2) below
  if (isnegativeterm(X)) {
    return multiply(
      multiply(power(X, N), power(negate(X), negate(N))),
      besselj(negate(X), N)
    );
  }

  // half arguments
  if (hasClosedForm(N, X)) {
    // n = 1/2
    if (MEQUAL(N.q.a, 1)) {
      const twoOverPi = defs.evaluatingAsFloats
        ? double(2.0 / Math.PI)
        : divide(integer(2), symbol(PI));
      return multiply(power(divide(twoOverPi, X), rational(1, 2)), sine(X));
    }

    // n = -1/2
    if (MEQUAL(N.q.a, -1)) {
      const twoOverPi = defs.evaluatingAsFloats
        ? double(2.0 / Math.PI)
        : divide(integer(2), symbol(PI));
      return multiply(power(divide(twoOverPi, X), rational(1, 2)), cosine(X));
    }

    // J_n(x) = (2/x) (n-sgn(n)) J_(n-sgn(n))(x) - J_(n-2*sgn(n))(x)
    const SGN = integer(MSIGN(N.q.a));

    return subtract(
      multiply(
        multiply(divide(integer(2), X), subtract(N, SGN)),
        besselj(X, subtract(N, SGN))
      ),
      besselj(X, subtract(N, multiply(integer(2), SGN)))
    );
  }

  if (isnegativeterm(N) && isInteger(N) === true) {
    return multiply(
      power(Constants.negOne, N),
      makeList(symbol(BESSELJ), negate(N), X)
    );
  }

  return makeList(symbol(BESSELJ), N, X);
}
