import { run_test } from '../test-harness';

// The variable of d, defint and limit already has a value (integral and at:
// integral_unknown.ts). d is the derivative at that value; a definite
// integral and a limit do not depend on it.
run_test([
  'F=d(f(x),x)',
  '',

  'x=2',
  '',

  'd(x^2,x)',
  '4',

  'd(x^2)',
  '4',

  // 6*x
  'd(x^3,x,2)',
  '12',

  'd(x*y,y)',
  '2',

  'd(x*y,[x,y])',
  '[y,2]',

  'd([x^2,x*y],x)',
  '[4,y]',

  'd(f(x),x)',
  "f'(2)",

  'F',
  "f'(2)",

  'd(x*f(x),x)',
  "2*f'(2)+f(2)",

  'd(integral(f(x),x),x)',
  'f(2)',

  'd(defint(f(t),t,0,x),x)',
  'f(2)',

  'defint(x^2,x,0,1)',
  '1/3',

  // the bound is the value
  'defint(x^2,x,0,x)',
  '8/3',

  // inner bound: the variable of the outer integral, x*x^2/2 from 0 to 1
  'defint(x*y,y,0,x,x,0,1)',
  '1/8',

  // outer bound: the value, y/2 from 0 to 2
  'defint(x*y,x,0,1,y,0,x)',
  '1',

  'defint(f(x),x,0,1)',
  'defint(f(x),x,0,1)',

  'defint(1/x,x,-1,1)',
  'Stop: defint: the integrand has a pole at x = 0 inside the interval',

  'limit(x^2,x,3)',
  '9',

  'limit(sin(x)/x,x,0)',
  '1',

  // the point is the value: x+2 at 2
  'limit((x^2-4)/(x-2),x,x)',
  '4',

  'limit(1/x,x,0,right)',
  'inf',

  // still there, after a Stop as well
  'x',
  '2',

  'x=y^2',
  '',

  'd(x^3,x)',
  '3*y^4',
]);

// names for variables and for the order
run_test([
  'v=x',
  '',

  'd(x^2,v)',
  '2*x',

  'defint(x^2,v,0,1)',
  '1/3',

  'limit(x^2,v,3)',
  '9',

  'X=[x,y]',
  '',

  'd(x^2*y,X)',
  '[2*x*y,x^2]',

  'n=2',
  '',

  'd(x^4,x,n)',
  '12*x^2',
]);
