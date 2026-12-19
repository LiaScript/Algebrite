import { hasSymbol, isInteger } from './assume';
import {
  cadr,
  Constants,
  FLOOR,
  isdouble,
  isNumericAtom,
  isstr,
  istensor,
  Num,
  U
} from '../runtime/defs';
import { symbol } from "../runtime/symbol";
import { add, subtract } from './add';
import { certifiedFloor } from './bigfloat';
import { double } from './bignum';
import { decimalsToFractions, hasDouble } from './decimals';
import { Eval } from './eval';
import { zzfloat } from './float';
import { isinteger, isnegativenumber, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { mdiv } from './mmul';
import { mapQuantity } from './quantity';
import { simplify } from './simplify';

export function Eval_floor(p1: U) {
  const arg = Eval(cadr(p1));
  return mapQuantity(arg, yfloor) || yfloor(arg);
}

export function yfloor(p1: U): U {
  return yyfloor(p1);
}

function yyfloor(p1: U): U {
  if (!isNumericAtom(p1)) {
    // an integer by the assumptions, e.g. n or n^2+1 for integer n
    return isInteger(p1) ? p1 : constantFloor(p1) || makeList(symbol(FLOOR), p1);
  }

  if (isdouble(p1)) {
    return double(Math.floor(p1.d));
  }

  if (isinteger(p1)) {
    return p1;
  }

  let p3: U = new Num(mdiv(p1.q.a, p1.q.b));

  if (isnegativenumber(p1)) {
    p3 = add(p3, Constants.negOne);
  }
  return p3;
}

// floor of a constant such as 1000/pi from certified digits, never from a
// double; undefined when it is undecided or p has symbols
export function constantFloor(p: U): U | undefined {
  if (hasSymbol(p) || istensor(p) || isstr(p)) {
    return undefined;
  }
  const exact = decimalsToFractions(p);
  const ns = certifiedFloor(exact) || [];
  const n = ns.length < 2 || isZeroAtomOrTensor(simplify(subtract(exact, ns[1]))) ? ns[ns.length - 1] : undefined;
  return n && hasDouble(p) ? zzfloat(n) : n;
}
