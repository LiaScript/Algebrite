import {
  ARCTANH,
  ARCSINH,
  ARCCOSH,
  cadr,
  car,
  Constants,
  COSH,
  isdouble,
  U
} from '../runtime/defs';
import { symbol } from "../runtime/symbol";
import { add } from './add';
import { double, integer, rational } from './bignum';
import { Eval } from './eval';
import { isnegative, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { divide, negate } from './multiply';
import { power } from './power';
import { requireDimensionless } from './quantity';
import { rootOneMinusSquare } from './sin';

/* cosh =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
x

General description
-------------------
Returns the hyperbolic cosine of x

```
            exp(x) + exp(-x)
  cosh(x) = ----------------
                   2
```

*/
export function Eval_cosh(p1: U) {
  return ycosh(requireDimensionless(Eval(cadr(p1)), 'cosh'));
}

export function ycosh(p1: U): U {
  if (car(p1) === symbol(ARCCOSH)) {
    return cadr(p1);
  }
  if (car(p1) === symbol(ARCSINH)) {
    return power(add(power(cadr(p1), integer(2)), Constants.one), rational(1, 2));
  }
  if (car(p1) === symbol(ARCTANH)) {
    return divide(Constants.one, rootOneMinusSquare(cadr(p1)));
  }
  if (isdouble(p1)) {
    let d = Math.cosh(p1.d);
    if (Math.abs(d) < 1e-10) {
      d = 0.0;
    }
    return double(d);
  }
  if (isZeroAtomOrTensor(p1)) {
    return Constants.one;
  }
  return makeList(symbol(COSH), isnegative(p1) && !isnegative(negate(p1)) ? negate(p1) : p1);
}
