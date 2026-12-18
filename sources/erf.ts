import { cadr, Constants, defs, ERF, isdouble, U } from '../runtime/defs';
import { symbol } from "../runtime/symbol";
import { double } from './bignum';
import { erfc } from './erfc';
import { Eval } from './eval';
import { zzfloat } from './float';
import { isfloating, isnegativeterm, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { divide, multiply, negate } from './multiply';
import { checkArgCount } from './misc';

/* erf =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Authors
-------
philippe.billet@noos.fr

Parameters
----------
x

General description
-------------------
Error function erf(x).
erf(-x)=erf(x)

*/
export function Eval_erf(p1: U) {
  checkArgCount(p1, 1);
  return yerf(Eval(cadr(p1)));
}

function yerf(p1: U): U {
  if (isdouble(p1)) {
    return double(1.0 - erfc(p1.d));
  }

  if (isZeroAtomOrTensor(p1)) {
    return Constants.zero;
  }

  if (isnegativeterm(p1)) {
    return negate(makeList(symbol(ERF), negate(p1)));
  }

  // erf(i*y) = i*erfi(y)
  if (defs.evaluatingAsFloats || isfloating(p1)) {
    const y = zzfloat(divide(p1, Constants.imaginaryunit));
    if (isdouble(y)) {
      return multiply(double(erfi(y.d)), Constants.imaginaryunit);
    }
  }

  return makeList(symbol(ERF), p1);
}

// 2/sqrt(pi) * sum y^(2k+1)/(k!*(2k+1)), all terms of one sign
function erfi(y: number): number {
  let term = y;
  let sum = y;
  for (let k = 1; isFinite(sum) && Math.abs(term) > 1e-17 * Math.abs(sum); k++) {
    term *= (y * y) / k;
    sum += term / (2 * k + 1);
  }
  return (2 / Math.sqrt(Math.PI)) * sum;
}
