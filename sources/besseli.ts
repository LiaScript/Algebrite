import { BESSELI, caddr, cadr, Constants, INF, isdouble, isNumericAtom, U } from '../runtime/defs';
import { besselI } from '../runtime/otherCFunctions';
import { stop } from '../runtime/run';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { isInteger } from './assume';
import { hasClosedForm } from './besselj';
import { double, integer, nativeDouble, nativeInt, rational } from './bignum';
import { ycosh } from './cosh';
import { Eval } from './eval';
import { infinitySign } from './infinity';
import { isnegativenumber, isnegativeterm, ispositivenumber, isplusone, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { checkArgCount } from './misc';
import { divide, multiply, negate } from './multiply';
import { power } from './power';
import { ysinh } from './sinh';

// besseli(n,x), the modified Bessel function of the first kind, the order
// first like besselj: I_n(x) = sum (x/2)^(2k+n)/(k! Gamma(n+k+1))
export function Eval_besseli(p1: U): U {
  checkArgCount(p1, 2);
  return besseli(Eval(caddr(p1)), Eval(cadr(p1)));
}

export function besseli(x: U, N: U): U {
  if (isdouble(N) && Math.abs(N.d) % 1 === 0.5) {
    N = rational(2 * N.d, 2); // beside a decimal x the order comes as 0.5
  }
  const n = nativeInt(N);
  if (isdouble(x) && (!isNaN(n) || (isNumericAtom(N) && x.d > 0))) {
    return double(besselI(nativeDouble(N), x.d));
  }
  // I_n(-x) = (-x)^n/x^n I_n(x), (-1)^n for integer n
  if ((infinitySign(x) < 0 || isnegativeterm(x)) && isInteger(N) === true) {
    return multiply(power(Constants.negOne, N), besseli(negate(x), N));
  }
  if (isnegativeterm(x) && isNumericAtom(N)) {
    return multiply(multiply(power(x, N), power(negate(x), negate(N))), besseli(negate(x), N));
  }
  if (infinitySign(x) > 0) {
    return symbol(INF);
  }
  if (isZeroAtomOrTensor(x)) {
    if (isZeroAtomOrTensor(N)) {
      return Constants.one;
    }
    if (!isNaN(n) || ispositivenumber(N)) {
      return Constants.zero;
    }
    if (isnegativenumber(N)) {
      stop('divide by zero'); // the pole: 0*besseli(-1/3,0) is not 0
    }
  }
  if (hasClosedForm(N, x)) {
    return halfOrder(x, N);
  }
  if (isnegativeterm(N) && isInteger(N) === true) {
    return besseli(x, negate(N));
  }
  return makeList(usr_symbol(BESSELI), N, x);
}

// I_(1/2) = sqrt(2/(pi x)) sinh(x), I_(-1/2) = sqrt(2/(pi x)) cosh(x), the
// others from I_(n-1) - I_(n+1) = 2n/x I_n
function halfOrder(x: U, N: U): U {
  const twice = multiply(integer(2), N);
  if (isplusone(twice) || isplusone(negate(twice))) {
    const front = power(divide(integer(2), multiply(Constants.Pi(), x)), rational(1, 2));
    return multiply(front, isplusone(twice) ? ysinh(x) : ycosh(x));
  }
  const s = integer(isnegativeterm(N) ? -1 : 1);
  const inner = subtract(N, s);
  const factor = divide(multiply(integer(-2), multiply(s, inner)), x);
  return add(besseli(x, subtract(inner, s)), multiply(factor, besseli(x, inner)));
}
