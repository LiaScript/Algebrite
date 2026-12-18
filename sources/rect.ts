import { allSymbolsReal, isReal } from './assume';
import {
  ASSUME_REAL_VARIABLES,
  cadr,
  Constants,
  COS,
  isadd,
  ismultiply,
  issymbol,
  SIN,
  U,
  YYRECT
} from '../runtime/defs';
import {
  Find,
  findPossibleClockForm,
  findPossibleExponentialForm
} from '../runtime/find';
import { get_binding, symbol } from '../runtime/symbol';
import { abs } from './abs';
import { add } from './add';
import { arg } from './arg';
import { splitNegatives } from './conj';
import { cosine } from './cos';
import { Eval } from './eval';
import { isimaginaryunit, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { multiply, multiply_all } from './multiply';
import { sine } from './sin';

/*
Convert complex z to rectangular form
*/
const DEBUG_RECT = false;

export function Eval_rect(p1: U) {
  return rect(Eval(cadr(p1)));
}

export function rect(p1: U): U {
  p1 = splitNegatives(p1);
  const input = p1;

  if (DEBUG_RECT) {
    console.log(`RECT of ${input}`);
    console.log(
      `any clock forms in : ${input} ? ${findPossibleClockForm(input, p1)}`
    );
  }

  // if we assume real variables, then the
  // rect of any symbol is the symbol itself
  // (note that 'i' is not a symbol, it's made of (-1)^(1/2))
  // otherwise we have to leave unevalled
  if (issymbol(p1)) {
    if (DEBUG_RECT) {
      console.log(` rect: simple symbol: ${input}`);
    }
    if (isReal(p1)) {
      return p1;
    }

    return makeList(symbol(YYRECT), p1);

    // TODO this is quite dirty, ideally we don't need this
    // but removing this creates a few failings in the tests
    // that I can't investigate right now.
    // --
    // if we assume all variables are real AND
    // it's not an exponential nor a polar nor a clock form
    // THEN rect(_) = _
    // note that these matches can be quite sloppy, one can find expressions
    // which shouldn't match but do
    //
  }

  if (
    allSymbolsReal(p1) &&
    !findPossibleExponentialForm(p1) && // no exp form?
    !findPossibleClockForm(p1, p1) && // no clock form?
    !(
      Find(p1, symbol(SIN)) &&
      Find(p1, symbol(COS)) &&
      Find(p1, Constants.imaginaryunit)
    )
  ) {
    // no polar form?
    if (DEBUG_RECT) {
      console.log(` rect: simple symbol: ${input}`);
    }
    return p1; // ib
  }

  if (
    ismultiply(p1) &&
    isimaginaryunit(cadr(p1)) &&
    allSymbolsReal(p1)
  ) {
    return multiply(cadr(p1), rect(multiply_all(p1.tail().slice(1)))); // i*exp(i*b)
  }

  if (isadd(p1)) {
    if (DEBUG_RECT) {
      console.log(` rect - ${input} is a sum `);
    }
    return p1.tail().reduce((a: U, b: U) => add(a, rect(b)), Constants.zero);
  }

  if (ismultiply(p1)) {
    // sgn(a)*exp(i*b): the argument of sgn(a) would stay in the result
    const factors = p1.tail();
    const [reals, rest] = [true, false].map((r) => factors.filter((q) => (isReal(q) === true) === r));
    if (reals.length && rest.length) {
      return multiply(multiply_all(reals), rect(multiply_all(rest)));
    }
  }

  // try to get to the rectangular form by doing
  // abs(p1) * (cos (theta) + i * sin(theta))
  // where theta is arg(p1, true)
  // abs(z) * (cos(arg(z)) + i sin(arg(z)))
  const result = multiply(
    abs(p1),
    add(cosine(arg(p1, true)), multiply(Constants.imaginaryunit, sine(arg(p1, true))))
  );

  if (DEBUG_RECT) {
    console.log(` rect - ${input} is NOT a sum `);
    console.log(` rect - ${input} abs: ${abs(p1)}`);
    console.log(` rect - ${input} arg of ${p1} : ${p1}`);
    console.log(` rect - ${input} cosine: ${cosine(arg(p1, true))}`);
    console.log(` rect - ${input} sine: ${sine(arg(p1, true))}`);
    console.log(
      ` rect - ${input} i * sine: ${multiply(
        Constants.imaginaryunit,
        sine(arg(p1, true))
      )}`
    );
    console.log(
      ` rect - ${input} cos + i * sine: ${add(
        cosine(arg(p1, true)),
        multiply(Constants.imaginaryunit, sine(arg(p1, true)))
      )}`
    );
    console.log(`rect of ${input} : ${result}`);
  }
  return result;
}
