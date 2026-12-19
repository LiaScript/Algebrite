import { isInteger } from './assume';
import {
  cadr,
  CEILING,
  Constants,
  isdouble,
  isNumericAtom,
  Num,
  U
} from '../runtime/defs';
import { symbol } from "../runtime/symbol";
import { add } from './add';
import { double } from './bignum';
import { Eval } from './eval';
import { isinteger, isnegativenumber } from './is';
import { makeList } from './list';
import { mdiv } from './mmul';
import { constantFloor } from './floor';
import { negate } from './multiply';
import { mapQuantity } from './quantity';

/* ceiling =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
x

General description
-------------------

Returns the smallest integer not less than x.

*/
export function Eval_ceiling(p1: U) {
  const arg = Eval(cadr(p1));
  return mapQuantity(arg, ceiling) || ceiling(arg);
}

function ceiling(p1: U): U {
  return yyceiling(p1);
}

function yyceiling(p1: U): U {
  if (!isNumericAtom(p1)) {
    // an integer by the assumptions, e.g. n or n^2+1 for integer n
    if (isInteger(p1)) {
      return p1;
    }
    const n = constantFloor(negate(p1));
    return n ? negate(n) : makeList(symbol(CEILING), p1);
  }

  if (isdouble(p1)) {
    return double(Math.ceil(p1.d));
  }

  if (isinteger(p1)) {
    return p1;
  }

  let result: U = new Num(mdiv(p1.q.a, p1.q.b));
  if (!isnegativenumber(p1)) {
    result = add(result, Constants.one);
  }
  return result;
}
