import { ABS, cadr, car, CEILING, Constants, COS, FLOOR, INTEGRAL, PI, ROUND, SGN, SIN, SUM, TAN, U } from '../runtime/defs';
import { check_esc_flag } from '../runtime/run';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from '../runtime/symbol';
import { add, subtract } from './add';
import { withSign } from './assume';
import { rational } from './bignum';
import { Eval } from './eval';
import { argumentsOf, steps } from './fourier';
import { integral } from './integral';
import { signsOut } from './invlaplace_periodic';
import { isinteger, isZeroAtomOrTensor } from './is';
import { linear } from './laplace';
import { makeList } from './list';
import { divide, multiply } from './multiply';
import { power } from './power';
import { simplify } from './simplify';
import { subst } from './subst';

// The continuous antiderivative of an F with floor(u), ceiling(u) or round(u),
// u = a*X+b: with N for floor(u) the integral G(N,X) is the right one between
// two jumps. At the jump X_n, where u = n, it rises by G(n,X_n)-G(n-1,X_n);
// the sum of these for n = 1 ... N is taken away. Its closed form is right for
// N < 0, too. undefined when there is none, or with u of different slopes
// (floor(x)*floor(x/2)); a sum of such terms is integrated term by term.
export function stepIntegral(F: U, X: U, depth: number): U | undefined {
  level++;
  try {
    return continuous(F, X, depth);
  } finally {
    level--;
  }
}

let level = 0; // abs(sin(x)) beside floor(x): each has an N of its own

function continuous(F: U, X: U, depth: number): U | undefined {
  const ss = steps(F, X);
  const shifted = (p: U) => (car(p) === symbol(ROUND) ? add(cadr(p), rational(1, 2)) : cadr(p));
  const u = shifted(ss[0]);
  const lin = linear(u, X);
  if (!lin || isZeroAtomOrTensor(lin[0])) {
    return undefined;
  }
  const [n, N] = [usr_symbol(`$k${level}`), usr_symbol(`$K${level}`)];
  let f = F;
  for (const p of ss) {
    // floor(u+k) = N+k and floor(k-u) = k-N-1 beside the jumps
    const up = car(p) === symbol(CEILING) ? Constants.one : Constants.zero;
    const [same, opposite] = [subtract(shifted(p), u), add(shifted(p), u)];
    if (!isinteger(same) && !isinteger(opposite)) {
      return undefined;
    }
    const value = isinteger(same) ? add(N, same) : subtract(subtract(opposite, N), Constants.one);
    f = subst(f, p, add(value, up));
  }
  const closed = withSign(n, 'integer', () =>
    withSign(N, 'integer', () => {
      try {
        const G = integral(Eval(f), X, depth + 1);
        if (Find(G, symbol(TAN))) {
          return undefined; // arctan(tan(x/2)/3) has jumps of its own
        }
        const at = divide(subtract(n, lin[1]), lin[0]);
        const beside = (k: U) => Eval(subst(subst(G, N, k), X, at));
        const jump = subtract(beside(n), beside(subtract(n, Constants.one)));
        return subtract(G, Eval(makeList(symbol(SUM), jump, n, Constants.one, N)));
      } catch (e) {
        check_esc_flag();
        return undefined; // no antiderivative, or a pole as for 1/floor(x)
      }
    })
  );
  if (!closed || [INTEGRAL, SUM].some((name) => Find(closed, symbol(name)))) {
    return undefined;
  }
  const floor = Eval(makeList(symbol(FLOOR), u));
  const I = Eval(signsOut(Eval(subst(closed, N, floor))));
  const short = simplify(I); // 2^floor(x)*(1+x-floor(x))
  return `${short}`.length < `${I}`.length ? short : I;
}

// sgn(sin(q)) = (-1)^floor(q/pi) beside its jumps, sgn(cos(q)) the same with
// floor(q/pi+1/2), and abs(v) = sgn(v)*v
export function waveIntegral(F: U, X: U, depth: number): U | undefined {
  let f = F;
  for (const v of argumentsOf([ABS, SGN], F, X)) {
    if (car(v) !== symbol(SIN) && car(v) !== symbol(COS)) {
      continue;
    }
    const turns = divide(cadr(v), symbol(PI));
    const floor = makeList(symbol(FLOOR), car(v) === symbol(SIN) ? turns : add(turns, rational(1, 2)));
    const sign = power(Constants.negOne, floor);
    f = subst(subst(f, makeList(symbol(SGN), v), sign), makeList(symbol(ABS), v), multiply(sign, v));
  }
  return f === F ? undefined : stepIntegral(Eval(f), X, depth);
}
