import { cadr, Constants, defs, ERF, isdouble, U } from '../runtime/defs';
import { symbol } from "../runtime/symbol";
import { add } from './add';
import { hasSymbol } from './assume';
import { double } from './bignum';
import { erf } from './erfc';
import { Eval } from './eval';
import { zzfloat } from './float';
import { isfloating, isnegativeterm, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { multiply, negate } from './multiply';
import { imag } from './imag';
import { real } from './real';
import { checkArgCount } from './misc';

/* erf =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Authors
-------
philippe.billet@noos.fr

Parameters
----------
x

General description
-------------------
Error function erf(x).
erf(-x)=erf(x)

*/
export function Eval_erf(p1: U) {
  checkArgCount(p1, 1);
  return yerf(Eval(cadr(p1)));
}

function yerf(p1: U): U {
  if (isdouble(p1)) {
    return double(erf(p1.d));
  }

  if (isZeroAtomOrTensor(p1)) {
    return Constants.zero;
  }

  if (isnegativeterm(p1)) {
    return negate(makeList(symbol(ERF), negate(p1)));
  }

  // erf(i*y) = i*erfi(y)
  if ((defs.evaluatingAsFloats || isfloating(p1)) && !hasSymbol(p1)) {
    const [x, y] = [real(p1), imag(p1)].map(zzfloat);
    if (isdouble(x) && isdouble(y) && y.d !== 0) {
      const [u, v] = x.d === 0 ? [0, erfi(y.d)] : complexErf(x.d, y.d);
      const w = multiply(double(v), Constants.imaginaryunit);
      return u === 0 ? w : add(double(u), w);
    }
  }

  return makeList(symbol(ERF), p1);
}

// erf(x+i*y), Abramowitz and Stegun 7.1.29
function complexErf(x: number, y: number): [number, number] {
  const [c, s] = [Math.cos(2 * x * y), Math.sin(2 * x * y)];
  const bell = Math.exp(-x * x);
  let re = erf(x) + (bell * (1 - c)) / (2 * Math.PI * x);
  let im = (bell * s) / (2 * Math.PI * x);
  for (let n = 1; n < 2 * Math.abs(y) + 15; n++) {
    // exp(-n^2/4) times cosh(n*y) and sinh(n*y)
    const [up, down] = [1, -1].map((k) => Math.exp(k * n * y - (n * n) / 4) / 2);
    const [ch, sh] = [up + down, up - down];
    const k = ((2 / Math.PI) * bell) / (n * n + 4 * x * x);
    re += k * (2 * x * Math.exp((-n * n) / 4) - 2 * x * ch * c + n * sh * s);
    im += k * (2 * x * ch * s + n * sh * c);
  }
  return [re, im];
}

// 2/sqrt(pi) * sum y^(2k+1)/(k!*(2k+1)), all terms of one sign
function erfi(y: number): number {
  let term = y;
  let sum = y;
  for (let k = 1; isFinite(sum) && Math.abs(term) > 1e-17 * Math.abs(sum); k++) {
    term *= (y * y) / k;
    sum += term / (2 * k + 1);
  }
  return (2 / Math.sqrt(Math.PI)) * sum;
}
