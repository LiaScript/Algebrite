import {
  AT,
  caddr,
  cadddr,
  cadr,
  car,
  cddr,
  Constants,
  DERIVATIVE,
  DIRAC,
  INTEGRAL,
  iscons,
  isNumericAtom,
  issymbol,
  istensor,
  NIL,
  Sym,
  SYMBOL_S,
  SYMBOL_T,
  SYMBOL_X,
  SYMBOL_Y,
  SYMBOL_Z,
  U,
} from '../runtime/defs';
import { Find } from '../runtime/find';
import { equal } from './misc';
import { get_binding, is_usr_symbol, symbol, usr_symbol, withFreeVariables } from '../runtime/symbol';
import { Eval } from './eval';
import { guess } from './guess';
import { isZeroAtomOrTensor } from './is';
import { makeList } from './list';
import { subst } from './subst';

/* at =====================================================================

at(expr, x, value) is expr at x = value, the substitution done after
differentiating: at(d(y(t),t),t,0) is y'(0).

It stays unevaluated while expr has a derivative with respect to x that
can't be computed (an unknown function). For an unknown function of the
variable alone, d(...d(y(x),x)...,x), it prints as y'(value), y''(value),
..., and y'(value) can be typed in.

*/

export function Eval_at(p1: U): U {
  const x = issymbol(caddr(p1)) ? caddr(p1) : Eval(caddr(p1));
  const value = Eval(cadddr(p1));
  const result = () => at(Eval(cadr(p1)), x, value);
  return withFreeVariables(issymbol(x) ? [x] : [], result);
}

// The variables among ps that have a value (x=2). One that stands for another
// symbol or a list of them (v=x, X=[x,y]) only names these and is replaced.
export function boundToValue(ps: U[]): Sym[] {
  const names = (v: U) => issymbol(v) || (istensor(v) && v.tensor.elem.some(issymbol));
  return ps.filter((p) => issymbol(p) && p !== symbol(NIL) && !names(Eval(p))) as Sym[];
}

// d(f,x) and integral(f,x) after x=2: the result in x, then its value at 2.
export function evalAtValue(p1: U, evaluate: (p: U) => U): U {
  const arg = caddr(p1) === symbol(NIL) ? guess(cadr(p1)) : caddr(p1);
  const later = iscons(p1) ? boundToValue(p1.tail().slice(2)) : [];
  const xs = boundToValue(listed(arg)).concat(laterVariables(cadr(p1), later));
  return evalFreeThenAt(xs, () => evaluate(p1));
}

// In d(f,x,y) a symbol with a number may be the next variable or the order n
// of d(f,x,n). x, y, z, t, s are variables, i to n orders as in d(x^n,x,n),
// any other name is a variable when f depends on it.
function laterVariables(f: U, later: Sym[]): Sym[] {
  if (later.length === 0) {
    return later;
  }
  const F = withFreeVariables(later, () => Eval(f));
  const isOrder = (s: Sym) =>
    isNumericAtom(Eval(s)) &&
    !variableNames().includes(s) &&
    (/^[i-n]$/.test(s.printname) || !Find(F, s));
  return later.filter((s) => !isOrder(s));
}

// the names guess() knows
const variableNames = (): U[] => [SYMBOL_X, SYMBOL_Y, SYMBOL_Z, SYMBOL_T, SYMBOL_S].map(symbol);

// solve(f,x,...) after x=2: x is free in f, the result does not depend on its
// value.
export function evalFree(p1: U, evaluate: (p: U) => U): U {
  const xs = variablesToFree(cadr(p1), caddr(p1));
  const call = xs.length > 0 ? evalRest(p1) : p1;
  return withFreeVariables(xs, () => evaluate(call));
}

// The variables given as arg that have a value. Without arg the variable is
// guessed: after x=2 as y in solve(x+y=5).
export function variablesToFree(f: U, arg: U): Sym[] {
  if (arg === symbol(NIL)) {
    if (variableNames().some((s) => Find(f, s) && get_binding(s) === s)) {
      return [];
    }
    arg = guess(f);
  }
  return boundToValue(listed(arg));
}

// the arguments after f and x (start value, expansion point) evaluated: they
// see the value of x
export function evalRest(p1: U): U {
  return iscons(p1)
    ? makeList(car(p1), ...p1.tail().map((p, i) => (i < 2 ? p : Eval(p))))
    : p1;
}

// [x,y], also through X=[x,y]
function listed(arg: U): U[] {
  const list = issymbol(arg) ? get_binding(arg) : arg;
  return istensor(list) ? list.tensor.elem : [arg];
}

