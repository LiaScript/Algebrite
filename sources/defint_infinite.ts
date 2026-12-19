import {
  Constants,
  COS,
  COSH,
  INF,
  LAPLACE,
  LIMIT,
  LOG,
  PI,
  SGN,
  SIN,
  SINH,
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
import { fourier, hasTrig, kinks, steps } from './fourier';
import { isposint, ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { laplace, linear } from './laplace';
import { limit } from './limit';
import { makeList } from './list';
import { equal } from './misc';
import { divide, multiply, multiply_all, negate } from './multiply';
import { numerator } from './numerator';
import { power } from './power';
import { real } from './real';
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

// integral_{-inf}^{inf} F dX for an F with sin or cos: the value at w = 0 of
// its transform, where that is continuous and every term of F is O(1/X).
// From 0 half of it when F is even.
export function defintAtInfinity(F: U, X: U, A: U, B: U): U | undefined {
  const range = rangeOf(A, B);
  const damped = range === 1 ? dampedSteps(F, X) : undefined;
  if (damped) {
    return damped;
  }
  if (
    !range ||
    !termsOf(F).some((t) => factorsOf(t).some((f) => isOscillating(f, X))) ||
    !termsOf(F).every((t) => isSmallAtInfinity(t, X)) ||
    (range === 1 && !isEven(F, X))
  ) {
    return undefined;
  }
  // sin(x)/x at 0, where the search for poles inside does not look
  const hasZero = (D: U) => isZeroAtomOrTensor(Eval(subst(D, X, Constants.zero)));
  if (termsOf(F).some((t) => hasZero(denominator(t))) && !isFiniteAt0(F, X)) {
    return undefined;
  }
  // the rules of fourier differentiate with respect to w
  const w = usr_symbol('integral_w');
  const T = fourier(F, X, w);
  if (['fourier', 'dirac'].some((name) => Find(T, usr_symbol(name)))) {
    return undefined;
  }
  const [left, right] = [-1, 1].map((side) => besideZero(T, w, side));
  if (!left || !right || !isZeroAtomOrTensor(simplify(subtract(left, right)))) {
    return undefined;
  }
  const i = Constants.imaginaryunit;
  let value = simplify(right);
  if (Find(value, i)) {
    value = simplify(real(right));
  }
  return Find(value, i) ? undefined : divide(value, integer(3 - range));
}

// exp(-a*X) times abs(sin(X)) or floor(X) from 0 on, a > 0: the laplace
// transform of the rest at a. Nothing in the rest may grow like exp(X).
function dampedSteps(F: U, X: U): U | undefined {
  const s = usr_symbol('integral_s');
  let total: U = Constants.zero;
  if (!steps(F, X).length && !kinks(F, X).some((u) => hasTrig(u, X))) {
    return undefined;
  }
  for (const term of termsOf(F)) {
    const isExp = (p: U) => ispower(p) && cadr(p) === symbol(E);
    const exp = factorsOf(term).find(isExp);
    const lin = exp && linear(caddr(exp), X);
    const rest = multiply_all(factorsOf(term).filter((p) => p !== exp));
    if (
      !lin ||
      isNegative(lin[0]) !== true ||
      [E, SINH, COSH].some((name) => Find(rest, symbol(name)))
    ) {
      return undefined;
    }
    const L = laplace(rest, X, s);
    if (Find(L, symbol(LAPLACE))) {
      return undefined;
    }
    total = add(total, multiply(power(symbol(E), lin[1]), Eval(subst(L, s, negate(lin[0])))));
  }
  return simplify(total);
}

function isFiniteAt0(F: U, X: U): boolean {
  const removable = isRemovable(F, X, 0);
  // sin(a*x)/x has no number beside 0
  return removable === undefined ? limitAt0(F, X) !== undefined : removable;
}

function limitAt0(p: U, X: U): U | undefined {
  try {
    const value = limit(p, X, Constants.zero);
    return [INF, LIMIT].some((name) => Find(value, symbol(name))) ? undefined : value;
  } catch (error) {
    return undefined;
  }
}

// sin(g)^n or cos(g)^n with a linear g
function isOscillating(f: U, X: U): boolean {
  const g = ispower(f) && isposint(caddr(f)) ? cadr(f) : f;
  return (
    (isFn(g, SIN) || isFn(g, COS)) && Find(g, X) && !Find(derivative(cadr(g), X), X)
  );
}

// bounded factors times a rational function of negative degree, or times a
// rational function and 1/cosh, 1/sinh or exp(-a*X^2)
function isSmallAtInfinity(t: U, X: U): boolean {
  const others = factorsOf(t).filter((f) => !isOscillating(f, X));
  const decays = (f: U) => {
    if (!ispower(f)) {
      return false;
    }
    if (cadr(f) === symbol(E)) {
      const c = ispolyexpandedform(caddr(f), X) ? coeff(caddr(f), X) : [];
      return c.length === 3 && isNegative(c[2]) === true;
    }
    const g = cadr(f);
    return (
      (isFn(g, COSH) || isFn(g, SINH)) &&
      isposint(negate(caddr(f))) &&
      Find(g, X) &&
      !Find(derivative(cadr(g), X), X)
    );
  };
  const R = multiply_all(others.filter((f) => !decays(f)));
  const degree = (p: U) =>
    !Find(p, X) ? 0 : ispolyexpandedform(p, X) ? coeff(p, X).length - 1 : NaN;
  const d = degree(numerator(R)) - degree(denominator(R));
  return others.some(decays) ? !isNaN(d) : d < 0;
}

// the limit of T for w -> 0 from one side, when only sgn(u) jumps there
function besideZero(T: U, w: U, side: number): U | undefined {
  const at0 = (p: U) => Eval(subst(p, w, Constants.zero));
  let p = T;
  for (const u of kinks(T, w)) {
    if (isZeroAtomOrTensor(at0(u))) {
      const slope = at0(derivative(u, w));
      const s = isPositive(slope) ? side : isNegative(slope) ? -side : 0;
      if (!s) {
        return undefined;
      }
      p = subst(p, makeList(symbol(SGN), u), integer(s));
    }
  }
  try {
    return at0(p);
  } catch (error) {
    return limitAt0(p, w); // w/sinh(w), or a pole
  }
}
