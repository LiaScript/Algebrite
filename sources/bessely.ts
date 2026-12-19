import {
  BESSELY,
  caddr,
  cadr,
  Constants,
  isdouble,
  isNumericAtom,
  isrational,
  U
} from '../runtime/defs';
import { stop } from '../runtime/run';
import { yn } from '../runtime/otherCFunctions';
import { symbol } from "../runtime/symbol";
import { isInteger } from './assume';
import { double, nativeDouble, nativeInt } from './bignum';
import { Eval } from './eval';
import { infinitySign } from './infinity';
import { isnegativeterm, ispositivenumber, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { multiply, negate } from './multiply';
import { power } from './power';
import { checkArgCount } from './misc';

/* bessely =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
n,x

General description
-------------------

Bessel function of second kind.

*/
export function Eval_bessely(p1: U) {
  checkArgCount(p1, 2);
  // bessely(n, x): order first, then the argument
  return bessely(Eval(caddr(p1)), Eval(cadr(p1)));
}

export function bessely(p1: U, p2: U): U {
  return yybessely(p1, p2);
}

function yybessely(X: U, N: U): U {
  const n = nativeInt(N);

  if (isdouble(X) && (!isNaN(n) || (isNumericAtom(N) && X.d > 0))) {
    return double(yn(nativeDouble(N), X.d));
  }

  // the pole, like bessely(0,0.0): left symbolic, x*bessely(1,x) was 0 at 0
  if (isZeroAtomOrTensor(X) && (!isNaN(n) || ispositivenumber(N))) {
    stop('bessely: x must be positive');
  }

  if (isrational(N) && infinitySign(X) > 0) {
    return Constants.zero;
  }

  if (isnegativeterm(N) && isInteger(N) === true) {
    return multiply(
      power(Constants.negOne, N),
      makeList(symbol(BESSELY), negate(N), X)
    );
  }

  return makeList(symbol(BESSELY), N, X);
}
