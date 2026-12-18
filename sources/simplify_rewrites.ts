import { count } from '../runtime/count';
import {
  ARCCOS,
  ARCSIN,
  ARCTAN,
  caddr,
  cadr,
  car,
  Cons,
  Constants,
  COS,
  COSH,
  isadd,
  iscons,
  ismultiply,
  isNumericAtom,
  ispower,
  isrational,
  istensor,
  LOG,
  Num,
  PI,
  SIN,
  SINH,
  TAN,
  TANH,
  U
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { collectUserSymbols, symbol, usr_symbol } from '../runtime/symbol';
import { absval } from './abs';
import { add, add_all, subtract } from './add';
import { isReal } from './assume';
import { integer, rational } from './bignum';
import { denominator } from './denominator';
import { derivative } from './derivative';
import { Eval } from './eval';
import { factorpoly } from './factorpoly';
import { gcd } from './gcd';
import {
  equaln,
  isinteger,
  isnegativenumber,
  isone,
  ispolyexpandedform,
  ispositivenumber,
  isZeroAtomOrTensor
} from './is';
import { makeList } from './list';
import { equal } from './misc';
import { divide, multiply, multiply_all, multiply_noexpand, negate } from './multiply';
import { numerator } from './numerator';
import { factor_number } from './pollard';
import { power } from './power';
import { rationalize } from './rationalize';
import { sgn } from './sgn';
import { rootOneMinusSquare } from './sin';
import { simplify, simplify_trig } from './simplify';
import { subst } from './subst';
import { copy_tensor } from './tensor';

// Rewrites simplify() tries and keeps only when the result is shorter.

// Replaces every subexpression f maps to something, bottom-up untouched.
// Without any p itself comes back.
function mapTree(p: U, f: (q: U) => U | undefined): U {
  const r = f(p);
  if (r !== undefined) {
    return r;
  }
  if (!iscons(p)) {
    return p;
  }
  const before = [...p];
  const after = before.map((el) => mapTree(el, f));
  return after.some((el, i) => el !== before[i]) ? makeList(...after) : p;
}

// The same evaluated. Without a replacement nothing is evaluated: that would
// expand 2*(1+i).
function rewrite(p: U, f: (q: U) => U | undefined): U {
  const r = mapTree(p, f);
  return r === p ? p : Eval(r);
}

function shorter(candidate: U, p: U): U {
  return count(candidate) < count(p) ? candidate : p;
}

// log(8) = 3*log(2): logs of rationals are split over the prime factors, so
// that log(8)/log(2) = 3 and log(12)-log(3) = 2*log(2)
export function simplify_logs(p1: U): U {
  if (!Find(p1, symbol(LOG))) {
    return p1;
  }
  const split = mapTree(p1, (q) =>
    car(q) === symbol(LOG) && isrational(cadr(q)) && ispositivenumber(cadr(q))
      ? logOfRational(cadr(q) as Num)
      : undefined
  );
  return shorter(Eval(split), p1);
}

function logOfRational(q: Num): U {
  const part = (n: U): U => {
    if (isone(n)) {
      return Constants.zero;
    }
    const f = factor_number(n as Num);
    const factors = ismultiply(f) ? f.tail() : [f];
    return factors.reduce(
      (acc: U, t: U) =>
        add(
          acc,
          ispower(t)
            ? makeList(symbol('multiply'), caddr(t), makeList(symbol(LOG), cadr(t)))
            : makeList(symbol(LOG), t)
        ),
      Constants.zero
    );
  };
  return subtract(part(numerator(q)), part(denominator(q)));
}

// cosh^2 = 1+sinh^2 or sinh^2 = cosh^2-1, whichever gets shorter
export function simplify_hyperbolic(p1: U): U {
  if (!Find(p1, symbol(SINH)) && !Find(p1, symbol(COSH))) {
    return p1;
  }
  const evenPower = (fn: string, to: (u: U) => U) => (q: U) =>
    ispower(q) &&
    car(cadr(q)) === symbol(fn) &&
    isinteger(caddr(q)) &&
    !isnegativenumber(caddr(q)) &&
    (caddr(q) as Num).a.isEven()
      ? power(to(cadr(cadr(q))), divide(caddr(q), integer(2)))
      : undefined;
  const sq = (fn: string, u: U) => power(makeList(symbol(fn), u), integer(2));
  const viaSinh = Eval(
    mapTree(p1, evenPower(COSH, (u) => add(Constants.one, sq(SINH, u))))
  );
  const viaCosh = Eval(
    mapTree(p1, evenPower(SINH, (u) => subtract(sq(COSH, u), Constants.one)))
  );
  return shorter(viaCosh, shorter(viaSinh, p1));
}

// tan = sin/cos in both directions: tan is expanded when the trig rewrites
// then shorten the whole (1/(1+tan^2) = cos^2), and sin^n/cos^n is collected
// into tan^n. The same for sinh, cosh and tanh.
export function simplify_quotients(p1: U): U {
  if (Find(p1, symbol(TAN))) {
    const expanded = mapTree(p1, (q) =>
      car(q) === symbol(TAN)
        ? divide(makeList(symbol(SIN), cadr(q)), makeList(symbol(COS), cadr(q)))
        : undefined
    );
    p1 = shorter(simplify_trig(rationalize(Eval(expanded))), p1);
  }
  p1 = collectQuotient(p1, SIN, COS, TAN);
  return collectQuotient(p1, SINH, COSH, TANH);
}

function collectQuotient(p1: U, s: string, c: string, t: string): U {
  if (!Find(p1, symbol(s)) || !Find(p1, symbol(c))) {
    return p1;
  }
  const collected = mapTree(p1, (q) => {
    if (!ismultiply(q)) {
      return undefined;
    }
    const factors = q.tail();
    // [base, exponent] of a factor fn(u)^n with integer n
    const split = (f: U, fn: string): [U, number] | undefined => {
      const base = ispower(f) ? cadr(f) : f;
      const e = ispower(f) ? caddr(f) : Constants.one;
      return car(base) === symbol(fn) && isinteger(e)
        ? [base, (e as Num).a.toJSNumber()]
        : undefined;
    };
    for (const fs of factors) {
      const num = split(fs, s);
      if (!num || num[1] <= 0) {
        continue;
      }
      for (const fc of factors) {
        const den = split(fc, c);
        if (!den || den[1] >= 0 || !equal(cadr(den[0]), cadr(num[0]))) {
          continue;
        }
        const k = Math.min(num[1], -den[1]);
        const rest = factors.filter((f) => f !== fs && f !== fc);
        return [
          ...rest,
          power(makeList(symbol(t), cadr(num[0])), integer(k)),
          power(num[0], integer(num[1] - k)),
          power(den[0], integer(den[1] + k))
        ].reduce(multiply, Constants.one);
      }
    }
    return undefined;
  });
  return shorter(Eval(collected), p1);
}

// (x^2+2*x+1)^(1/2) = abs(x+1): an even power of a real factor leaves a
// root as a power of its absolute value, c*f^m*g for real f and even m is
// (c*g)^e*abs(f)^(m*e).
export function simplify_radicals(p1: U): U {
  const isRadical = (q: U) =>
    ispower(q) && isadd(cadr(q)) && isrational(caddr(q)) && !isinteger(caddr(q));
  return shorter(
    rewrite(p1, (q) => (isRadical(q) ? outOfRoot(cadr(q), caddr(q) as Num) : undefined)),
    p1
  );
}

function outOfRoot(base: U, e: Num): U | undefined {
  // sin(x), exp(x), ... as symbols
  const leaves: U[] = [];
  const names: U[] = [];
  const plain = (p: U): U => {
    if (isadd(p) || ismultiply(p)) {
      return makeList(car(p), ...p.tail().map(plain));
    }
    if (ispower(p) && isinteger(caddr(p)) && ispositivenumber(caddr(p))) {
      return makeList(car(p), plain(cadr(p)), caddr(p));
    }
    if (!iscons(p)) {
      return p;
    }
    let i = leaves.findIndex((l) => equal(l, p));
    if (i < 0) {
      i = leaves.push(p) - 1;
      names.push(usr_symbol('simplify_u' + i));
    }
    return names[i];
  };
  const P = Eval(plain(base));
  const vars: U[] = [];
  collectUserSymbols(P, vars);
  const X = vars.find((v) => ispolyexpandedform(P, v) && Find(gcd(P, derivative(P, v)), v));
  if (X === undefined) {
    return undefined; // square-free
  }
  const F = factorpoly(P, X);
  let inside: U = Constants.one;
  let outside: U = Constants.one;
  for (const f of ismultiply(F) ? F.tail() : [F]) {
    const [g, m] = ispower(f) && isinteger(caddr(f)) ? [cadr(f), caddr(f) as Num] : [f, undefined];
    const original = leaves.reduce((acc, l, i) => subst(acc, names[i], l), g);
    const even = m && m.a.isEven() ? m : m && add(m, Constants.negOne);
    const out = even && multiply(even, e);
    if (out && !isZeroAtomOrTensor(out) && isinteger(out) && isReal(Eval(original))) {
      outside = multiply_noexpand(outside, power(absval(Eval(original)), out));
      inside = multiply(inside, m === even ? Constants.one : original);
    } else {
      inside = multiply(inside, m ? power(original, m) : original);
    }
  }
  return outside === Constants.one ? undefined : multiply_noexpand(outside, power(inside, e));
}

// 4^x/2^x = 2^x: powers of positive rationals over the prime factors of their
// bases, and the other way round 2^x*3^x = 6^x
export function simplify_bases(p1: U): U {
  const isPower = (q: U) =>
    ispower(q) && isrational(cadr(q)) && ispositivenumber(cadr(q)) && !isNumericAtom(caddr(q));
  const split = rewrite(p1, (q) => {
    if (!isPower(q)) {
      return undefined;
    }
    const e = caddr(q);
    const primes = (n: U): U[] => {
      const f = isone(n) ? n : factor_number(n as Num);
      return ismultiply(f) ? f.tail() : [f];
    };
    const part = (n: U, sign: U) =>
      primes(n).map((f) =>
        ispower(f)
          ? power(cadr(f), multiply(multiply(sign, caddr(f)), e))
          : power(f, multiply(sign, e))
      );
    return multiply_all([
      ...part(numerator(cadr(q)), Constants.one),
      ...part(denominator(cadr(q)), Constants.negOne)
    ]);
  });
  p1 = shorter(split, p1);
  const collected = rewrite(p1, (q) => {
    const powers = ismultiply(q) ? q.tail().filter(isPower) : [];
    for (const a of powers) {
      const same = powers.filter((b) => equal(caddr(a), caddr(b)));
      if (same.length > 1) {
        const others = (q as Cons).tail().filter((f) => !same.includes(f));
        return multiply_all([...others, power(multiply_all(same.map(cadr)), caddr(a))]);
      }
    }
    return undefined;
  });
  return shorter(collected, p1);
}

// sin(2*arctan(x)) = 2*x/(x^2+1), and c*arcsin(u)+c*arccos(u) = c*pi/2,
// c*arctan(u)+c*arctan(1/u) = c*pi/2*sgn(u)
export function simplify_inverse_trig(p1: U): U {
  const arcs = [ARCSIN, ARCCOS, ARCTAN];
  if (!arcs.some((f) => Find(p1, symbol(f)))) {
    return p1;
  }
  const isArc = (p: U, names = arcs) => names.some((f) => car(p) === symbol(f));
  p1 = rewrite(p1, (q) => {
    const angle = cadr(q);
    return [SIN, COS, TAN].some((f) => car(q) === symbol(f)) &&
      ismultiply(angle) &&
      angle.tail().length === 2 &&
      isArc(caddr(angle)) &&
      (equaln(cadr(angle), 2) || equaln(cadr(angle), -2))
      ? ofDoubleArc(car(q), caddr(angle), cadr(angle))
      : undefined;
  });
  const halfPi = () => multiply(rational(1, 2), symbol(PI));
  const paired = rewrite(p1, (q) => {
    if (!isadd(q)) {
      return undefined;
    }
    const terms = q.tail().map((t) => {
      const fs = ismultiply(t) ? t.tail() : [t];
      const arc = fs.find((f) => isArc(f));
      return { t, arc, c: multiply_all(fs.filter((f) => f !== arc)) };
    });
    for (const a of terms) {
      for (const b of terms) {
        if (a === b || !a.arc || !b.arc || !equal(a.c, b.c)) {
          continue;
        }
        const [u, v] = [cadr(a.arc), cadr(b.arc)];
        const complementary = isArc(a.arc, [ARCSIN]) && isArc(b.arc, [ARCCOS]) && equal(u, v);
        const reciprocal =
          isArc(a.arc, [ARCTAN]) && isArc(b.arc, [ARCTAN]) && isone(simplify(multiply(u, v)));
        if (complementary || (reciprocal && isReal(u))) {
          const value = multiply(a.c, complementary ? halfPi() : multiply(halfPi(), sgn(u)));
          return add_all([value, ...terms.filter((s) => s !== a && s !== b).map((s) => s.t)]);
        }
      }
    }
    return undefined;
  });
  return shorter(paired, p1);
}

// f(k*arc) for k = 2 or -2 and arc = arcsin(u), arccos(u) or arctan(u)
function ofDoubleArc(f: U, arc: U, k: U): U {
  const u = cadr(arc);
  const u2 = power(u, integer(2));
  const two = integer(2);
  if (car(arc) === symbol(ARCTAN)) {
    // sin = 2*u/(1+u^2), cos = (1-u^2)/(1+u^2), tan = 2*u/(1-u^2)
    const d = add(Constants.one, u2);
    return f === symbol(COS)
      ? subtract(divide(two, d), Constants.one)
      : divide(multiply(k, u), f === symbol(SIN) ? d : subtract(Constants.one, u2));
  }
  // sin = 2*u*(1-u^2)^(1/2), cos = +-(1-2*u^2)
  const s = multiply(multiply(k, u), rootOneMinusSquare(u));
  const c = subtract(Constants.one, multiply(two, u2));
  const cos = car(arc) === symbol(ARCCOS) ? negate(c) : c;
  return f === symbol(SIN) ? s : f === symbol(COS) ? cos : divide(s, cos);
}

// sin, cos, tan of multiples of pi/10 and pi/8 as radicals. Only for what the
// user simplifies, and only when nothing else is there or it gets shorter:
// the nested radicals make roots of unity unreadable.
export function simplify_trig_constants(p1: U): U {
  if (istensor(p1)) {
    const T = copy_tensor(p1);
    T.elem = T.elem.map(simplify_trig_constants);
    return T;
  }
  const constant = (q: U) =>
    [SIN, COS, TAN].some((f) => car(q) === symbol(f)) ? trigConstant(car(q), cadr(q)) : undefined;
  const r = rewrite(p1, constant);
  if (r === p1) {
    return p1;
  }
  const factors = ismultiply(p1) ? p1.tail() : [p1];
  const alone = factors.length <= 2 && factors.every((f) => isrational(f) || constant(f));
  return alone ? r : shorter(simplify(r), p1);
}

function trigConstant(f: U, angle: U): U | undefined {
  const q = divide(multiply(integer(360), angle), symbol(PI));
  if (!isinteger(q)) {
    return undefined;
  }
  const halfDegrees = (((q as Num).a.toJSNumber() % 720) + 720) % 720;
  // the sine of n half degrees, by symmetry from the first quadrant
  const root = (p: U) => power(p, rational(1, 2));
  const [r2, r5] = [root(integer(2)), root(integer(5))];
  const sin = (n: number): U | undefined => {
    n = ((n % 720) + 720) % 720;
    if (n > 360) {
      const s = sin(n - 360);
      return s && negate(s);
    }
    const nested = (a: number, b: U, d: number) =>
      multiply(rational(1, d), root(add(integer(a), b)));
    switch (n > 180 ? 360 - n : n) {
      case 36:
        return multiply(rational(1, 4), add(r5, Constants.negOne));
      case 108:
        return multiply(rational(1, 4), add(r5, Constants.one));
      case 72:
        return nested(10, multiply(integer(-2), r5), 4);
      case 144:
        return nested(10, multiply(integer(2), r5), 4);
      case 45:
        return nested(2, negate(r2), 2);
      case 135:
        return nested(2, r2, 2);
    }
    return undefined;
  };
  if (f === symbol(SIN)) {
    return sin(halfDegrees);
  }
  if (f === symbol(COS)) {
    return sin(180 - halfDegrees);
  }
  const t = halfDegrees % 360;
  const tan: { [n: number]: () => U } = {
    36: () => multiply(rational(1, 5), root(subtract(integer(25), multiply(integer(10), r5)))),
    45: () => subtract(r2, Constants.one),
    72: () => root(subtract(integer(5), multiply(integer(2), r5))),
    108: () => multiply(rational(1, 5), root(add(integer(25), multiply(integer(10), r5)))),
    135: () => add(r2, Constants.one),
    144: () => root(add(integer(5), multiply(integer(2), r5)))
  };
  return tan[t] ? tan[t]() : tan[360 - t] && negate(tan[360 - t]());
}
