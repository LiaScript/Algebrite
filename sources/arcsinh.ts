import {
  ARCSINH,
  cadr,
  car,
  Constants,
  isdouble,
  SINH,
  U
} from '../runtime/defs';
import { symbol } from "../runtime/symbol";
import { double } from './bignum';
import { Eval } from './eval';
import { isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { requireDimensionless } from './quantity';

/* arcsinh =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
x

General description
-------------------
Returns the inverse hyperbolic sine of x.

*/
export function Eval_arcsinh(x: U) {
    return arcsinh(requireDimensionless(Eval(cadr(x)), 'arcsinh'));
}

function arcsinh(x: U): U {
  if (car(x) === symbol(SINH)) {
    return cadr(x);
  }

  if (isdouble(x)) {
    return double(Math.asinh(x.d)); // log(x+sqrt(x^2+1)) is log(0) for -10^9
  }

  if (isZeroAtomOrTensor(x)) {
    return Constants.zero;
  }

  return makeList(symbol(ARCSINH), x);
}
