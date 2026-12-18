import { cadr, Constants, ERFC, isdouble, U } from '../runtime/defs';
import { symbol } from "../runtime/symbol";
import { double } from './bignum';
import { Eval } from './eval';
import { isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { checkArgCount } from './misc';

//-----------------------------------------------------------------------------
//
//  Author : philippe.billet@noos.fr
//
//  erfc(x)
//
//-----------------------------------------------------------------------------
export function Eval_erfc(p1: U) {
  checkArgCount(p1, 1);
  return yerfc(Eval(cadr(p1)));
}

function yerfc(p1: U): U {
  if (isdouble(p1)) {
    const d = erfc(p1.d);
    return double(d);
  }

  if (isZeroAtomOrTensor(p1)) {
    return Constants.one;
  }

  return makeList(symbol(ERFC), p1);
}

// erf(x) = 2 x exp(-x^2)/sqrt(pi) * sum (2 x^2)^k/(1*3*...*(2k+1)): only
// positive terms, so full relative accuracy, also for tiny x
export function erf(x: number): number {
  if (Math.abs(x) > 2) {
    return x > 0 ? 1 - erfc(x) : erfc(-x) - 1;
  }
  let term = x;
  let sum = x;
  for (let k = 1; Math.abs(term) > 1e-17 * Math.abs(sum); k++) {
    term *= (2 * x * x) / (2 * k + 1);
    sum += term;
  }
  return (2 / Math.sqrt(Math.PI)) * Math.exp(-x * x) * sum;
}

// above 1 the continued fraction exp(-x^2)/sqrt(pi)/(x+(1/2)/(x+1/(x+(3/2)/...)))
// since 1-erf(x) has lost its digits there
export function erfc(x: number): number {
  if (!(x > 1)) {
    return 1 - erf(x);
  }
  if (x > 28) {
    return 0; // below the smallest double
  }
  let f = x;
  for (let k = 200; k > 0; k--) {
    f = x + k / 2 / f;
  }
  // x^2 = y^2+(x-y)*(x+y) with y^2 exact: the rounding error of x^2 counts in exp
  const y = Math.round(x * 16) / 16;
  return (Math.exp(-y * y) * Math.exp(-(x - y) * (x + y))) / (Math.sqrt(Math.PI) * f);
}
