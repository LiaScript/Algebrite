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

// solve, roots, nroots, nsolve and coeff: the result does not depend on the
// value; taylor, apart and expand give functions of x, so their value
run_test([
  'X=[x,y]',
  '',

  'x=2',
  '',

  'solve(x^2=9,x)',
  '[-3,3]',

  'solve(x^2=9)',
  '[-3,3]',

  'solve(x^2=y,x)',
  '[-y^(1/2),y^(1/2)]',

  // without a variable: x is known, y is what is left
  'solve(x+y=5)',
  '3',

  'solve(x^2>4,x)',
  'or(x<-2,x>2)',

  'solve(exp(x)=3,x)',
  'log(3)',

  'solve([x+y=5,x-y=1],[x,y])',
  '[3,2]',

  'solve([x+y=5,x-y=1],X)',
  '[3,2]',

  'roots(x^2-9,x)',
  '[-3,3]',

  'roots(x^2-y)',
  '4',

  'nroots(x^2-2,x)',
  '[-1.414214...,1.414214...]',

  // the start is the value
  'nsolve(x^2=5,x,x)',
  '2.236068...',

  'nsolve(x^2=5,x,[2,3])',
  '2.236068...',

  'coeff(x^2+3*x,x,1)',
  '3',

  'coeff(x^2+3*x,1)',
  '3',

  // (2+y)^3 = ... + 3*2^2*y + ...
  'coeff((x+y)^3,y,1)',
  '12',

  // 1+x+x^2/2
  'taylor(exp(x),x,2)',
  '5',

  // 1+3*(x-1)
  'taylor(x^3,x,1,1)',
  '4',

  // around the value itself
  'taylor(exp(x),x,2,x)',
  'exp(2)',

  'taylor(f(x),x,1)',
  "2*f'(0)+f(0)",

  'apart(1/(x^2-1),x)',
  '1/3',

  'expand((x+1)*(y+1),x)',
  '3*y+3',

  'x',
  '2',
]);

// deg, leading, resultant and groebner do not depend on the value; quotient
// and dsolve give functions of x, so their value
run_test([
  'X=[x,y]',
  '',

  'x=2',
  '',

  'deg(x^3+1,x)',
  '3',

  'deg(x^3+1)',
  '3',

  // without a variable: x is known
  'deg(x^3*y)',
  '1',

  'leading(y*x^3+1,x)',
  'y',

  // x+1
  'quotient(x^2-1,x-1,x)',
  '3',

  'quotient(y^2-1,y-1,y)',
  'y+1',

  // x^2-y at the root 1 of x-1
  'resultant(x^2-y,x-1,x)',
  '-y+1',

  'resultant(x^2-5,x-1)',
  '-4',

  // polynomials in x and y, their values would be no basis
  'groebner([x^2-y,y-1],[x,y])',
  '[-1+x^2,-1+y]',

  'groebner([x^2-y,y-1],X)',
  '[-1+x^2,-1+y]',

  // without a list x is 2: 4-y = 0 and y-1 = 0 have no solution
  'groebner([x^2-y,y-1])',
  '[1]',

  // x^2/2+C1
  'dsolve(d(y(x),x)=x,y(x))',
  '2+C1',

  'dsolve(d(y(x),x)=y(x),y(x),y(0)=1)',
  'exp(2)',

  "dsolve(d(y(x),x,2)=-y(x),y(x),y(0)=1,y'(0)=0)",
  'cos(2)',

  // the condition at the value: cos(x)+tan(2)*sin(x) at 2
  'dsolve(d(y(x),x,2)=-y(x),y(x),y(0)=1,d(y(x),x)=0)',
  '1/(cos(2))',

  'dsolve(d(y(x),x)=f(x),y(x))',
  'C1+at(integral(f(x),x),x,2)',

  'x',
  '2',

  // a divisor that is 0 at the value
  'x=1',
  '',

  'quotient(x^2-1,x-1,x)',
  '2',

  'x=quote(x)',
  '',

  // the unknown function has a value
  'y=3',
  '',

  'dsolve(d(y(x),x)=x,y(x))',
  '1/2*x^2+C1',

  'y',
  '3',

  't=1',
  '',

  'dsolve([d(x(t),t)=y(t),d(y(t),t)=-x(t)],[x(t),y(t)])',
  '[C1*cos(1)+C2*sin(1),-C1*sin(1)+C2*cos(1)]',
]);

// eval and subst: the variable that is replaced, not its value
run_test([
  'g=x^2',
  '',

  'x=2',
  '',

  'eval(x^2,x,3)',
  '9',

  'eval(g,x,3)',
  '9',

  'subst(3,x,x^2)',
  '9',

  // the new value sees x
  'eval(x^2,x,x+1)',
  '9',

  // 7+x, and the x that is left is 2
  'eval(x^2+x,x^2,7)',
  '9',

  'eval(d(f(x),x),x,0)',
  "f'(0)",

  'y=5',
  '',

  'eval(x*y,x,3,y,4)',
  '12',

  'eval(x*y,x,3)',
  '15',

  'x',
  '2',
]);

// a later variable of d and integral with a value, or the order
run_test([
  'x=2',
  '',

  'd(x*y,y,x)',
  '1',

  // 6*x*y^2
  'd(x^2*y^3,y,x)',
  '12*y^2',

  // 12*x*y
  'd(x^2*y^3,y,2,x)',
  '24*y',

  'd(y^3,y,x)',
  '0',

  // x^2*y^2/4
  'integral(x*y,y,x)',
  'y^2',

  // x^2*y^4/24
  'integral(x*y^2,y,2,x)',
  '1/6*y^4',

  'y=3',
  '',

  'd(x^2*y^3,x,y)',
  '108',

  'integral(x*y,x,y)',
  '9',

  'x=quote(x)',
  '',

  'd(x^2*y^3,x,y)',
  '54*x',

  // n is an order, also when it occurs in the function
  'n=2',
  '',

  'd(x^4,x,n)',
  '12*x^2',

  'd(x^n,x,n)',
  '2',

  'integral(x^4,x,n)',
  '1/30*x^6',

  // any other name by the function: 3*a^2 at 2, and the second derivative
  'a=2',
  '',

  'd(a^3*x,x,a)',
  '12',

  'd(x^4,x,a)',
  '12*x^2',
]);

run_test([
  // 2*s/(s^2+1)^2 at s = 3, t is bound
  't=2',
  '',

  'laplace(t*sin(t),t,3)',
  '3/50',

  // a symbol as second argument is the variable, as third one the order
  'n=2',
  '',

  'd(n^3+x,n)',
  '12',

  'd(x^3,x,n)',
  '6*x',
]);
