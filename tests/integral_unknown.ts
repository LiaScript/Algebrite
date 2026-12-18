import { run_test } from '../test-harness';

// Integrals of functions that are not defined stay unevaluated. The expected
// values follow from linearity, the fundamental theorem and Leibniz' rule.
run_test([
  'integral(f(x),x)',
  'integral(f(x),x)',

  'd(integral(f(x),x),x)',
  'f(x)',

  'integral(2*f(x)+x,x)',
  '2*integral(f(x),x)+1/2*x^2',

  'integral(1/f(x),x)',
  'integral(1/(f(x)),x)',

  'integral(f(x),x,2)',
  'integral(integral(f(x),x),x)',

  'd(integral(f(x),x,2),x,2)',
  'f(x)',

  // under the integral sign
  'd(integral(f(x,y),x),y)',
  'integral(d(f(x,y),y),x)',

  'd(integral(f(x),x),y)',
  '0',

  // these have an antiderivative
  'integral(d(f(x),x)*g(x)+f(x)*d(g(x),x),x)',
  'f(x)*g(x)',

  'integral(d(f(x),x)/f(x),x)',
  'log(f(x))',

  // no unknown function, or a part that is simply not found
  'integral(zeta(x),x)',
  'Stop: integral: sorry, could not find a solution',

  'integral(f(x)+x^x,x)',
  'Stop: integral: sorry, could not find a solution',

  // u = t*x would make d(f(u),x) = 0
  'integral(d(f(t*x),x),t)',
  'integral(d(f(t*x),x),t)',

  // the antiderivative at a point, not the integral of f(0)
  'subst(0,x,integral(f(x),x))',
  'at(integral(f(x),x),x,0)',

  'limit(integral(f(x),x),x,0)',
  'at(integral(f(x),x),x,0)',

  'd(at(integral(f(x),x),x,0),x)',
  '0',

  'd(at(integral(f(x),x),x,t^2),t)',
  '2*t*f(t^2)',

  // continuous at 0, and its derivative is the integrand again
  'integral(piecewise(f(x),x<0,x),x)',
  'piecewise(integral(f(x),x),x<0,at(integral(f(x),x),x,0)+1/2*x^2)',

  'd(integral(piecewise(f(x),x<0,x),x),x)',
  'piecewise(f(x),x<0,x)',

  'dsolve(d(y(x),x)=f(x),y(x))',
  'C1+integral(f(x),x)',

  'printlatex(integral(f(x),x))',
  '\\int \\! f(x) \\, \\mathrm{d} x',
]);

run_test([
  'defint(f(x),x,a,b)',
  'defint(f(x),x,a,b)',

  'defint(f(x),x,a,a)',
  '0',

  'defint(2*f(x)+x,x,0,1)',
  '1/2+2*defint(f(x),x,0,1)',

  // the rest diverges: nothing is split off
  'defint(f(x)+1,x,0,inf)',
  'defint(1+f(x),x,0,inf)',

  'defint(x*y*f(x),x,0,1,y,0,1)',
  '1/2*defint(x*f(x),x,0,1)',

  'defint(d(f(x),x),x,a,b)',
  '-f(a)+f(b)',

  'd(defint(f(t),t,0,x),x)',
  'f(x)',

  'd(defint(f(t),t,x,x^2),x)',
  '-f(x)+2*x*f(x^2)',

  'd(defint(x^2*f(t),t,0,x),x)',
  '2*x*defint(f(t),t,0,x)+x^2*f(x)',

  'd(defint(f(t*x),t,0,1),x)',
  'defint(d(f(t*x),x),t,0,1)',

  'd(defint(f(x),x,a,b),x)',
  '0',
]);

run_test([
  // defined afterwards
  'F=integral(f(x),x)',
  '',

  'f(x)=x^2',
  '',

  'F',
  '1/3*x^3',
]);

// The variable already has a value: the antiderivative in x, then its value
run_test([
  'F=integral(f(x),x)',
  '',

  'x=2',
  '',

  'integral(x^2,x)',
  '8/3',

  'integral(x^2)',
  '8/3',

  // x^4/12 at 2
  'integral(x^2,x,2)',
  '4/3',

  'integral(5,x)',
  '10',

  'integral(x*y,y)',
  'y^2',

  'integral(f(x),x)',
  'at(integral(f(x),x),x,2)',

  'F',
  'at(integral(f(x),x),x,2)',

  'integral(d(f(x),x),x)',
  'f(2)',

  'at(x^2,x,3)',
  '9',

  // the value survives, also when integral stops
  'integral(x^x,x)',
  'Stop: integral: sorry, could not find a solution',

  'x',
  '2',

  'x=y^2',
  '',

  'integral(x,x)',
  '1/2*y^4',

  'x=quote(x)',
  '',

  'F',
  'integral(f(x),x)',

  // a name for the variable, and a name for the order
  'v=x',
  '',

  'integral(x^2,v)',
  '1/3*x^3',

  'n=2',
  '',

  'integral(x^4,x,n)',
  '1/30*x^6',
]);
