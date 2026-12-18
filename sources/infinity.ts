import {
  ABS,
  ARCCOSH,
  ARCSINH,
  ARCTAN,
  caddr,
  cadr,
  car,
  CEILING,
  Constants,
  COSH,
  ERF,
  ERFC,
  FACTORIAL,
  FLOOR,
  INF,
  iscons,
  isdouble,
  ismultiply,
  issymbol,
  LOG,
  ROUND,
  SGN,
  SINH,
  TANH,
  U
} from '../runtime/defs';
import { symbol } from '../runtime/symbol';
import { integer, rational } from './bignum';
import { zzfloat } from './float';
import { isminusone } from './is';
import { length } from './misc';
import { multiply, negate } from './multiply';

// 1 for inf, -1 for -inf, 0 for anything else
export function infinitySign(p: U): number {
  if (p === symbol(INF)) {
    return 1;
  }
  return ismultiply(p) && length(p) === 3 && isminusone(cadr(p)) && caddr(p) === symbol(INF)
    ? -1
    : 0;
}

// f(inf) or f(-inf) for a function of one argument, undefined when it has no
// value (sin) or none is known here
export function valueAtInfinity(f: U, sign: number): U | undefined {
  const inf = symbol(INF);
  const name = issymbol(f) ? f.printname : '';
  const s = integer(sign);
  switch (name) {
    case ARCTAN:
    case 'Si':
      return multiply(rational(sign, 2), Constants.Pi());
    case TANH:
    case ERF:
    case SGN:
      return s;
    case 'fresnels':
    case 'fresnelc':
      return rational(sign, 2);
    case ERFC:
      return integer(1 - sign);
    case SINH:
    case ARCSINH:
    case FLOOR:
    case CEILING:
    case ROUND:
      return sign > 0 ? inf : negate(inf);
    case COSH:
    case ABS:
      return inf;
    case 'Ei':
      return sign > 0 ? inf : Constants.zero;
  }
  if (sign < 0) {
    return undefined;
  }
  switch (name) {
    case LOG:
    case ARCCOSH:
    case FACTORIAL:
    case 'Gamma':
    case 'digamma':
    case 'lambertw':
    case 'harmonic':
      return inf;
    case 'Ci':
      return Constants.zero;
    case 'zeta':
      return Constants.one;
  }
  return undefined;
}

// The result p of a function call: f(inf) and -f(inf), as the odd functions
// return it for -inf, by their value.
export function settleInfinity(p: U): U {
  if (!iscons(p)) {
    return p;
  }
  if (ismultiply(p)) {
    const call = caddr(p);
    const r = isminusone(cadr(p)) && length(p) === 3 ? settleInfinity(call) : call;
    return r === call ? p : negate(r);
  }
  const arg = cadr(p);
  if (length(p) === 2 && isdouble(arg) && Math.abs(arg.d) === Infinity) {
    const value = valueAtInfinity(car(p), Math.sign(arg.d));
    return value ? zzfloat(value) : p;
  }
  const sign = length(p) === 2 ? infinitySign(arg) : 0;
  return (sign !== 0 && valueAtInfinity(car(p), sign)) || p;
}
