import bigInt from 'big-integer';
import {
  cadr,
  car,
  Cons,
  defs,
  iscons,
  isdouble,
  isNumericAtom,
  isrational,
  issymbol,
  istensor,
  noFloats,
  Num,
  SETQ,
  TESTEQ,
  TESTGE,
  TESTGT,
  TESTLE,
  TESTLT,
  U
} from '../runtime/defs';
import { get_binding, symbol } from '../runtime/symbol';
import { bignum_float, rational } from './bignum';
import { Eval } from './eval';
import { zzfloat } from './float';
import { isinteger } from './is';
import { makeList } from './list';
import { build_tensor } from './scan';
import { copy_tensor } from './tensor';

// Polynomial algorithms need exact numbers: gcd, factor and roots stop on
// float coefficients, recurse without end or miss that 0.1*x+0.2*x is 0.3*x.
// So decimal numbers are taken as fractions and the result is decimal again.

// f(args) that way, also inside float(), where 1 turns into 1.0 on the way
export function withFractions<T extends U[]>(f: (...args: T) => U, ...args: T): U {
  if (args.every(isNumericAtom) || !(defs.evaluatingAsFloats || args.some(hasDouble))) {
    return f(...args);
  }
  return zzfloat(noFloats(f, ...(args.map(decimalsToFractions) as T)));
}

// solve, roots, factor, ... with decimal numbers in their first argument: 0.5
// is taken as 1/2, the exact algorithm runs and its result is converted back.
// The numbers may also come out of variables and functions, so each side is
// evaluated here; not the equation itself, x+y=3 would define a function.
export function withDecimals(f: (p1: U) => U): (p1: U) => U {
  return (p1) => {
    let found = false;
    const exact = (p: U): U => {
      found = found || hasDouble(p);
      return decimalsToFractions(p);
    };
    const relations = [SETQ, TESTEQ, TESTLT, TESTLE, TESTGT, TESTGE];
    const sides = (p: U): U => {
      if (istensor(p)) {
        return p.ndim === 1 ? build_tensor(p.elem.map(sides)) : p;
      }
      if (iscons(p) && relations.some((op) => car(p) === symbol(op))) {
        return makeList(car(p), ...p.tail().map((q) => exact(Eval(q))));
      }
      // a name may stand for an equation or a list of them
      const value = Eval(p);
      return issymbol(p) && value !== p ? sides(value) : exact(value);
    };
    const equation = sides(exact(cadr(p1)));
    if (!found) {
      return f(p1);
    }
    return zzfloat(f(makeList(car(p1), equation, ...(p1 as Cons).tail().slice(1))));
  };
}

// isfloating() does not look into lists
export function hasDouble(p: U): boolean {
  return (
    isdouble(p) ||
    (istensor(p) && p.elem.some(hasDouble)) ||
    (iscons(p) && [...p].some(hasDouble))
  );
}

// p with fractions in place of its decimal numbers, 0.5*x is 1/2*x
export function decimalsToFractions(p: U): U {
  if (isdouble(p)) {
    return Number.isFinite(p.d) ? decimalToRational(p.d) : p;
  }
  if (istensor(p)) {
    const T = copy_tensor(p);
    T.elem = T.elem.map(decimalsToFractions);
    return T;
  }
  return iscons(p) ? makeList(...[...p].map(decimalsToFractions)) : p;
}

// the way back without Eval, for a call that stays unevaluated
export function fractionsToDecimals(p: U): U {
  if (isrational(p) && !isinteger(p)) {
    return bignum_float(p);
  }
  if (istensor(p)) {
    const T = copy_tensor(p);
    T.elem = T.elem.map(fractionsToDecimals);
    return T;
  }
  return iscons(p) ? makeList(...[...p].map(fractionsToDecimals)) : p;
}

// The variables of p that are bound to a decimal number, replaced by it
export function withBoundDecimals(p: U): U {
  if (issymbol(p)) {
    const value = get_binding(p);
    return isdouble(value) ? value : p;
  }
  return iscons(p) ? makeList(car(p), ...p.tail().map(withBoundDecimals)) : p;
}

// a number with all the digits of a double, float(1/3): rounded, not typed
export const hasRounded = (p: U): boolean =>
  isdouble(p) ? cleaned(p.d).toExponential().split('e')[0].replace(/\D/g, '').length > 15 : iscons(p) && p.tail().some(hasRounded);

// without the rounding error of 0.1+0.2 = 0.30000000000000004
function cleaned(d: number): number {
  const short = Number(d.toPrecision(14));
  return Math.abs(short - d) <= 5e-16 * Math.abs(d) ? short : d;
}

// The decimal number that d is printed as
function decimalToRational(d: number): Num {
  const clean = cleaned(d);
  const [mantissa, exponent] = clean.toExponential().split('e');
  const [whole, digits = ''] = mantissa.split('.');
  const shift = Number(exponent) - digits.length;
  const a = bigInt(whole + digits).multiply(bigInt(10).pow(Math.max(shift, 0)));
  const b = bigInt(10).pow(Math.max(-shift, 0));
  const g = bigInt.gcd(a, b);
  return rational(a.divide(g), b.divide(g));
}
