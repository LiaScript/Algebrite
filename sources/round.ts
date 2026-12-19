import { isInteger } from './assume';
import {
  caddr,
  cadr,
  defs,
  isdouble,
  isNumericAtom,
  NIL,
  ROUND,
  U
} from '../runtime/defs';
import { stop } from '../runtime/run';
import { symbol } from "../runtime/symbol";
import { add } from './add';
import { double, integer, nativeInt, rational } from './bignum';
import { decimalsToFractions, hasDouble } from './decimals';
import { Eval } from './eval';
import { zzfloat } from './float';
import { constantFloor, yfloor } from './floor';
import { isinteger } from './is';
import { makeList } from './list';
import { divide, multiply } from './multiply';
import { power } from './power';
import { mapQuantity } from './quantity';

export function Eval_round(p1: U) {
  const arg = Eval(cadr(p1));
  const digits = Eval(caddr(p1));
  if (digits === symbol(NIL)) {
    return mapQuantity(arg, yround) || yround(arg);
  }
  const n = isNumericAtom(digits) ? nativeInt(digits) : NaN;
  if (isNaN(n)) {
    stop('round: the number of digits must be an integer');
  }
  const round = (p: U) => roundDigits(p, n);
  return mapQuantity(arg, round) || round(arg);
}

// round(2.567,2) = 2.57 in exact arithmetic: 2.675*100 is 267.49999999999997
// in floats. round(x,2) is round(100*x)/100.
function roundDigits(p1: U, n: number): U {
  const scale = power(integer(10), integer(n));
  const r = divide(yround(multiply(decimalsToFractions(p1), scale)), scale);
  return hasDouble(p1) || defs.evaluatingAsFloats ? zzfloat(r) : r;
}

function yround(p1: U): U {
  if (!isNumericAtom(p1)) {
    // an integer by the assumptions, e.g. n or n^2+1 for integer n
    return isInteger(p1)
      ? p1
      : constantFloor(add(p1, rational(1, 2))) || makeList(symbol(ROUND), p1);
  }

  if (isdouble(p1)) {
    return double(Math.round(p1.d));
  }

  if (isinteger(p1)) {
    return p1;
  }

  // exact, like Math.round: floor(x + 1/2)
  return yfloor(add(p1, rational(1, 2)));
}
