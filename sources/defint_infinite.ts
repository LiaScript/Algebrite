import {
  Constants,
  COS,
  INF,
  LOG,
  PI,
  SIN,
  U,
  caddr,
  cadr,
  car,
  E,
  isadd,
  iscons,
  ismultiply,
  ispower
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, add_all, subtract } from './add';
import { isNegative, isPositive, isReal } from './assume';
import { integer, nativeInt } from './bignum';
import { coeff } from './coeff';
import { isRemovable } from './defint';
import { denominator } from './denominator';
import { derivative } from './derivative';
import { Eval } from './eval';
import { fourier } from './fourier';
import { isposint, ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { equal } from './misc';
import { divide, multiply, multiply_all, negate } from './multiply';
import { numerator } from './numerator';
import { power } from './power';
import { simplify } from './simplify';
import { sine } from './sin';
import { subst } from './subst';

// Closed forms of integrals from 0 or -inf to inf whose antiderivative is
// not elementary or too long. undefined when none applies.

const termsOf = (p: U): U[] => (isadd(p) ? p.tail() : [p]);
const factorsOf = (p: U): U[] => (ismultiply(p) ? p.tail() : [p]);
const isFn = (p: U, name: string) => iscons(p) && car(p) === symbol(name);

// the range as 1 for [0,inf), 2 for (-inf,inf), undefined for any other
function rangeOf(A: U, B: U): 1 | 2 | undefined {
  return B !== symbol(INF)
    ? undefined
    : isZeroAtomOrTensor(A)
    ? 1
    : equal(A, negate(symbol(INF)))
    ? 2
    : undefined;
}

const isEven = (F: U, X: U) => equal(F, Eval(subst(F, X, negate(X))));

// integral_0^inf X^m*log(X)^j/(p*X^n+q)^k dX for n, p, q > 0 and
// 0 < s < n*k, s = m+1: the j-th derivative with respect to s of
//   q^(s/n-k)*p^(-s/n)/n * Gamma(s/n)*Gamma(k-s/n)/Gamma(k),
// for k = 1 with pi/sin(pi*s/n). Term by term in a sum.
export function powerOverBinomial(F: U, X: U, A: U, B: U): U | undefined {
  const range = rangeOf(A, B);
  if (!range || (range === 2 && !isEven(F, X))) {
    return undefined;
  }
  const s = usr_symbol('integral_s');
  let sum: U = Constants.zero;
  for (const term of termsOf(F)) {
    const isPowerOfX = (f: U) => ispower(f) && cadr(f) === X && !Find(caddr(f), X);
    let [m, j, c, D]: [U, number, U, U | undefined] = [Constants.zero, 0, Constants.one, undefined];
    for (const f of factorsOf(term)) {
      if (!Find(f, X)) {
        c = multiply(c, f);
      } else if (f === X || isPowerOfX(f)) {
        m = add(m, f === X ? Constants.one : caddr(f));
      } else if (isFn(f, LOG) && cadr(f) === X && range === 1) {
        j += 1;
      } else if (ispower(f) && isFn(cadr(f), LOG) && cadr(cadr(f)) === X && isposint(caddr(f)) && range === 1) {
        j += nativeInt(caddr(f));
      } else if (!D && ispower(f) && isadd(cadr(f)) && !Find(caddr(f), X)) {
        D = f;
      } else {
        return undefined;
      }
    }
    if (!D || j > 4) {
      return undefined;
    }
    const k = negate(caddr(D));
    const parts = termsOf(cadr(D));
    const withX = parts.filter((t) => Find(t, X));
    const [x] = factorsOf(withX[0]).filter((f) => Find(f, X));
    const p = multiply_all(factorsOf(withX[0]).filter((f) => f !== x));
    const q = add_all(parts.filter((t) => !Find(t, X)));
    if (withX.length !== 1 || Find(p, X) || !(x === X || isPowerOfX(x))) {
      return undefined;
    }
    const n = x === X ? Constants.one : caddr(x);
    const s0 = add(m, Constants.one);
    if (![n, p, q, k, s0, subtract(multiply(n, k), s0)].every((e) => isPositive(e) === true)) {
      return undefined;
    }
    const z = divide(s, n);
    const gamma = (e: U) => Eval(makeList(usr_symbol('gamma'), e));
    const at = (e: U) => Eval(subst(e, s, s0));
    const front = divide(multiply(power(q, subtract(z, k)), power(p, negate(z))), n);
    let value: U;
    if (equal(k, Constants.one)) {
      value = divide(multiply(front, symbol(PI)), sine(multiply(z, symbol(PI))));
    } else if (j === 0) {
      value = divide(
        multiply(at(front), multiply(gamma(at(z)), gamma(at(subtract(k, z))))),
        gamma(k)
      );
    } else {
      return undefined;
    }
    for (let i = 0; i < j; i++) {
      value = derivative(value, s);
    }
    sum = add(sum, multiply(c, at(value)));
  }
  return simplify(multiply(integer(range), sum));
}

// integral_{-inf}^{inf} R(X)*cos(g) dX or with sin(g), g = k*X+c, R rational
// with a denominator of higher degree, through the transform
// F(w) = integral R(X)*exp(-i*w*X) dX; from 0 half of it when the integrand
// is even
export function defintAtInfinity(F: U, X: U, A: U, B: U): U | undefined {
  const range = rangeOf(A, B);
  const trig = factorsOf(F).filter((f) => isFn(f, SIN) || isFn(f, COS));
  if (!range || trig.length !== 1 || (range === 1 && !isEven(F, X))) {
    return undefined;
  }
  const g = cadr(trig[0]);
  const k = derivative(g, X);
  const c = Eval(subst(g, X, Constants.zero));
  const R = multiply_all(factorsOf(F).filter((f) => f !== trig[0]));
  const [N, D] = [numerator(R), denominator(R)];
  const degree = (p: U) =>
    !Find(p, X) ? 0 : ispolyexpandedform(p, X) ? coeff(p, X).length - 1 : NaN;
  if (
    Find(k, X) ||
    (isPositive(k) !== true && isNegative(k) !== true) ||
    !(degree(N) < degree(D)) ||
    isReal(R) === false ||
    // sin(x)/x at 0, where the search for poles inside does not look
    (isZeroAtomOrTensor(Eval(subst(D, X, Constants.zero))) && isRemovable(F, X, 0) !== true)
  ) {
    return undefined;
  }
  const i = Constants.imaginaryunit;
  const e = (p: U) => power(symbol(E), multiply(i, p));
  // the rules of fourier differentiate with respect to w
  const w = usr_symbol('integral_w');
  const transform = fourier(R, X, w);
  const [minus, plus] = [negate(k), k].map((q) => Eval(subst(transform, w, q)));
  const [u, v] = [multiply(e(c), minus), multiply(e(negate(c)), plus)];
  const value = simplify(
    isFn(trig[0], COS)
      ? divide(add(u, v), integer(2))
      : divide(subtract(u, v), multiply(integer(2), i))
  );
  const open = ['fourier', 'dirac'].some((name) => Find(value, usr_symbol(name)));
  return open || Find(value, i) ? undefined : divide(value, integer(3 - range));
}
