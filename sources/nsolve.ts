import {
  caddr,
  cadddr,
  cadr,
  isdouble,
  istensor,
  NIL,
  U,
} from '../runtime/defs';
import { check_esc_flag, stop } from '../runtime/run';
import { symbol } from '../runtime/symbol';
import { double } from './bignum';
import { evalFree } from './at';
import { approxViolatesAssumptions } from './assume';
import { derivative } from './derivative';
import { Eval } from './eval';
import { zzfloat } from './float';
import { guess } from './guess';
import { equationToExpr } from './roots';
import { subst } from './subst';

const MAX_ITER = 100;

// nsolve(f, x, x0):     Newton's method from x0 (default 0), else the closest
//                       sign change
// nsolve(f, x, [a,b]):  bisection if f(a), f(b) differ in sign, else secant
// f may be an equation (lhs = rhs). Real roots only; see nroots for
// all (complex) roots of a polynomial.
export function Eval_nsolve(p1: U) {
  return evalFree(p1, nsolve);
}

function nsolve(p1: U): U {
  const f = equationToExpr(cadr(p1));
  const xArg = Eval(caddr(p1));
  const x = xArg === symbol(NIL) ? guess(f) : xArg;
  const start = Eval(cadddr(p1));

  const fn = (v: number) => toNumber(subst(f, x, double(v)));
  const checked = (root: number) => {
    if (approxViolatesAssumptions(root, 0, x)) {
      stop(`nsolve: the root found contradicts the assumptions about ${x}, try another start value`);
    }
    return double(root);
  };

  if (istensor(start)) {
    if (start.nelem !== 2) {
      stop('nsolve: interval must be [a,b]');
    }
    const a = toNumber(start.elem[0]);
    const b = toNumber(start.elem[1]);
    const fa = fn(a);
    const fb = fn(b);
    if (fa === 0 || fb === 0) {
      return checked(fa === 0 ? a : b);
    }
    return checked(
      Math.sign(fa) * Math.sign(fb) < 0
        ? bisection(fn, a, b, fa, fb)
        : secant(fn, a, b)
    );
  }

  const df = derivative(f, x);
  const x0 = start === symbol(NIL) ? 0 : toNumber(start);
  let root: number;
  try {
    root = newton(fn, (v) => toNumber(subst(df, x, double(v))), x0);
  } catch (e) {
    check_esc_flag();
    root = nearSignChange(fn, x0);
    if (Number.isNaN(root)) {
      throw e;
    }
  }
  return checked(root);
}

// For a start where the slope is 0 or leads away, as that of max(x,1) does
// at 0: the root at the sign change closest to x0, NaN when there is none.
// shortcut: steps of 0.1 that grow by 10% up to 10^4, two roots in one step
// are missed
function nearSignChange(f: Fn, x0: number): number {
  const value = (v: number) => {
    try {
      return f(v);
    } catch (e) {
      check_esc_flag();
      return NaN; // log(-1)
    }
  };
  const ends = [1, -1].map((side) => ({ side, x: x0, y: value(x0) }));
  for (let d = 0.1; d < 1e4; d = d * 1.1 + 0.1) {
    for (const end of ends) {
      const [x, y] = [x0 + end.side * d, value(x0 + end.side * d)];
      if (y === 0) {
        continue; // a root has a sign change beyond it, exp(-800) has none
      }
      if (Math.sign(y) * Math.sign(end.y) < 0) {
        try {
          const root = bisection(f, end.x, x, end.y, y);
          if (Math.abs(f(root)) <= Math.min(Math.abs(end.y), Math.abs(y))) {
            return root; // and no pole at x0 itself
          }
        } catch (e) {
          check_esc_flag(); // a pole
        }
      }
      [end.x, end.y] = [x, y];
    }
  }
  return NaN;
}

function toNumber(p: U): number {
  const r = zzfloat(p);
  if (!isdouble(r)) {
    stop('nsolve: expression does not evaluate to a real number: ' + r);
  }
  return r.d;
}

const converged = (dx: number, x: number) =>
  Math.abs(dx) < 1e-12 * Math.max(1, Math.abs(x));

function newton(f: Fn, df: Fn, x: number): number {
  for (let i = 0; i < MAX_ITER; i++) {
    const fx = f(x);
    if (fx === 0) {
      return x;
    }
    const dx = fx / df(x);
    if (!isFinite(dx)) {
      break;
    }
    x -= dx;
    if (converged(dx, x)) {
      return x;
    }
  }
  return stop('nsolve: no convergence, try another start value');
}

function secant(f: Fn, a: number, b: number): number {
  let fa = f(a);
  for (let i = 0; i < MAX_ITER; i++) {
    const fb = f(b);
    const dx = (fb * (b - a)) / (fb - fa);
    if (!isFinite(dx)) {
      break;
    }
    [a, fa, b] = [b, fb, b - dx];
    if (converged(dx, b)) {
      return b;
    }
  }
  return stop('nsolve: no convergence, try another interval');
}

function bisection(f: Fn, a: number, b: number, fa: number, fb: number): number {
  const bound = Math.max(Math.abs(fa), Math.abs(fb));
  for (let i = 0; i < 200 && !converged(b - a, a); i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (fm === 0) {
      return m;
    }
    if (Math.sign(fm) === Math.sign(fa)) {
      [a, fa] = [m, fm];
    } else {
      b = m;
    }
  }
  const m = (a + b) / 2;
  // near a root |f| shrinks; growing past both endpoints means the sign
  // change comes from a pole, e.g. tan(x) on [1,2]
  if (!(Math.abs(f(m)) <= bound)) {
    stop('nsolve: sign change without a root, the function has a pole');
  }
  return m;
}

type Fn = (v: number) => number;
