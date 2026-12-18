import {
  ARCTANH,
  ARCCOSH,
  ARCSINH,
  cadr,
  car,
  Constants,
  isdouble,
  SINH,
  U
} from '../runtime/defs';
import { symbol } from "../runtime/symbol";
import { subtract } from './add';
import { double, integer, rational } from './bignum';
import { Eval } from './eval';
import { isnegative, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { divide, negate } from './multiply';
import { power } from './power';
import { requireDimensionless } from './quantity';
import { rootOneMinusSquare } from './sin';

//            exp(x) - exp(-x)
//  sinh(x) = ----------------
//                   2
export function Eval_sinh(p1: U) {
  return ysinh(requireDimensionless(Eval(cadr(p1)), 'sinh'));
}

export function ysinh(p1: U): U {
  if (car(p1) === symbol(ARCSINH)) {
    return cadr(p1);
  }
  if (car(p1) === symbol(ARCCOSH)) {
    return power(subtract(power(cadr(p1), integer(2)), Constants.one), rational(1, 2));
  }
  if (car(p1) === symbol(ARCTANH)) {
    return divide(cadr(p1), rootOneMinusSquare(cadr(p1)));
  }
  if (isdouble(p1)) {
    return double(Math.sinh(p1.d));
  }
  if (isZeroAtomOrTensor(p1)) {
    return Constants.zero;
  }
  if (isnegative(p1) && !isnegative(negate(p1))) {
    return negate(makeList(symbol(SINH), negate(p1)));
  }
  return makeList(symbol(SINH), p1);
}
