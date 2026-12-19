import { BESSELK, caddr, cadr, Constants, isdouble, isNumericAtom, U } from '../runtime/defs';
import { besselK } from '../runtime/otherCFunctions';
import { stop } from '../runtime/run';
import { usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { hasClosedForm } from './besselj';
import { double, integer, nativeDouble, rational } from './bignum';
import { Eval } from './eval';
import { infinitySign } from './infinity';
import { isnegativeterm, isplusone, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { checkArgCount, exponential } from './misc';
import { divide, multiply, negate } from './multiply';
import { power } from './power';

// besselk(n,x), the modified Bessel function of the second kind:
// K_n = pi/2 (I_(-n) - I_n)/sin(n pi), for whole n the limit of it
export function Eval_besselk(p1: U): U {
  checkArgCount(p1, 2);
  return besselk(Eval(caddr(p1)), Eval(cadr(p1)));
}

export function besselk(x: U, N: U): U {
  if (isZeroAtomOrTensor(x)) {
    stop('besselk: x must be positive'); // the pole, as in bessely
  }
  if (isdouble(x) && x.d > 0 && isNumericAtom(N)) {
    return double(besselK(nativeDouble(N), x.d));
  }
  if (isnegativeterm(N)) {
    return besselk(x, negate(N));
  }
  if (infinitySign(x) > 0) {
    return Constants.zero;
  }
  if (!isnegativeterm(x) && hasClosedForm(N, x)) {
    return halfOrder(x, N);
  }
  return makeList(usr_symbol(BESSELK), N, x);
}

// K_(1/2) = sqrt(pi/(2 x)) exp(-x) = K_(-1/2), then K_(n+1) = K_(n-1) + 2n/x K_n
function halfOrder(x: U, N: U): U {
  if (isplusone(multiply(integer(2), N))) {
    const front = power(divide(Constants.Pi(), multiply(integer(2), x)), rational(1, 2));
    return multiply(front, exponential(negate(x)));
  }
  const inner = subtract(N, Constants.one);
  const factor = divide(multiply(integer(2), inner), x);
  return add(besselk(x, subtract(inner, Constants.one)), multiply(factor, besselk(x, inner)));
}
