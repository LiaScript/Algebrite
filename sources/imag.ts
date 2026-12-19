import { allSymbolsReal } from './assume';
import { makeList } from './list';
import { symbol } from '../runtime/symbol';
import { cadr, IMAG, Constants, U } from '../runtime/defs';
import { subtract } from './add';
import { integer } from './bignum';
import { conjugate } from './conj';
import { Eval } from './eval';
import { divide } from './multiply';
import { rect } from './rect';

/*
 Returns the coefficient of the imaginary part of complex z

  z    imag(z)
  -    -------

  a + i b    b

  exp(i a)  sin(a)
*/
const DEBUG_IMAG = false;

export function Eval_imag(p1: U) {
  return imag(Eval(cadr(p1)));
}

export function imag(p: U): U {
  if (!allSymbolsReal(p)) {
    return makeList(symbol(IMAG), p);
  }
  const p1 = Eval(rect(p)); // as in real()
  const conj = conjugate(p1);
  const arg1 = divide(subtract(p1, conj), integer(2));
  const result = divide(arg1, Constants.imaginaryunit);

  if (DEBUG_IMAG) {
    console.log(`IMAGE of ${p1}`);
    console.log(` image: conjugate result: ${conj}`);
    console.log(` image: 1st divide result: ${arg1}`);
    console.log(` image: 2nd divide result: ${result}`);
  }

  return result;
}
