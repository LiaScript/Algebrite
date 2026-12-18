import {
  caddr,
  cadr,
  car,
  Constants,
  COS,
  COSH,
  doexpand,
  E,
  INVLAPLACE,
  isadd,
  iscons,
  ispower,
  isrational,
  noexpand,
  SIN,
  SINH,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { integer, rational } from './bignum';
import { coeff } from './coeff';
import { derivative } from './derivative';
import { Eval } from './eval';
import { factor } from './factor';
import { imag } from './imag';
import {
  evalAt,
  factorsOf,
  invMod,
  isFn,
  mulMod,
  overCubic,
  realCubicRoots,
  reduceMod
} from './integral_heuristic';
import { ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { invlaplace, linear } from './laplace';
import { makeList } from './list';
import { exponential } from './misc';
import { divide, multiply, negate } from './multiply';
import { power } from './power';
import { divpoly } from './quotient';
import { real } from './real';
import { simplify } from './simplify';
import { subst } from './subst';
import { linearTrig } from './sum_trig';

// A solution of P(d/dx) y = g for g a sum of p(x)*exp(a*x)*cos(b*x+c) and
// the like with a polynomial p, or null. The zeros of P are not needed.
//
// With lambda = a+i*b the shift rule P(D)(exp(lambda*x)*q) =
// exp(lambda*x)*P(lambda+D)q leaves P(lambda+D)q = p. For a k-fold zero
// lambda of P this is D^k*R(D)q = p with R(0) != 0: p goes through the power
// series of 1/R, which ends at the degree of p, and is integrated k times.
export function undeterminedCoefficients(P: U, r: U, g: U, x: U): U | null {
  g = linearTrig(doexpand(Eval, hyperbolicAsExp(g)), x);
  let sum: U = Constants.zero;
  for (const term of isadd(g) ? g.tail() : [g]) {
    const y = forTerm(P, r, term, x);
    if (y === null) {
      return null;
    }
    sum = add(sum, y);
  }
  return sum;
}

function hyperbolicAsExp(p: U): U {
  if (!iscons(p)) {
    return p;
  }
  const args = p.tail().map(hyperbolicAsExp);
  if (isFn(p, SINH) || isFn(p, COSH)) {
    const [plus, minus] = [exponential(args[0]), exponential(negate(args[0]))];
    return divide(isFn(p, SINH) ? subtract(plus, minus) : add(plus, minus), integer(2));
  }
  return Eval(makeList(car(p), ...args));
}

function forTerm(P: U, r: U, term: U, x: U): U | null {
  let p: U = Constants.one;
  let [a, b]: U[] = [Constants.zero, Constants.zero];
  let angle: U = Constants.zero;
  let isSine = false;
  for (const f of factorsOf(term)) {
    if (!Find(f, x) || ispolyexpandedform(f, x)) {
      p = multiply(p, f);
      continue;
    }
    const isExp = ispower(f) && cadr(f) === symbol(E);
    const u = isExp ? caddr(f) : isFn(f, SIN) || isFn(f, COS) ? cadr(f) : null;
    const lin = u && linear(u, x);
    if (!lin || (!isExp && Find(angle, x))) {
      return null;
    }
    if (isExp) {
      a = add(a, lin[0]);
      p = multiply(p, exponential(lin[1]));
    } else {
      [b, angle, isSine] = [lin[0], u, isFn(f, SIN)];
    }
  }

  const ps = coeff(doexpand(Eval, p), x);
  const lambda = add(a, multiply(Constants.imaginaryunit, b));
  const R: U[] = []; // P(lambda+D) = D^k*(R[0]+R[1]*D+...)
  let k = 0;
  let factorial: U = Constants.one;
  for (let d = P, j = 0; !isZeroAtomOrTensor(d); d = derivative(d, r), j++) {
    factorial = multiply(factorial, integer(Math.max(j, 1)));
    const c = simplify(divide(Eval(subst(d, r, lambda)), factorial));
    if (R.length === 0 && isZeroAtomOrTensor(c)) {
      k++;
    } else {
      R.push(c);
    }
  }

  // R(D)q = p from the highest coefficient down: D^j x^i = i!/(i-j)!*x^(i-j)
  const q: U[] = [];
  for (let i = ps.length - 1; i >= 0; i--) {
    let c = ps[i];
    for (let j = 1, falling = 1; j < R.length && i + j < ps.length; j++) {
      falling *= i + j;
      c = subtract(c, multiply(integer(falling), multiply(R[j], q[i + j])));
    }
    q[i] = divide(c, R[0]);
  }
  // k integrations: x^i becomes i!/(i+k)!*x^(i+k)
  const poly = (part: (c: U) => U) =>
    q.reduce((sum: U, c, i) => {
      let falling = 1;
      for (let j = 1; j <= k; j++) {
        falling *= i + j;
      }
      return add(sum, multiply(multiply(rational(1, falling), part(c)), power(x, integer(i + k))));
    }, Constants.zero);

  const e = exponential(multiply(a, x));
  if (!Find(angle, x)) {
    return multiply(e, poly((c) => simplify(c)));
  }
  // the real or imaginary part of (Re+i*Im)*(cos+i*sin)
  const [Re, Im] = [poly((c) => simplify(real(c))), poly((c) => simplify(imag(c)))];
  const [cosine, sine] = [COS, SIN].map((fn) => Eval(makeList(symbol(fn), angle)));
  return multiply(
    e,
    isSine
      ? add(multiply(Re, sine), multiply(Im, cosine))
      : subtract(multiply(Re, cosine), multiply(Im, sine))
  );
}

type Cubic = { m: U[]; rest: U; roots: U[] };

// P = rest(r)*m(r) with one irreducible cubic m over the rationals
export function irreducibleCubic(P: U, r: U): Cubic | null {
  P = doexpand(Eval, P);
  const p = coeff(P, r);
  if (p.length < 4 || !p.every(isrational)) {
    return null;
  }
  const hard = factorsOf(factor(P, r)).filter(
    (f) => Find(f, r) && coeff(ispower(f) ? cadr(f) : f, r).length > 3
  );
  const q = hard.length === 1 && !ispower(hard[0]) ? coeff(hard[0], r) : [];
  if (q.length !== 4) {
    return null;
  }
  const m = q.map((c) => divide(c, q[3]));
  const roots = realCubicRoots(m);
  return roots ? { m, rest: divpoly(P, evalAt(m, r), r), roots } : null;
}

// exp(r*x) and the two real solutions of the complex pair, when r is the
// only real zero of m. The radical goes in unexpanded.
export function cubicBasis({ m, roots }: Cubic, x: U): U[] {
  const r = usr_symbol('cubic_root');
  const [decay, frequency] = complexPair(m, r);
  const e = exponential(multiply(decay, x));
  const wx = multiply(frequency, x);
  return [
    exponential(multiply(r, x)),
    multiply(e, makeList(symbol(COS), wx)),
    multiply(e, makeList(symbol(SIN), wx))
  ].map((f) => noexpand(Eval, subst(f, r, roots[0])));
}

// the other zeros a+-i*b of m beside r
function complexPair(m: U[], r: U): [U, U] {
  const { s1, disc4 } = overCubic([Constants.zero, Constants.zero, Constants.one], m);
  return [
    divide(evalAt(s1, r), integer(-2)),
    divide(power(evalAt(disc4, r), rational(1, 2)), integer(2))
  ];
}

// The solution of P(d/dx) y = 0 with y^(j)(x0) = w[j], j < deg P. Its laplace
// transform is N/P with N = sum a_k*(r^(k-1)*w_0+...+w_(k-1)), so partial
// fractions give the constants; linear equations for them need minutes with
// the radicals, and give numbers with 28 digits for two square roots.
export function initialValueSolution(P: U, r: U, w: U[], x0: U, x: U): U | null {
  const a = coeff(doexpand(Eval, P), r);
  const N = w.map((_, i) =>
    w.slice(0, w.length - i).reduce((sum: U, wj, j) => add(sum, multiply(a[i + j + 1], wj)), Constants.zero)
  );
  return inverseOverCubic(N, P, r, x0, x);
}

// the inverse laplace transform of N/P at x - x0, N as coefficients
export function inverseOverCubic(N: U[], P: U, r: U, x0: U, x: U): U | null {
  const cubic = irreducibleCubic(P, r);
  const X = subtract(x, x0);
  const inverse = (Q: U, D: U): U | null => {
    const y = isZeroAtomOrTensor(Q) ? Q : invlaplace(divide(Q, D), r, x);
    return Find(y, symbol(INVLAPLACE)) ? null : Eval(subst(y, x, X));
  };
  if (!cubic) {
    return inverse(evalAt(N, r), P);
  }
  const { m, rest, roots } = cubic;
  // N/P = p/m + Q/rest
  const p = mulMod(reduceMod(N, m), invMod(reduceMod(coeff(rest, r), m), m), m);
  const Q = divpoly(
    doexpand(Eval, subtract(evalAt(N, r), multiply(evalAt(p, r), rest))),
    evalAt(m, r),
    r
  );
  const easy = inverse(Q, rest);
  if (easy === null) {
    return null;
  }

  const { A, B, h } = overCubic(p, m);
  const s = usr_symbol('cubic_root');
  const real = multiply(evalAt(A, s), exponential(multiply(s, X)));
  if (roots.length === 3) {
    return roots.reduce((sum: U, root) => add(sum, noexpand(Eval, subst(real, s, root))), easy);
  }
  const [decay, frequency] = complexPair(m, s);
  const wx = multiply(frequency, X);
  const pair = multiply(
    exponential(multiply(decay, X)),
    add(
      multiply(evalAt(B, s), makeList(symbol(COS), wx)),
      multiply(divide(evalAt(h, s), frequency), makeList(symbol(SIN), wx))
    )
  );
  return add(easy, noexpand(Eval, subst(add(real, pair), s, roots[0])));
}
