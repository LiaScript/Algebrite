import { run_test } from '../test-harness';

// The variable of d, defint, limit, ... already has a value (integral and at:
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

// laplacian, jacobian, gradient and hessian: like d
run_test([
  'X=[x,y]',
  '',

  'x=2',
  '',

  'laplacian(x^2*y,[x,y])',
  '2*y',

  // 6*x*y
  'laplacian(x^3*y,[x,y])',
  '12*y',

  'laplacian(x^3*y,X)',
  '12*y',

  'laplacian(f(x),[x])',
  "f''(2)",

  // [2*x*y,x^2]
  'gradient(x^2*y,[x,y])',
  '[4*y,4]',

  'jacobian([x^2,x*y],[x,y])',
  '[[4,0],[y,2]]',

  // [[6*x*y,3*x^2],[3*x^2,0]]
  'hessian(x^3*y,[x,y])',
  '[[12*y,12],[12,0]]',
]);

// transforms: the result does not depend on the value of the variable, but on
// that of the target
run_test([
  't=2',
  '',

  'laplace(t^2,t,s)',
  '2/(s^3)',

  'laplace(t^2)',
  '2/(s^3)',

  'laplace(f(t),t,s)',
  'laplace(f(t),t,s)',

  'invlaplace(1/s^2,s,t)',
  '2',

  't=quote(t)',
  '',

  's=3',
  '',

  'laplace(t^2,t,s)',
  '2/27',

  // 2*s/(s^2+1)^2, through the derivative with respect to s
  'laplace(t*sin(t),t,s)',
  '3/50',

  'laplace(f(t),t,s)',
  'laplace(f(t),t,3)',

  'invlaplace(1/s^2,s,t)',
  't',

  's',
  '3',

  'x=2',
  '',

  'fourier(exp(-x^2),x,w)',
  'pi^(1/2)*exp(-1/4*w^2)',

  'fourier(exp(-x^2))',
  'pi^(1/2)*exp(-1/4*w^2)',

  'fourier(g(x),x,w)',
  'fourier(g(x),x,w)',

  // -i*sqrt(pi)/2*w*exp(-w^2/4) at 3
  'fourier(x*exp(-x^2),x,3)',
  '-3/2*i*pi^(1/2)*exp(-9/4)',

  'fouriercoeff(x,x,3)',
  '[0,2/3]',

  // 2*sin(x)-sin(2*x) at 2
  'fourierseries(x,x,2)',
  '2*sin(2)-sin(4)',

  'fourierseries(g(x),x,3)',
  'fourierseries(g(x),x,3)',

  'x=quote(x)',
  '',

  'w=2',
  '',

  'invfourier(exp(-w^2),w,x)',
  'exp(-1/4*x^2)/(2*pi^(1/2))',
]);

// curl and div: the variables are always x, y and z
run_test([
  'V=[x^2*y,y^2,x*z]',
  '',

  'x=2',
  '',

  // 2*x+1+1
  'div([x^2,y,z])',
  '6',

  // [0,0,2*x-x]
  'curl([x*y,x^2,z])',
  '[0,0,2]',

  'div([f(x),0,0])',
  "f'(2)",

  'y=3',
  '',

  // 2*x*y+2*y+x
  'div(V)',
  '20',

  'z=5',
  '',

  // [2*x*y-x^2,y-y^2,2*x*z-z]
  'curl([y*z,x^2*z,x*y^2])',
  '[8,-6,15]',

  // not a vector yet: x stays, its value is not what div works on
  'div(x*A)',
  'div(A*x)',

  'x',
  '2',

  // a symbol as value: 2*x+2 at x = t
  'x=t',
  '',

  'div([x^2,y,z])',
  '2*t+2',

  'div([x^2,y])',
  'Stop: div: 3-vector expected',
]);
