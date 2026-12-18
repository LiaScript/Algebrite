import {
  ARCCOSH,
  ARCSINH,
  ARCTANH,
  cadr,
  car,
  Constants,
  isdouble,
  TANH,
  U
} from '../runtime/defs';
import { symbol } from "../runtime/symbol";
import { add, subtract } from './add';
import { double, integer, rational } from './bignum';
import { Eval } from './eval';
import { isnegative, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { divide, negate } from './multiply';
import { power } from './power';
import { requireDimensionless } from './quantity';

//             exp(2 x) - 1
//  tanh(x) = --------------
//             exp(2 x) + 1
export function Eval_tanh(p1: U) {
  return tanh(requireDimensionless(Eval(cadr(p1)), 'tanh'));
}

function tanh(p1: U): U {
  if (car(p1) === symbol(ARCTANH)) {
    return cadr(p1);
  }
  if (car(p1) === symbol(ARCSINH)) {
    return divide(cadr(p1), power(add(power(cadr(p1), integer(2)), Constants.one), rational(1, 2)));
  }
  if (car(p1) === symbol(ARCCOSH)) {
    return divide(power(subtract(power(cadr(p1), integer(2)), Constants.one), rational(1, 2)), cadr(p1));
  }
  if (isdouble(p1)) {
    return double(Math.tanh(p1.d));
  }
  if (isZeroAtomOrTensor(p1)) {
    return Constants.zero;
  }
  if (isnegative(p1) && !isnegative(negate(p1))) {
    return negate(makeList(symbol(TANH), negate(p1)));
  }
  return makeList(symbol(TANH), p1);
}
