import { countOccurrencesOfSymbol } from '../runtime/count';
import {
  ADD,
  BESSELJ,
  BESSELY,
  caddr,
  cadr,
  car,
  Cons,
  Constants,
  COS,
  DEBUG,
  DEFINT,
  defs,
  Double,
  E,
  INF,
  evalFloats,
  noFloats,
  iscons,
  isdouble,
  ispower,
  isrational,
  istensor,
  MULTIPLY,
  NIL,
  PI,
  POWER,
  PRODUCT,
  SIN,
  SUM,
  TAN,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { stop } from '../runtime/run';
import { symbol } from "../runtime/symbol";
import { hasSymbol } from './assume';
import { bigFloat, MAX_DIGITS } from './bigfloat';
import { bignum_float, convert_rational_to_double, double, nativeInt } from './bignum';
import { decimalsToFractions, fractionsToDecimals, hasDouble } from './decimals';
import { Eval } from './eval';
import { isfloating } from './is';
import { makeList } from './list';
import { numericDefint, numericSeries } from './quadrature';
import { copy_tensor } from './tensor';

// float(x) in double precision, float(x, n) to n significant digits
export function Eval_float(p1: U) {
  if (caddr(p1) !== symbol(NIL)) {
    const n = nativeInt(Eval(caddr(p1)));
    if (isNaN(n) || n < 1 || n > MAX_DIGITS) {
      stop(`float: 2nd argument must be a number of digits from 1 to ${MAX_DIGITS}`);
    }
    return bigFloat(noFloats(Eval, cadr(p1)), n);
  }
  // exactly first, like N[] elsewhere: gcd, roots, the integral table and
  // primality tests give wrong answers or none on float input
  const exact = noFloats(Eval, cadr(p1));
  const toDouble = (p: U) => evalFloats(() => Eval(yyfloat(p)));
  // before the plain way, which may stop: 1/sin(1/10^400) is 1/0 there
  const tooLarge = beyondDouble(exact);
  const result = toDouble(tooLarge ? constantsToDouble(exact) : exact);
  return !tooLarge && beyondDouble(result) ? toDouble(constantsToDouble(exact)) : result;
}

// a number in p that is +-inf, NaN or wrongly 0 as a double: 10^400, 1/10^400
function beyondDouble(p: U): boolean {
  if (isdouble(p)) {
    return !Number.isFinite(p.d);
  }
  if (isrational(p)) {
    const d = convert_rational_to_double(p);
    return !Number.isFinite(d) || (d === 0 && !p.a.isZero());
  }
  return istensor(p) ? p.elem.some(beyondDouble) : iscons(p) && [...p].some(beyondDouble);
}

// The constants of p as doubles, each one computed as a whole by bigFloat:
// log(10^400) is 921.03, with 10^400 rounded first it is inf. What bigFloat
// cannot do stays exact.
function constantsToDouble(p: U): U {
  if (istensor(p)) {
    const t = copy_tensor(p);
    t.elem = t.elem.map(constantsToDouble);
    return t;
  }
  if (!iscons(p) || [DEFINT, SUM, PRODUCT].some((f) => car(p) === symbol(f))) {
    return p;
  }
  if (!hasSymbol(p)) {
    try {
      return double((bigFloat(p, 17) as Double).d);
    } catch (e) {
      // complex or without a method there: its parts
    }
  }
  return makeList(car(p), ...p.tail().map(constantsToDouble));
}

function checkFloatHasWorkedOutCompletely(nodeToCheck) {
  const numberOfPowers = countOccurrencesOfSymbol(symbol(POWER), nodeToCheck);
  const numberOfPIs = countOccurrencesOfSymbol(symbol(PI), nodeToCheck);
  const numberOfEs = countOccurrencesOfSymbol(symbol(E), nodeToCheck);
  const numberOfMults = countOccurrencesOfSymbol(symbol(MULTIPLY), nodeToCheck);
  const numberOfSums = countOccurrencesOfSymbol(symbol(ADD), nodeToCheck);
  if (DEBUG) {
    console.log(`     ... numberOfPowers: ${numberOfPowers}`);
    console.log(`     ... numberOfPIs: ${numberOfPIs}`);
    console.log(`     ... numberOfEs: ${numberOfEs}`);
    console.log(`     ... numberOfMults: ${numberOfMults}`);
    console.log(`     ... numberOfSums: ${numberOfSums}`);
  }
  if (
    numberOfPowers > 1 ||
    numberOfPIs > 0 ||
    numberOfEs > 0 ||
    numberOfMults > 1 ||
    numberOfSums > 1
  ) {
    return stop('float: some unevalued parts in ' + nodeToCheck);
  }
}

// Runs an exact algorithm (roots, integral tables, ...) with float evaluation
// off and converts its result afterwards when it was asked for inside
// float(): those algorithms cannot match or factor float coefficients. Decimal
// numbers in the call are taken as fractions, see decimals.ts.
export function evalExactly(f: (p1: U) => U, p1: U): U {
  const decimal = hasDouble(p1);
  const asFloats = defs.evaluatingAsFloats || decimal;
  const result = noFloats(f, asFloats ? decimalsToFractions(p1) : p1);
  // an unevaluated call comes back as it is, also inside the result
  // (a*defint(...)): converting it would evaluate it again, without end
  const unevaluated = (p: U): boolean =>
    iscons(p) && (car(p) === car(p1) || p.tail().some(unevaluated));
  if (!asFloats) {
    return result;
  }
  if (unevaluated(result)) {
    return decimal ? fractionsToDecimals(result) : result;
  }
  return zzfloat(result);
}

export function zzfloat(p1: U): U {
  evalFloats(() => {
    p1 = Eval(p1);
    p1 = yyfloat(p1);
    p1 = Eval(p1); // normalize
  });
  return p1;
}
// zzfloat doesn't necessarily result in a double
// , for example if there are variables. But
// in many of the tests there should be indeed
// a float, this line comes handy to highlight
// when that doesn't happen for those tests.

export function yyfloat(p1: U): U {
  return evalFloats(yyfloat_, p1);
}

function yyfloat_(p1: U): U {
  if (iscons(p1)) {
    if (car(p1) === symbol(DEFINT)) {
      // without a value the exact call: floats in it help nobody
      const value = numericDefint(p1);
      return value === undefined ? p1 : double(value);
    }
    const isProduct = car(p1) === symbol(PRODUCT);
    if ((isProduct || car(p1) === symbol(SUM)) && Find(p1, symbol(INF))) {
      const value = numericSeries(p1, isProduct);
      return value === undefined ? p1 : double(value);
    }
    // exp(x) keeps its e, Eval takes the value of exp(2.0)
    if (ispower(p1) && cadr(p1) === symbol(E)) {
      return makeList(symbol(POWER), symbol(E), yyfloat_(caddr(p1)));
    }
    return bigTrig(p1) ?? makeList(...p1.map(yyfloat_));
  }
  if (istensor(p1)) {
    p1 = copy_tensor(p1);
    p1.tensor.elem = p1.tensor.elem.map(yyfloat_);
    return p1;
  }
  if (isrational(p1)) {
    return bignum_float(p1);
  }
  if (p1 === symbol(PI)) {
    return Constants.piAsDouble;
  }
  if (p1 === symbol(E)) {
    return double(Math.E);
  }
  if (p1 === symbol(INF)) {
    return double(Infinity);
  }
  return p1;
}

// sin, cos, tan, besselj of an exact argument beyond 2^50: the double of the argument
// has lost the digits that count (float(sin(3^34)) was -0.24 for 0.69), so
// the argument is reduced by bigFloat with enough digits of pi.
function bigTrig(p1: Cons): U | undefined {
  const x = [BESSELJ, BESSELY].some((f) => car(p1) === symbol(f))
    ? caddr(p1)
    : [SIN, COS, TAN].some((f) => car(p1) === symbol(f))
    ? cadr(p1)
    : undefined;
  if (!x || isfloating(x)) {
    return undefined;
  }
  const arg = Eval(yyfloat_(x));
  if (!isdouble(arg) || !(Math.abs(arg.d) > 2 ** 50)) {
    return undefined;
  }
  try {
    return double((bigFloat(p1, 17) as Double).d);
  } catch (e) {
    return p1; // out of reach: the exact call, not the sine of a rounded argument
  }
}
