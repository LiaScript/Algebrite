import {
  cadddr,
  caddr,
  cadr,
  Constants,
  doexpand,
  NIL,
  SYMBOL_X,
  U
} from '../runtime/defs';
import { inChildScope, set_binding, symbol, withFreeVariables } from "../runtime/symbol";
import { boundToValue } from './at';
import { isZeroAtomOrTensor } from './is';
import { subtract } from './add';
import { Eval } from './eval';
import { filter } from './filter';
import { divide } from './multiply';
import { power } from './power';
import { subst } from './subst';

/* coeff =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
p,x,n

General description
-------------------
Returns the coefficient of x^n in polynomial p. The x argument can be omitted for polynomials in x.

*/
export function Eval_coeff(p1: U) {
  // coeff(p,n) is coeff(p,x,n)
  const two = cadddr(p1) === symbol(NIL);
  const variable = two ? symbol(SYMBOL_X) : caddr(p1);
  const N = Eval(two ? caddr(p1) : cadddr(p1));

  // divide p by x^n, keep the constant part
  return withFreeVariables(boundToValue([variable]), () => {
    const X = Eval(variable);
    return filter(divide(Eval(cadr(p1)), power(X, N)), X);
  });
}

//-----------------------------------------------------------------------------
//
//  Get polynomial coefficients
//
//  Input:  p(x) (the polynomial)
//
//          x (the variable)
//
//  Output:    Returns the array of coefficients:
//
//      [Coefficient of x^0, ..., Coefficient of x^(n-1)]
//
//-----------------------------------------------------------------------------

export function coeff(p: U, x: U): U[] {
  const coefficients = [];

  // each c is evaluated, so p must be too, else p - c may not cancel
  // structurally (-(-1)^(5/6) vs its evaluated rectangular form) and the
  // loop divides by x until subst(p, x, 0) divides by zero. x stays free.
  p = inChildScope(() => {
    set_binding(x, x);
    return Eval(p);
  });

  while (true) {
    const c = Eval(subst(p, x, Constants.zero));
    coefficients.push(c);

    p = subtract(p, c);

    // a tensor of zeros too: x-[1,2] is [x-1,x-2], and the loop ran forever
    if (isZeroAtomOrTensor(p)) {
      return coefficients;
    }

    p = doexpand(divide, p, x);
  }
}
