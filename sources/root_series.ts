import { ABS, caddr, cadr, car, Cons, Constants, iscons, isNumericAtom, ispower, isrational, U } from '../runtime/defs';
import { Find } from '../runtime/find';
import { check_esc_flag } from '../runtime/run';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { isNegative, isPositive } from './assume';
import { integer } from './bignum';
import { Eval } from './eval';
import { isinteger, isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { divide, multiply, negate } from './multiply';
import { power } from './power';
import { simplify } from './simplify';
import { subst } from './subst';
import { coefficients } from './taylor';

// sqrt(1-cos(x^2)) at 0: every derivative of the root is 0/0 there, for
// L'Hopital and for the Taylor coefficients. With t = x-a and
// g = t^m*(p0+p1*t+...), p0 not 0, the root g^r is
//   abs(t)^(m*r) * (b0+b1*t+...),   b = the series of (+-(p0+p1*t+...))^r.
// The series stops after `count` terms, the next one has the unknown
// coefficient REST: what does not contain it is exact.
const REST = 'rest of the root';
const MAX_ORDER = 12;

export const hasRootRest = (p: U) => !!Find(p, usr_symbol(REST));

// F for X > A (side 1) or X < A (side -1), with its roots of X that are 0 at A
// written as above and abs(g), g = 0 at A, as g or -g. F itself without any.
// Roots with a broken m*r only with `broken`.
export function rootsAsSeries(F: U, X: U, A: U, count: number, side: 1 | -1, broken = false): U {
  if (!hasRoot(F, X)) {
    return F;
  }
  const t = subtract(X, A);
  const walk = (p: U): U => {
    if (!iscons(p) || !hasRoot(p, X)) {
      return p;
    }
    const q = makeList(car(p), ...(p as Cons).tail().map(walk));
    return (isRoot(q, X) && series(Eval(cadr(q)), isAbs(q) ? undefined : caddr(q))) || q;
  };
  // r: the exponent of the root, undefined for abs(g)
  const series = (g: U, r?: U): U | undefined => {
    try {
      if (!isZeroAtomOrTensor(Eval(subst(g, X, A)))) {
        return undefined;
      }
      const next = coefficients(g, X, A);
      const coefficient = () => {
        const c = next();
        return isNumericAtom(c) ? c : simplify(c);
      };
      let p = [coefficient()];
      let m = 0;
      for (; isZeroAtomOrTensor(p[0]); m++) {
        if (m === MAX_ORDER) {
          return undefined;
        }
        p = [coefficient()];
      }
      const isFlipped = side < 0 && m % 2 === 1;
      if (r === undefined) {
        const sign = isPositive(p[0]) ? 1 : isNegative(p[0]) ? -1 : 0;
        return sign ? multiply(integer(isFlipped ? -sign : sign), g) : undefined;
      }
      const order = multiply(integer(m), r);
      // a single power of t stays as it is
      if (!Find(simplify(divide(g, power(t, integer(m)))), X)) {
        return undefined;
      }
      if (!broken && !isinteger(order)) {
        return undefined;
      }
      for (let j = 1; j <= count; j++) {
        p.push(coefficient());
      }
      if (isFlipped) {
        p = p.map(negate);
      }
      // n*p0*b_n = sum_k (r*k-(n-k))*p_k*b_(n-k)
      const b = [power(p[0], r)];
      for (let n = 1; n <= count; n++) {
        check_esc_flag();
        let sum: U = Constants.zero;
        for (let k = 1; k <= n; k++) {
          const c = subtract(multiply(r, integer(k)), integer(n - k));
          sum = add(sum, multiply(multiply(c, p[k]), b[n - k]));
        }
        b.push(divide(sum, multiply(integer(n), p[0])));
      }
      b.push(usr_symbol(REST));
      return multiply(
        power(side < 0 ? negate(t) : t, order),
        b.reduce((sum, c, j) => add(sum, multiply(c, power(t, integer(j)))), Constants.zero)
      );
    } catch (e) {
      check_esc_flag();
      return undefined; // g has no series there
    }
  };
  return Eval(walk(F));
}

const isAbs = (p: U) => car(p) === symbol(ABS);

function isRoot(p: U, X: U): boolean {
  return Find(p, X) && (isAbs(p) || (ispower(p) && isrational(caddr(p)) && !isinteger(caddr(p))));
}

function hasRoot(p: U, X: U): boolean {
  return isRoot(p, X) || (iscons(p) && p.tail().some((q) => hasRoot(q, X)));
}