// evaluate() with the variables xs free, then their values in the result
export function evalFreeThenAt(xs: Sym[], evaluate: () => U): U {
  if (xs.length === 0) {
    return evaluate();
  }
  const values = xs.map(Eval);
  return withFreeVariables(xs, () =>
    xs.reduce((p: U, x, i) => at(p, x, values[i]), evaluate())
  );
}

// laplace(f,t,s), fourier(f,x,w) and their inverses, with the default names x
// and y: the variable is free in f, also after t=2. A target that is no symbol
// (s=3) goes in at the end, the rules differentiate with respect to it.
export function evalTransform(p1: U, x: U, y: U, transform: (f: U, x: U, y: U) => U): U {
  const variable = caddr(p1) === symbol(NIL) ? x : caddr(p1);
  const target = Eval(cadddr(p1) === symbol(NIL) ? y : cadddr(p1));
  return withFreeVariables(boundToValue([variable]), () => {
    const f = Eval(cadr(p1));
    const X = Eval(variable);
    if (!issymbol(target)) {
      const z = usr_symbol('$z'); // the parser can't produce it
      const F = transform(f, X, z);
      // not transform(f, X, target): the rules differentiate with respect to
      // it. An open call with another f ends here in the next round.
      return car(F) === car(p1) && equal(cadr(F), f)
        ? makeList(car(p1), f, X, target)
        : Eval(subst(F, z, target));
    }
    return transform(f, X, target);
  });
}

export function at(expr: U, x: U, value: U): U {
  // subst turns each derivative with respect to x into an at(); for expr
  // itself that must not be evaluated again, it would come back here
  const open = car(expr) === symbol(DERIVATIVE) || car(expr) === symbol(INTEGRAL);
  if (open && caddr(expr) === x) {
    return makeAt(expr, x, value);
  }
  return Eval(subst(expr, x, value));
}

// Substituting a free symbol not already in expr just renames the
// variable: at(d(y(t),t),t,a) is d(y(a),a).
export function canRename(expr: U, value: U): boolean {
  return is_usr_symbol(value) && !Find(expr, value);
}

// The unevaluated at(), in canonical form: primes use a fixed variable, so
// y'(0) from subst, from laplace and typed in are the same expression.
export function makeAt(expr: U, x: U, value: U): U {
  if (isAwayFromImpulse(expr, x, value)) {
    return Constants.zero;
  }
  if (canRename(expr, value)) {
    return Eval(subst(expr, x, value));
  }
  if (primeOrder(expr, x) > 0 && x !== primeVariable()) {
    return makeAt(subst(expr, x, primeVariable()), primeVariable(), value);
  }
  return makeList(symbol(AT), expr, x, value);
}

// dirac'(-1): the derivatives of an impulse are 0 beside it, like dirac(-1)
function isAwayFromImpulse(expr: U, x: U, value: U): boolean {
  while (car(expr) === symbol(DERIVATIVE) && caddr(expr) === x) {
    expr = cadr(expr);
  }
  return car(expr) === symbol(DIRAC) && isZeroAtomOrTensor(Eval(subst(expr, x, value)));
}

// placeholder variable of the prime notation, the parser can't produce it
export function primeVariable(): U {
  return usr_symbol('$x');
}

// n for d(...d(y(x),x)...,x) with y a function of x alone, else 0
export function primeOrder(expr: U, x: U): number {
  let n = 0;
  while (car(expr) === symbol(DERIVATIVE) && caddr(expr) === x) {
    expr = cadr(expr);
    n++;
  }
  const isCallOfXAlone =
    iscons(expr) &&
    issymbol(car(expr)) &&
    cadr(expr) === x &&
    cddr(expr) === symbol(NIL);
  return isCallOfXAlone ? n : 0;
}

// "y''(0)" for at(d(d(y(x),x),x),x,0), else null
export function primeName(p: U): string | null {
  if (car(p) !== symbol(AT)) {
    return null;
  }
  const expr = cadr(p);
  const n = primeOrder(expr, caddr(p));
  if (n === 0) {
    return null;
  }
  let f = expr;
  while (car(f) === symbol(DERIVATIVE)) {
    f = cadr(f);
  }
  return car(f).toString() + "'".repeat(n);
}

// y'(value) typed in: at(d(y(x),x),x,value) with the prime variable
export function primeCall(name: string, order: number, value: U): U {
  const x = primeVariable();
  let expr = makeList(usr_symbol(name), x);
  for (let i = 0; i < order; i++) {
    expr = makeList(symbol(DERIVATIVE), expr, x);
  }
  return makeList(symbol(AT), expr, x, value);
}
