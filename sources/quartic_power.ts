import { U } from '../runtime/defs';
import { usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { isPositive } from './assume';
import { integer, rational } from './bignum';
import { derivative } from './derivative';
import { Eval } from './eval';
import { divide, multiply } from './multiply';
import { power } from './power';
import { simplify } from './simplify';
import { subst } from './subst';

// A transform of 1/(x^4+p*x^2+c)^n, for fourier and invlaplace. The one for
// n = 1 is differentiated with respect to c, d/dc (...)^(-k) = -k*(...)^(-k-1).
// With p^2 > 4*c the quartic is (x^2+r1)*(x^2+r2), `over(r, value)` is the
// transform of 1/(x^2+r) with a placeholder r for `value`. Otherwise it is
// (x^2+m*x+q)*(x^2-m*x+q) with the zeros +-m/2 +- i*v, and `joined(q, m, v)`
// the transform of the whole. null: neither, or the signs are not known.
export function quarticPower(
  p: U,
  c: U,
  n: number,
  over: (r: U, value: U) => U | null,
  joined: (q: U, m: U, v: U) => U
): U | null {
  // the parser can't produce these names
  const [a, b, k] = ['$a', '$b', '$c'].map((name) => usr_symbol(name));
  const half = (u: U) => divide(u, integer(2));
  const inverse = (...us: U[]) => us.reduce(divide, rational(1, 1));
  const root = (u: U) => simplify(power(u, rational(1, 2)));
  // placeholder, its value and its derivative with respect to c
  let parts: [U, U, U][];
  let f: U;
  const d2 = subtract(multiply(p, p), multiply(integer(4), c));
  if (isPositive(d2) === true) {
    const d = root(d2);
    const [r1, r2] = [half(subtract(p, d)), half(add(p, d))];
    const [f1, f2] = [over(a, r1), over(b, r2)];
    if (!f1 || !f2) {
      return null;
    }
    const gap = subtract(b, a);
    f = divide(subtract(f1, f2), gap);
    parts = [[a, r1, inverse(gap)], [b, r2, inverse(subtract(a, b))]];
  } else {
    if (isPositive(c) !== true) {
      return null;
    }
    const q = root(c);
    const [m2, v2] = [subtract, add].map((f) => f(multiply(integer(2), q), p)); // m^2, 4*v^2
    if (isPositive(m2) !== true || isPositive(v2) !== true) {
      return null;
    }
    f = joined(a, b, k);
    const two = integer(2);
    parts = [
      [a, q, inverse(two, a)],
      [b, root(m2), inverse(two, a, b)],
      [k, half(root(v2)), inverse(integer(8), a, k)]
    ];
  }
  for (let j = 1; j < n; j++) {
    const terms = parts.map(([u, , rate]) => multiply(rate, derivative(f, u)));
    f = divide(terms.reduce(add), integer(-j));
  }
  return Eval(parts.reduce((acc, [u, value]) => subst(acc, u, value), f));
}
