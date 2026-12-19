import { caddr, cadr, car, Constants, Cons, INF, iscons, isdouble, isNumericAtom, MOD, Num, U } from '../runtime/defs';
import { Find } from '../runtime/find';
import { stop } from '../runtime/run';
import { symbol } from '../runtime/symbol';
import { subtract } from './add';
import { hasSymbol, isInteger } from './assume';
import { integer, nativeInt } from './bignum';
import { decimalsToFractions, hasDouble } from './decimals';
import { Eval } from './eval';
import { zzfloat } from './float';
import { constantFloor, yfloor } from './floor';
import { isinteger, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { mmod } from './mmul';
import { divide, multiply } from './multiply';
import { simplify } from './simplify';

// mod(a,b) = a-b*floor(a/b) for real numbers: the result takes the sign of
// the divisor, as in Maxima, Mathematica and SymPy: mod(-7,3) = 2
export function Eval_mod(p1: U) {
  const arg1 = Eval(cadr(p1));
  let arg2 = Eval(caddr(p1));
  return mod(arg1, arg2);
}

function mod(p1: U, p2: U): U {
  if (isZeroAtomOrTensor(p2)) {
    stop('mod function: divide by zero');
  }

  if (Find(p1, symbol(INF)) || Find(p2, symbol(INF))) {
    return makeList(symbol(MOD), p1, p2);
  }

  // mod(k*m, m) = 0 for integers k and m, with k known from the assumptions
  if (!isNumericAtom(p1) && !hasSymbol(p2) && isInteger(divide(p1, p2))) {
    return Constants.zero;
  }

  // 2.0 counts as the integer 2
  const [a, b] = [p1, p2].map((p) => (isdouble(p) && !isNaN(nativeInt(p)) ? integer(nativeInt(p)) : p));
  if (isinteger(a) && isinteger(b)) {
    // mmod truncates (sign of the dividend)
    const r = mmod((a as Num).q.a, (b as Num).q.a);
    const flip = !r.isZero() && r.isNegative() !== (b as Num).q.a.isNegative();
    return new Num(flip ? r.add((b as Num).q.a) : r);
  }

  // decimals as fractions: mod(0.3,0.1) is 0
  const isDecimal = hasDouble(a) || hasDouble(b);
  const [f, g] = [a, b].map(decimalsToFractions);
  const ratio = divide(f, g);
  const turns = isNumericAtom(ratio) ? yfloor(ratio) : constantFloor(ratio);
  if (turns === undefined || hasDouble(ratio)) {
    return makeList(symbol(MOD), p1, p2); // a symbol, not real, inf
  }
  const rest = subtract(f, multiply(g, turns));
  const value = isZeroAtomOrTensor(simplify(rest)) ? Constants.zero : rest;
  return isDecimal ? zzfloat(value) : value;
}

// every mod of X in p as f-g*floor(f/g), for what has rules for floor
export function modAsFloor(p: U, X: U): U {
  const walk = (q: U): U => {
    if (!iscons(q) || !Find(q, X)) {
      return q;
    }
    const [f, ...args] = [car(q), ...(q as Cons).tail().map(walk)];
    return f === symbol(MOD)
      ? subtract(args[0], multiply(args[1], yfloor(divide(args[0], args[1]))))
      : makeList(f, ...args);
  };
  return Find(p, symbol(MOD)) ? Eval(walk(p)) : p;
}
