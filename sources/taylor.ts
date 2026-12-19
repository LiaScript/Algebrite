import { ABS, BESSELI, BESSELJ, BESSELK, BESSELY, cadr, car, cdr, Constants, DIRAC, INF, iscons, isdouble, LIMIT, LOG, NIL, ROUND, SGN, Sym, TAYLOR, U } from '../runtime/defs';
import { stop } from '../runtime/run';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from "../runtime/symbol";
import { add, subtract } from './add';
import { hasSymbol } from './assume';
import { evalAtValue, evalRest } from './at';
import { integer, nativeInt, rational } from './bignum';
import { derivative, regularDerivative } from './derivative';
import { Eval } from './eval';
import { factorial } from './factorial';
import { zzfloat } from './float';
import { guess } from './guess';
import { steps } from './fourier';
import { isinteger, isone, isZeroAtomOrTensor } from './is';
import { denominator } from './denominator';
import { numerator } from './numerator';
import { hasExtremum, hasPiecewise } from './piecewise';
import { power } from './power';
import { limit, regularizePoles } from './limit';
import { makeList } from './list';
import { modAsFloor } from './mod';
import { hasRootRest, rootsAsSeries } from './root_series';
import { divide, multiply } from './multiply';
import { simplify } from './simplify';
import { subst } from './subst';
import { checkArgCount, equal } from './misc';

// taylor(F, X, N, A): Taylor polynomial of F in X of degree N at A
export function Eval_taylor(p1: U) {
  checkArgCount(p1, 1, 4);
  return evalAtValue(evalRest(p1), evalTaylor);
}

function evalTaylor(p1: U): U {
  // 1st arg
  p1 = cdr(p1);
  const F = Eval(car(p1));

  // 2nd arg
  p1 = cdr(p1);
  let p2 = Eval(car(p1));
  const X = p2 === symbol(NIL) ? guess(F) : p2;

  // 3rd arg
  p1 = cdr(p1);
  p2 = Eval(car(p1));
  const N = p2 === symbol(NIL) ? integer(24) : p2; // 24: default number of terms

  // 4th arg
  p1 = cdr(p1);
  p2 = Eval(car(p1));
  const A = p2 === symbol(NIL) ? Constants.zero : p2; // 0: default expansion point

  return taylor(modAsFloor(F, X), X, N, A);
}

export function taylor(F: U, X: U, N: U, A: U): U {
  const k = nativeInt(N);
  if (isNaN(k)) {
    return makeList(symbol(TAYLOR), F, X, N, A);
  }
  // roots and abs: the series of both sides must be the same
  const bySides = (count: number): U | undefined => {
    const Gs = ([1, -1] as const).map((side) => rootsAsSeries(F, X, A, count, side));
    const Ts = Gs.map((G) => seriesAt(G, X, k, A));
    if (Ts.some(hasRootRest)) {
      return undefined;
    }
    return isZeroAtomOrTensor(simplify(subtract(Ts[0], Ts[1])))
      ? Ts[0]
      : stop('taylor: the function has no Taylor series there');
  };
  if (hasRootRest(rootsAsSeries(F, X, A, 0, 1))) {
    // a pole beside the root costs terms of its series
    const T = bySides(k) || bySides(k + 6) || bySides(k + 12);
    if (T) {
      return T;
    }
  }
  try {
    return seriesAt(F, X, k, A);
  } catch (e) {
    // cos(abs(x))
    if (Find(F, symbol(ABS)) && !equal(rootsAsSeries(F, X, A, 0, 1), F)) {
      return bySides(0) || stop('taylor: the function has no Taylor series there');
    }
    throw e;
  }
}

function seriesAt(F: U, X: U, k: number, A: U): U {
  // the branches of a piecewise must agree at A, derivative by derivative
  const hasCases = hasPiecewise(F) || (hasExtremum(F, X) && isdouble(zzfloat(subst(F, X, A))));
  const byLimit = hasCases && isdouble(zzfloat(A));
  try {
    return regularTaylor(F, X, k, A, (f) => (byLimit ? finiteLimit(f, X, A) : Eval(subst(f, X, A))));
  } catch (e) {
    // not analytic at A: a removable singularity or a pole still has a
    // (Laurent) series, from dividing numerator and denominator series
    // these have a logarithm there, no series
    const hasLog = [usr_symbol('Ei'), usr_symbol('Ci'), symbol(BESSELY), usr_symbol(BESSELK)].some((f) => Find(F, f));
    const q = quotientSeries(hasLog ? F : regularizePoles(F, X, A), X, k, A);
    if (q !== undefined) {
      return q;
    }
    // Si(x), cos(sqrt(x)): analytic, but the derivatives are quotients 0/0
    try {
      return regularTaylor(F, X, k, A, (f) => finiteLimit(f, X, A), regularDerivative);
    } catch (_) {
      if (hasSymbolicOrder(F, X)) {
        stop('taylor: the order of a Bessel function must be a number');
      }
      throw e;
    }
  }
}

