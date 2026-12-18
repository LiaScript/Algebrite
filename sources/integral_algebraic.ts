import {
  ABS,
  ARCTAN,
  ARCTANH,
  Constants,
  COS,
  COSH,
  LOG,
  PI,
  SIN,
  SINH,
  TANH,
  U,
  caddr,
  cadr,
  car,
  doexpand,
  isadd,
  iscons,
  isdouble,
  ispower,
  isrational
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { symbol, usr_symbol } from '../runtime/symbol';
import { abs } from './abs';
import { add, subtract } from './add';
import { apart } from './expand';
import { isNegative, isPositive } from './assume';
import { integer, nativeInt } from './bignum';
import { coeff } from './coeff';
import { cosine } from './cos';
import { denominator } from './denominator';
import { derivative } from './derivative';
import { Eval } from './eval';
import { factor } from './factor';
import { zzfloat } from './float';
import {
  factorsOf,
  findWhere,
  finished,
  isFn,
  isRationalIn,
  product,
  realTerms,
  slope,
  together,
  tryIntegral
} from './integral_heuristic';
import { equalq, isinteger, isnegativenumber, ispolyfactoredorexpandedform, ispolyexpandedform, isZeroAtomOrTensor } from './is';
import { lcm } from './lcm';
import { makeList } from './list';
import { equal } from './misc';
import { divide, multiply, negate } from './multiply';
import { numerator } from './numerator';
import { power } from './power';
import { divpoly } from './quotient';
import { simplify } from './simplify';
import { sine } from './sin';
import { subst } from './subst';

// Integrals with roots of other things than one linear term, powers of
// 1/cosh and 1/sinh, and the denominators a*X^n+b. Called by
// heuristicIntegral, undefined when a method does not apply.

// p/q in lowest terms
const fraction = (p: number, q: number) => divide(integer(p), integer(q));
const half = () => fraction(1, 2);
const isRoot = (p: U, X: U) =>
  ispower(p) && isrational(caddr(p)) && !isinteger(caddr(p)) && Find(cadr(p), X);
const isSquareRoot = (p: U, X: U) => isRoot(p, X) && equalq(denominator(caddr(p)), 2, 1);

// the different bases of the roots with X in p
function rootBases(p: U, X: U, found: U[] = []): U[] {
  if (iscons(p)) {
    if (isRoot(p, X) && !found.some((g) => equal(g, cadr(p)))) {
      found.push(cadr(p));
    }
    p.tail().forEach((q) => rootBases(q, X, found));
  }
  return found;
}

// every power g^r in p becomes f(r)
function replacePowers(p: U, g: U, f: (r: U) => U): U {
  return ispower(p) && equal(cadr(p), g)
    ? f(caddr(p))
    : iscons(p)
    ? makeList(car(p), ...p.tail().map((q) => replacePowers(q, g, f)))
    : p;
}

// w = c+d*cos(q) or c+d*sin(q) with d = c or d = -c, q linear in X
function squareOfHalfAngle(w: U, X: U) {
  const t = findWhere(w, (p) => (isFn(p, SIN) || isFn(p, COS)) && Find(cadr(p), X));
  const a = t && slope(cadr(t), X);
  if (!a) {
    return undefined;
  }
  const u = usr_symbol('integral_u');
  const W = subst(w, t, u);
  const d = derivative(W, u);
  const c = Eval(subtract(W, multiply(d, u)));
  const same = equal(c, d);
  if ([c, d].some((p) => Find(p, X) || Find(p, u)) || !(same || equal(c, negate(d)))) {
    return undefined;
  }
  // sin(q) = cos(q-pi/2)
  const isCos = isFn(t, COS);
  const h = divide(isCos ? cadr(t) : subtract(cadr(t), divide(symbol(PI), integer(2))), integer(2));
  return { t, a, c, d, same, isCos, h };
}

const MAX_HALVES = 20;

// P(cos(q))*w^r with w = c+-c*cos(q), r half an odd number, P a polynomial,
// or the same with sin(q). With S = sin(q) (-cos(q) for sin), d = +-c,
//   r*I(r) = d*S*w^(r-1) + c*(2r-1)*I(r-1)
// and I(-1/2) = 2*cos(q/2)*arctanh(sin(q/2))/w^(1/2) from w = 2c*cos(q/2)^2.
export function rootOfOnePlusCos(F: U, X: U): U | undefined {
  const fs = factorsOf(F);
  const root = fs.find((f) => isSquareRoot(f, X));
  const s = root && squareOfHalfAngle(cadr(root), X);
  if (!s) {
    return undefined;
  }
  const { t, a, c, d, same, isCos, h } = s;
  const w = cadr(root);
  const v = usr_symbol('integral_w');
  // cos(q) = (w-c)/d
  const P = doexpand(
    Eval,
    subst(product(fs.filter((f) => f !== root)), t, divide(subtract(v, c), d))
  );
  if (Find(P, X) || (Find(P, v) && !ispolyexpandedform(P, v))) {
    return undefined;
  }
  const S = isCos ? sine(cadr(t)) : negate(cosine(cadr(t)));
  const I = (k: number): U => {
    // k = 2r
    const r = fraction(k, 2);
    if (k === -1) {
      const [x, y] = same ? [cosine(h), sine(h)] : [negate(sine(h)), cosine(h)];
      return divide(
        multiply(multiply(integer(2), x), makeList(symbol(ARCTANH), y)),
        power(w, half())
      );
    }
    const term = (e: U) => multiply(multiply(d, S), power(w, e));
    if (k > 0) {
      const front = term(subtract(r, Constants.one));
      return divide(k === 1 ? front : add(front, multiply(multiply(c, integer(k - 1)), I(k - 2))), r);
    }
    return divide(
      subtract(multiply(fraction(k + 2, 2), I(k + 2)), term(r)),
      multiply(c, integer(k + 1))
    );
  };
  const k0 = nativeInt(multiply(integer(2), caddr(root)));
  const ps = Find(P, v) ? coeff(P, v) : [P];
  if (Math.abs(k0) + 2 * ps.length > MAX_HALVES) {
    return undefined;
  }
  const sum = ps.reduce((acc: U, p, i) => add(acc, multiply(p, I(k0 + 2 * i))), Constants.zero);
  return divide(sum, a);
}

// (c+-c*cos(q))^r with c > 0 and r half an odd number as
// (2c)^r*abs(cos(q/2))^(2r), for defint, which splits at the zeros
export function rootsAsAbs(p: U, X: U): U {
  if (!iscons(p) || !Find(p, X)) {
    return p;
  }
  const s = isSquareRoot(p, X) ? squareOfHalfAngle(cadr(p), X) : undefined;
  if (s && isPositive(s.c) === true) {
    const f = makeList(symbol(ABS), makeList(symbol(s.same ? COS : SIN), s.h));
    return multiply(
      power(multiply(integer(2), s.c), caddr(p)),
      power(f, multiply(integer(2), caddr(p)))
    );
  }
  const args = p.tail().map((q) => rootsAsAbs(q, X));
  return args.every((q, i) => q === p.tail()[i]) ? p : Eval(makeList(car(p), ...args));
}

// Rational in X and roots of one g = (a*X+b)/(c*X+d): u = g^(1/n),
// X = (b-d*u^n)/(c*u^n-a)
export function rootOfQuotient(F: U, X: U, depth: number): U | undefined {
  const bases = rootBases(F, X);
  if (bases.length !== 1) {
    return undefined;
  }
  const g = bases[0];
  const G = together(g);
  const [N, D] = [numerator(G), denominator(G)];
  const isLinear = (p: U) => !Find(p, X) || (ispolyexpandedform(p, X) && coeff(p, X).length === 2);
  if (!Find(D, X) || !isLinear(N) || !isLinear(D)) {
    return undefined;
  }
  let n: U = Constants.one;
  replacePowers(F, g, (r) => ((n = lcm(n, denominator(r))), r));
  const at0 = (p: U) => Eval(subst(p, X, Constants.zero));
  const [a, b, c, d] = [derivative(N, X), at0(N), derivative(D, X), at0(D)];
  const u = usr_symbol('integral_u' + depth);
  const un = power(u, n);
  const x = divide(subtract(b, multiply(d, un)), subtract(multiply(c, un), a));
  const inU = Eval(subst(replacePowers(F, g, (r) => power(u, multiply(n, r))), X, x));
  const H = simplify(together(multiply(inU, simplify(derivative(x, u)))));
  if (Find(H, X) || !isRationalIn(H, u)) {
    return undefined;
  }
  const I = tryIntegral(H, u, depth);
  if (!I) {
    return undefined;
  }
  // u^(k*n+m) is g^k*u^m: the rational parts cancel
  const back = power(g, divide(Constants.one, n));
  return finished(replaceIn(realTerms(I, u), u, back, N, D, nativeInt(n)));
}

// I at u = back with back^n = N/D. The rational factors of a term go over one
// denominator, where u^n is replaced by N/D: 1/(1+u^2) is (1+x)/2 for
// u^2 = (1-x)/(1+x)
function replaceIn(I: U, u: U, back: U, N: U, D: U, n: number): U {
  // p as D^q*p and q
  const reduced = (p: U): [U, number] => {
    const k = Find(p, u) && ispolyexpandedform(p, u) ? coeff(p, u) : [p];
    const q = Math.floor((k.length - 1) / n);
    const terms = k.map((c, i) => {
      const j = Math.floor(i / n);
      const g = multiply(power(N, integer(j)), power(D, integer(q - j)));
      return multiply(c, multiply(g, power(u, integer(i % n))));
    });
    return [doexpand(Eval, terms.reduce(add, Constants.zero)), q];
  };
  // the rational terms together, u stays in no denominator then
  const isFunction = (f: U) => Find(f, u) && iscons(f) && !ispower(f) && !isadd(f);
  const groups = new Map<string, [U, U]>();
  for (const t of isadd(I) ? I.tail() : [I]) {
    const fs = factorsOf(t);
    const functions = product(fs.filter(isFunction));
    const R = product(fs.filter((f) => !isFunction(f)));
    const known = groups.get(`${functions}`);
    groups.set(`${functions}`, [functions, known ? add(known[1], R) : R]);
  }
  return [...groups.values()].reduce((acc: U, [functions, sum]) => {
    const R = together(sum);
    const [p, q] = [numerator(R), denominator(R)].map((r) => reduced(doexpand(Eval, r)));
    const ratio = simplify(divide(multiply(p[0], power(D, integer(q[1] - p[1]))), q[0]));
    return add(acc, Eval(subst(multiply(ratio, functions), u, back)));
  }, Constants.zero);
}

// A sum with square roots in the denominator times its conjugate:
// 1/(sqrt(X+1)+sqrt(X)) = sqrt(X+1)-sqrt(X)
export function rationalizedRoots(F: U, X: U, depth: number): U | undefined {
  let [N, D] = [numerator(F), denominator(F)];
  const v = usr_symbol('integral_w');
  let changed = false;
  for (let i = 0; i < 3; i++) {
    const root = findWhere(D, (p) => isSquareRoot(p, X));
    if (!root) {
      break;
    }
    const g = cadr(root);
    // D = P+Q*v, v = g^(1/2)
    const inV = doexpand(
      Eval,
      replacePowers(D, g, (r) => {
        const k = subtract(r, half());
        return isinteger(k) ? multiply(power(g, k), v) : power(g, r);
      })
    );
    if (!ispolyexpandedform(inV, v)) {
      return undefined;
    }
    const k = coeff(inV, v);
    const even = k.reduce(
      (acc: U, c, j) => (j % 2 ? acc : add(acc, multiply(c, power(g, integer(j / 2))))),
      Constants.zero
    );
    const odd = k.reduce(
      (acc: U, c, j) => (j % 2 ? add(acc, multiply(c, power(g, integer((j - 1) / 2)))) : acc),
      Constants.zero
    );
    if (isZeroAtomOrTensor(Eval(even))) {
      return undefined;
    }
    N = multiply(N, subtract(even, multiply(odd, power(g, half()))));
    D = doexpand(Eval, subtract(power(even, integer(2)), multiply(power(odd, integer(2)), g)));
    if (isZeroAtomOrTensor(D)) {
      return undefined;
    }
    changed = true;
  }
  if (!changed || findWhere(D, (p) => isRoot(p, X))) {
    return undefined;
  }
  const I = tryIntegral(doexpand(Eval, divide(N, D)), X, depth);
  return I && realTerms(I, X);
}

// Square roots of two linear terms: u is one of them, the other one becomes
// the root of a quadratic in u
export function twoLinearRoots(F: U, X: U, depth: number): U | undefined {
  const bases = rootBases(F, X);
  if (
    bases.length !== 2 ||
    !bases.every((g) => slope(g, X)) ||
    findWhere(F, (p) => isRoot(p, X) && !isSquareRoot(p, X))
  ) {
    return undefined;
  }
  const u = usr_symbol('integral_u' + depth);
  for (const g of bases) {
    const a = slope(g, X);
    const x = divide(subtract(power(u, integer(2)), Eval(subst(g, X, Constants.zero))), a);
    const inU = Eval(subst(replacePowers(F, g, (r) => power(u, multiply(integer(2), r))), X, x));
    const I = tryIntegral(Eval(divide(multiply(integer(2), multiply(inU, u)), a)), u, depth);
    if (I) {
      return Eval(subst(realTerms(I, u), u, power(g, half())));
    }
  }
  return undefined;
}

// S(X)/sqrt(Q), S rational, Q = a*X^2+b*X+c, through the partial fractions of
// S. With q = Q(p), q' = Q'(p), v = X-p the integral of 1/(v*sqrt(Q)) is
//   q > 0: -log(abs((2*q+q'*v+2*sqrt(q)*sqrt(Q))/v))/sqrt(q)
//   q < 0: arctan((2*q+q'*v)/(2*sqrt(-q)*sqrt(Q)))/sqrt(-q)
//   q = 0: -2*sqrt(Q)/(q'*v)
// and 1/(v^k*sqrt(Q)) its derivative of order k-1 with respect to p over
// (k-1)!, for q != 0.
export function overRootOfQuadratic(F: U, X: U, depth: number): U | undefined {
  const fs = factorsOf(F);
  const roots = fs.filter((f) => isSquareRoot(f, X));
  if (roots.length !== 1 || rootBases(F, X).length !== 1) {
    return undefined;
  }
  const Q = cadr(roots[0]);
  if (!ispolyexpandedform(Q, X) || coeff(Q, X).length !== 3) {
    return undefined;
  }
  const root = power(Q, half());
  const simplePole = (p: U, k: number): U | undefined => {
    const at = (g: U, x: U) => Eval(subst(g, X, x));
    const q = simplify(at(Q, p));
    const dQ = derivative(Q, X);
    if (isZeroAtomOrTensor(q)) {
      return k === 1
        ? divide(multiply(integer(-2), root), multiply(at(dQ, p), subtract(X, p)))
        : undefined;
    }
    const sign = isPositive(q) === true ? 1 : isNegative(q) === true ? -1 : 0;
    if (!sign) {
      return undefined;
    }
    const P = k === 1 ? p : usr_symbol('integral_p');
    const qP = at(Q, P);
    const v = subtract(X, P);
    const s = power(multiply(integer(sign), k === 1 ? q : qP), half());
    const top = add(multiply(integer(2), qP), multiply(at(dQ, P), v));
    const two = multiply(multiply(integer(2), s), root);
    let I =
      sign > 0
        ? divide(
            subtract(
              makeList(symbol(LOG), abs(v)),
              makeList(symbol(LOG), makeList(symbol(ABS), add(top, two)))
            ),
            s
          )
        : divide(makeList(symbol(ARCTAN), divide(top, two)), s);
    if (k === 1) {
      return Eval(I);
    }
    // log(abs(w)) and log(w) have the same derivatives
    I = I && sign > 0 ? divide(subtract(makeList(symbol(LOG), v), makeList(symbol(LOG), add(top, two))), s) : I;
    for (let i = 1; i < k; i++) {
      I = divide(derivative(I, P), integer(i));
    }
    return realTerms(Eval(subst(I, P, p)), X);
  };
  const r = add(caddr(roots[0]), half()); // F = S/sqrt(Q), S = R*Q^r
  const S = simplify(multiply(product(fs.filter((f) => f !== roots[0])), power(Q, r)));
  const isPoly = (p: U) => !Find(p, X) || ispolyfactoredorexpandedform(p, X);
  if (!isPoly(numerator(S)) || !isPoly(denominator(S))) {
    return undefined;
  }
  const parts = apart(S, X);
  let sum: U = Constants.zero;
  let simple: U = Constants.zero; // polynomials and P/Q^j
  for (const t of isadd(parts) ? parts.tail() : [parts]) {
    const poles = factorsOf(t).filter(
      (f) => ispower(f) && isinteger(caddr(f)) && isnegativenumber(caddr(f)) && Find(cadr(f), X)
    );
    const g = poles[0] && cadr(poles[0]);
    if (!g || !Find(divide(Q, g), X)) {
      simple = add(simple, t);
      continue;
    }
    const k = -nativeInt(caddr(poles[0]));
    const N = product(factorsOf(t).filter((f) => f !== poles[0]));
    const c = poles.length === 1 && ispolyexpandedform(g, X) ? coeff(g, X) : [];
    let I: U | undefined;
    if (c.length === 2 && !Find(N, X)) {
      const J = simplePole(negate(divide(c[0], c[1])), k);
      I = J && multiply(divide(N, power(c[1], integer(k))), J);
    } else if (c.length === 3 && k === 1 && isPositive(discriminant(c)) === true) {
      // N/(l*(X-r1)*(X-r2))
      const s = power(discriminant(c), half());
      const r12 = [s, negate(s)].map((w) => divide(subtract(w, c[1]), multiply(integer(2), c[2])));
      const Js = r12.map((p) => simplePole(p, 1));
      I =
        Js[0] &&
        Js[1] &&
        divide(
          subtract(
            multiply(Eval(subst(N, X, r12[0])), Js[0]),
            multiply(Eval(subst(N, X, r12[1])), Js[1])
          ),
          s
        );
    }
    I = I || eulerSubstitution(divide(t, root), X, depth);
    if (!I) {
      return undefined;
    }
    sum = add(sum, I);
  }
  if (!isZeroAtomOrTensor(simple)) {
    const G = divide(simple, root);
    const I = equal(G, F) ? undefined : tryIntegral(G, X, depth);
    if (!I) {
      return undefined;
    }
    sum = add(sum, I);
  }
  return finished(Eval(sum));
}

// b^2-4*a*c of the coefficients [c, b, a]
function discriminant([c, b, a]: U[]): U {
  return subtract(power(b, integer(2)), multiply(integer(4), multiply(a, c)));
}

// Rational in X and R = sqrt(a*X^2+b*X+c), Euler's substitutions:
//   a > 0: t = R+sqrt(a)*X, X = (t^2-c)/(2*sqrt(a)*t+b), R = t-sqrt(a)*X
//   c > 0: t = (R-sqrt(c))/X, X = (b-2*sqrt(c)*t)/(t^2-a), R = X*t+sqrt(c)
export function eulerSubstitution(F: U, X: U, depth: number): U | undefined {
  const bases = rootBases(F, X);
  const Q = bases[0];
  if (
    bases.length !== 1 ||
    !ispolyexpandedform(Q, X) ||
    findWhere(F, (p) => isRoot(p, X) && !isSquareRoot(p, X))
  ) {
    return undefined;
  }
  const k = coeff(Q, X);
  if (k.length !== 3 || !k.every(isrational)) {
    return undefined;
  }
  const [c, b, a] = k;
  const t = usr_symbol('integral_t' + depth);
  const two = integer(2);
  if (equal(power(b, two), multiply(integer(4), multiply(a, c)))) {
    return undefined; // the root is an absolute value
  }
  const R0 = power(Q, half());
  let x: U, R: U, back: U;
  if (isPositive(a)) {
    const s = power(a, half());
    x = divide(subtract(power(t, two), c), add(multiply(two, multiply(s, t)), b));
    R = subtract(t, multiply(s, x));
    back = add(R0, multiply(s, X));
  } else if (isPositive(c)) {
    const s = power(c, half());
    x = divide(subtract(b, multiply(two, multiply(s, t))), subtract(power(t, two), a));
    R = add(multiply(x, t), s);
    back = divide(subtract(R0, s), X);
  } else {
    return undefined;
  }
  R = simplify(R);
  const inT = Eval(subst(replacePowers(F, Q, (r) => power(R, multiply(two, r))), X, x));
  const H = simplify(together(multiply(inT, simplify(derivative(x, t)))));
  if (Find(H, X) || !isRationalIn(H, t)) {
    return undefined;
  }
  const I = tryIntegral(H, t, depth);
  return I && Eval(subst(realTerms(I, t), t, back));
}

const MAX_POWER = 40;

// 1/cosh(q)^n, 1/sinh(q)^n and tanh(q)^n, n > 2, q linear in X:
//   (n-1)*I(n) = sinh/cosh^(n-1) + (n-2)*I(n-2)
//   (n-1)*I(n) = -cosh/sinh^(n-1) - (n-2)*I(n-2)
//   tanh: I(n) = I(n-2) - tanh^(n-1)/(n-1)
export function hyperbolicPower(F: U, X: U, depth: number): U | undefined {
  if (!ispower(F) || !isinteger(caddr(F))) {
    return undefined;
  }
  const f = cadr(F);
  const e = nativeInt(caddr(F));
  const n = Math.abs(e);
  const isTanh = isFn(f, TANH);
  const isCosh = isFn(f, COSH);
  const a = (isTanh || isCosh || isFn(f, SINH)) && slope(cadr(f), X);
  if (!a || n < 3 || n > MAX_POWER || (isTanh ? e < 0 : e > 0)) {
    return undefined;
  }
  const rest = tryIntegral(power(f, integer(e < 0 ? e + 2 : e - 2)), X, depth);
  if (!rest) {
    return undefined;
  }
  const [n1, sign] = [integer(n - 1), integer(isCosh ? 1 : -1)];
  if (isTanh) {
    return subtract(rest, divide(power(f, n1), multiply(n1, a)));
  }
  const other = makeList(symbol(isCosh ? SINH : COSH), cadr(f));
  const front = divide(multiply(other, power(f, integer(1 - n))), a);
  return divide(multiply(sign, add(front, multiply(integer(n - 2), rest))), n1);
}

// P/Q^n, n = 2, 3, ... or half an odd number, also negative, for
// Q = a*X^2+b*X+c. The digits B*X+C of P in base Q give (B*X+C)/Q^m with
//   integral of Q'/Q^m = -1/((m-1)*Q^(m-1)), and with D = 4*a*c-b^2
//   (m-1)*D*I(m) = Q'/Q^(m-1) + 2*a*(2m-3)*I(m-1)
// upwards to I(1) or I(1/2), or downwards to it for m < 0
export function quadraticPower(F: U, X: U, depth: number): U | undefined {
  // denominator() would expand the power
  const fs = factorsOf(F);
  const Dx = fs.find(
    (f) =>
      ispower(f) &&
      isrational(caddr(f)) &&
      isinteger(multiply(caddr(f), integer(2))) &&
      ispolyexpandedform(cadr(f), X) &&
      coeff(cadr(f), X).length === 3
  );
  const N = doexpand(Eval, product(fs.filter((f) => f !== Dx)));
  if (!Dx || (Find(N, X) && !ispolyexpandedform(N, X))) {
    return undefined;
  }
  const Q = cadr(Dx);
  const n2 = -nativeInt(multiply(caddr(Dx), integer(2))); // 2n
  const isOdd = n2 % 2 !== 0;
  if ((n2 < 3 && !isOdd) || Math.abs(n2) > 2 * MAX_POWER || (n2 === 1 && !Find(N, X))) {
    return undefined;
  }
  const [c, b, a] = coeff(Q, X);
  const disc = subtract(multiply(integer(4), multiply(a, c)), power(b, integer(2)));
  if (isPositive(disc) !== true && isNegative(disc) !== true) {
    return undefined;
  }
  const dQ = derivative(Q, X);
  const lower = (m2: number) => power(Q, fraction(2 - m2, 2)); // 1/Q^(m-1)
  const I = (m2: number): U | undefined => {
    if (m2 === 1 || m2 === 2) {
      const I0 = tryIntegral(lower(m2 + 2), X, depth);
      return I0 && realTerms(I0, X);
    }
    if (m2 < 0) {
      const next = I(m2 + 2);
      return (
        next &&
        divide(
          subtract(multiply(multiply(disc, fraction(m2, 2)), next), multiply(dQ, lower(m2 + 2))),
          multiply(a, integer(2 * (m2 - 1)))
        )
      );
    }
    const rest = m2 === 3 ? Constants.zero : I(m2 - 2);
    return (
      rest &&
      divide(
        add(multiply(dQ, lower(m2)), multiply(multiply(a, integer(2 * (m2 - 3))), rest)),
        multiply(disc, fraction(m2 - 2, 2))
      )
    );
  };
  let rest = N;
  let sum: U = Constants.zero;
  for (let m2 = n2; !isZeroAtomOrTensor(rest); m2 -= 2) {
    if (m2 <= 0 && !isOdd) {
      return undefined; // partial fractions come first
    }
    const quotient = divpoly(rest, Q, X);
    const digit = doexpand(Eval, subtract(rest, multiply(quotient, Q)));
    rest = quotient;
    // B*X+C = B/(2*a)*Q' + C-B*b/(2*a)
    const B = divide(derivative(digit, X), multiply(integer(2), a));
    const C = subtract(Eval(subst(digit, X, Constants.zero)), multiply(B, b));
    const first =
      m2 === 2
        ? makeList(symbol(LOG), isPositive(Q) === true ? Q : abs(Q))
        : divide(lower(m2), fraction(2 - m2, 2));
    const second = isZeroAtomOrTensor(C) ? C : I(m2);
    if (second === undefined) {
      return undefined;
    }
    sum = add(sum, add(multiply(B, first), multiply(C, second)));
  }
  return finished(Eval(sum));
}

const MAX_DEGREE = 30;

// the smallest n <= MAX_DEGREE with X^n = q modulo the polynomial D, q a
// constant: [n, q], or undefined
function binomialMultiple(d: U[]): [number, U] | undefined {
  const deg = d.length - 1;
  if (d.slice(1, -1).every(isZeroAtomOrTensor)) {
    return [deg, negate(divide(d[0], d[deg]))];
  }
  if (!d.every(isrational)) {
    return undefined;
  }
  const m = d.map((c) => divide(c, d[deg]));
  // X^n mod D, coefficients from the lowest
  let r: U[] = m.slice(0, -1).map(negate);
  for (let n = deg; n <= MAX_DEGREE; n++) {
    if (r.slice(1).every(isZeroAtomOrTensor)) {
      return [n, r[0]];
    }
    const top = r[deg - 1];
    r = r.map((_, i) => subtract(i ? r[i - 1] : Constants.zero, multiply(top, m[i])));
  }
  return undefined;
}

// partial fractions are nicer when every factor of D is of degree 3 or less or
// a polynomial in X^2 of degree 4
export function hasEasyFactors(D: U, X: U): boolean {
  const isEasy = (g: U) => {
    const c = Find(g, X) && ispolyexpandedform(g, X) ? coeff(g, X) : [];
    return c.length < 5 || (c.length === 5 && [c[1], c[3]].every(isZeroAtomOrTensor));
  };
  return coeff(D, X).every(isrational) && factorsOf(factor(D, X)).every(isEasy);
}

// P/D with deg P < deg D > 3 and D a divisor of X^n-q, n <= MAX_DEGREE: X^8+1,
// x^4+x^3+x^2+x+1. With rho = abs(q)^(1/n) the roots of X^n-q are
// rho*exp(i*w), w = 2j*pi/n for q > 0 and (2j+1)*pi/n for q < 0. With
// s = +-rho^(m+1-n)/n a pair of them contributes to the integral of X^m/(X^n-q)
//   s*cos((m+1)*w)*log(X^2-2*rho*cos(w)*X+rho^2)
//   - 2*s*sin((m+1)*w)*arctan((X-rho*cos(w))/(rho*sin(w)))
// and a real root r = +-rho the term s*(r/rho)^(m+1)*log(abs(X-r)). P is
// multiplied by (X^n-q)/D; the roots of this factor are left out.
export function binomialDenominator(F: U, X: U): U | undefined {
  const D = denominator(F);
  if (!Find(D, X) || !ispolyexpandedform(D, X)) {
    return undefined;
  }
  const d = coeff(D, X);
  if (d.length < 5) {
    return undefined;
  }
  if (hasEasyFactors(D, X)) {
    return undefined;
  }
  const log = (p: U) => makeList(symbol(LOG), p);
  const parts = binomialParts(F, X);
  return (
    parts &&
    finished(
      Eval(
        parts.reduce((sum: U, { C, S, c, e, rho2 }) => {
          if (!e) {
            return add(sum, multiply(C, log(abs(subtract(X, c)))));
          }
          const quadratic = add(
            subtract(power(X, integer(2)), multiply(multiply(integer(2), c), X)),
            rho2
          );
          const atan = makeList(symbol(ARCTAN), divide(subtract(X, c), e));
          return add(sum, subtract(multiply(C, log(quadratic)), multiply(multiply(integer(2), S), atan)));
        }, Constants.zero)
      )
    )
  );
}

type BinomialPart = { C: U; S: U; c: U; rho2: U; e?: U }; // rho2 = c^2+e^2

// P/D as the sum of C/(X-c) for the real roots c of D and of
// 2*(C*(X-c)-S*e)/((X-c)^2+e^2) for the pairs c+-i*e, see above
export function binomialParts(F: U, X: U): BinomialPart[] | undefined {
  const [N, D] = [numerator(F), denominator(F)];
  if (!Find(D, X) || !ispolyexpandedform(D, X) || (Find(N, X) && !ispolyexpandedform(N, X))) {
    return undefined;
  }
  const d = coeff(D, X);
  if (d.length < 4 || isZeroAtomOrTensor(d[0])) {
    return undefined;
  }
  const [n, q] = binomialMultiple(d) || [0, Constants.zero];
  const sign = isPositive(q) ? 1 : isPositive(negate(q)) ? -1 : 0;
  if (!n || n > MAX_DEGREE || !sign) {
    return undefined;
  }
  const cofactor =
    n === d.length - 1
      ? divide(Constants.one, d[n])
      : divpoly(subtract(power(X, integer(n)), q), D, X);
  // only the values of P at the roots of D count: the shorter one of P and
  // P modulo D
  const coefficients = (p: U) => (Find(p, X) ? coeff(p, X) : [p]);
  const size = (p: U[]) => p.filter((c) => !isZeroAtomOrTensor(c)).length;
  let ps = coefficients(doexpand(Eval, multiply(N, cofactor)));
  if (ps.length >= d.length) {
    const P = doexpand(Eval, multiply(N, cofactor));
    const r = coefficients(doexpand(Eval, subtract(P, multiply(divpoly(P, D, X), D))));
    ps = size(r) < size(ps) ? r : ps;
  }
  if (ps.length > n) {
    return undefined;
  }
  const rho = power(abs(q), fraction(1, n));
  // cos(k*pi/n) and sin(k*pi/n) through an angle up to pi/2
  const cos = (k: number): U => {
    k = k % (2 * n);
    k = k > n ? 2 * n - k : k;
    return 2 * k > n ? negate(cos(n - k)) : cosine(multiply(fraction(k, n), symbol(PI)));
  };
  const sin = (k: number): U => {
    k = k % (2 * n);
    return k > n
      ? negate(sin(k - n))
      : 2 * k > n
      ? sin(n - k)
      : sine(multiply(fraction(k, n), symbol(PI)));
  };
  // is rho*exp(i*k*pi/n) a root of the cofactor?
  const isExtra = (k: number): boolean => {
    if (n === d.length - 1) {
      return false;
    }
    const radius = toNumber(rho);
    let [re, im, scale] = [0, 0, 0];
    d.forEach((c, i) => {
      const v = toNumber(c) * radius ** i;
      re += v * Math.cos((i * k * Math.PI) / n);
      im += v * Math.sin((i * k * Math.PI) / n);
      scale += Math.abs(v);
    });
    return Math.hypot(re, im) > 1e-9 * scale;
  };
  const parts: BinomialPart[] = [];
  for (let k = sign > 0 ? 0 : 1; k <= n; k += 2) {
    if (isExtra(k)) {
      continue;
    }
    const [C, S] = [cos, sin].map((f) =>
      ps.reduce(
        (acc: U, p, m) =>
          isZeroAtomOrTensor(p)
            ? acc
            : add(acc, multiply(multiply(p, power(rho, integer(m + 1 - n))), f(k * (m + 1)))),
        Constants.zero
      )
    );
    parts.push({
      C: divide(C, integer(sign * n)),
      S: divide(S, integer(sign * n)),
      c: multiply(rho, cos(k)),
      rho2: power(rho, integer(2)),
      e: k === 0 || k === n ? undefined : multiply(rho, sin(k))
    });
  }
  return parts;
}

function toNumber(p: U): number {
  const v = zzfloat(p);
  return isdouble(v) ? v.d : NaN;
}