// besselj(n,x) and besseli(n,x) start with x^n
function hasSymbolicOrder(p: U, X: U): boolean {
  return (
    iscons(p) &&
    Find(p, X) &&
    (([symbol(BESSELJ), symbol(BESSELY), usr_symbol(BESSELI), usr_symbol(BESSELK)].includes(car(p) as Sym) && hasSymbol(cadr(p))) ||
      p.tail().some((q) => hasSymbolicOrder(q, X)))
  );
}

function finiteLimit(F: U, X: U, A: U): U {
  const L = limit(F, X, A, [1, -1]);
  return Find(L, symbol(INF)) || Find(L, symbol(LIMIT)) ? stop('taylor: no finite limit') : L;
}

// log(0) stays symbolic, and sgn has the value 0 at its jump: only the next
// derivative, the impulse dirac(0), shows that abs(x) has no derivative at 0
function regularValue(value: U): U {
  if ([DIRAC, LOG].some((f) => Find(value, makeList(symbol(f), Constants.zero)))) {
    stop('taylor: the function has no Taylor series there');
  }
  return value;
}

const mayJump = (F: U) => !!Find(F, symbol(SGN)) || !!Find(F, symbol(ABS));

function regularTaylor(F: U, X: U, k: number, A: U, valueAtA: (f: U) => U, derive = derivative): U {
  let p5: U = Constants.one;
  // floor(x) at 1, round(x) at 1/2
  const jumps = steps(F, X).map((p) => {
    const u = Eval(subst(cadr(p), X, A));
    return isinteger(car(p) === symbol(ROUND) ? add(u, rational(1, 2)) : u);
  });
  if (k > 0 && jumps.includes(true)) {
    stop('taylor: the function has no Taylor series there');
  }
  let temp = regularValue(valueAtA(F)); // F: f(a)
  for (let i = 1; i <= k; i++) {
    F = derive(F, X); // F: f = f'

    if (isZeroAtomOrTensor(F)) {
      break;
    }

    // c = c * (x - a)
    p5 = multiply(p5, subtract(X, A));

    const arg1a = regularValue(valueAtA(F)); // F: f(a)
    temp = add(temp, divide(multiply(arg1a, p5), factorial(integer(i))));
  }
  if (k > 0 && mayJump(F)) {
    regularValue(valueAtA(derive(F, X)));
  }
  return temp;
}

// the Taylor coefficients of F at A, one per call
export function coefficients(F: U, X: U, A: U): () => U {
  let i = 0;
  return () => {
    const c = divide(regularValue(Eval(subst(F, X, A))), factorial(integer(i)));
    F = regularDerivative(F, X);
    i++;
    return c;
  };
}

// F = num/den with num = (X-A)^n0 * (n_0 + n_1 (X-A) + ...) and the same for
// den with d0: the quotient series q_j = (n_j - sum_{i=1..j} d_i q_(j-i)) / d_0
// times (X-A)^(n0-d0), up to the power k. undefined when F is no quotient or
// a series does not start within MAX_ORDER terms.
const MAX_ORDER = 12;

function quotientSeries(F: U, X: U, k: number, A: U): U | undefined {
  const den = denominator(F);
  if (isone(den)) {
    return undefined;
  }
  let nextN: () => U;
  let nextD: () => U;
  let n: U[];
  let d: U[];
  let n0 = 0;
  let d0 = 0;
  try {
    nextN = coefficients(numerator(F), X, A);
    nextD = coefficients(den, X, A);
    n = [nextN()];
    d = [nextD()];
    for (; isZeroAtomOrTensor(n[0]); n0++) {
      if (n0 === MAX_ORDER) {
        return undefined;
      }
      n = [nextN()];
    }
    for (; isZeroAtomOrTensor(d[0]); d0++) {
      if (d0 === MAX_ORDER) {
        return undefined;
      }
      d = [nextD()];
    }
    const shift = n0 - d0;
    const q: U[] = [];
    let result: U = Constants.zero;
    let pow: U = Constants.one; // (X-A)^j, expanded like regularTaylor does
    for (let j = 0; j + shift <= k; j++) {
      if (j > 0) {
        n.push(nextN());
        d.push(nextD());
        pow = multiply(pow, subtract(X, A));
      }
      let c = n[j];
      for (let i = 1; i <= j; i++) {
        c = subtract(c, multiply(d[i], q[j - i]));
      }
      q.push(divide(c, d[0]));
      const e = j + shift;
      const term =
        e >= 0
          ? multiply(q[j], e === j ? pow : power(subtract(X, A), integer(e)))
          : multiply(q[j], power(subtract(X, A), integer(e)));
      result = add(result, e >= 0 && e !== j ? Eval(term) : term);
    }
    if (mayJump(F)) {
      nextN();
      nextD();
    }
    return result;
  } catch (e) {
    return undefined;
  }
}
