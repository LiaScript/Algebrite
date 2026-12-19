import { run_test } from '../test-harness';

run_test([
  'mod(2.0,3.0)',
  '2',

  // the result takes the sign of the divisor: -2 = -1*3 + 1
  'mod(-2.0,3.0)',
  '1',

  'mod(2.0,-3.0)',
  '-1',

  'mod(-2.0,-3.0)',
  '-2',

  'mod(2,3)',
  '2',

  'mod(-2,3)',
  '1',

  'mod(2,-3)',
  '-1',

  'mod(-2,-3)',
  '-2',

  'mod(a,b)',
  'mod(a,b)',

  'mod(2.0,0.0)',
  'Stop: mod function: divide by zero',

  'mod(2,0)',
  'Stop: mod function: divide by zero',

  'mod(1.2,2)',
  '1.2',

  'mod(1/2,3)',
  '1/2',

  'mod(15,8.0)',
  '7',

  'mod(7,3)',
  '1',

  'mod(-7,3)',
  '2',

  'mod(7,-3)',
  '-2',

  'mod(0,5)',
  '0',

  'mod(5,1)',
  '0',

  'mod(6,3)',
  '0',

  'mod(12345678901234567890,97)',
  '3',

  'mod(2^100,7)',
  '2',

  'mod(x,3)',
  'mod(x,3)',

  'mod(7.5,2)',
  '1.5',

  // fractions and real constants: a-b*floor(a/b)
  'mod(-5/2,2)',
  '3/2',

  'mod(5/2,-2)',
  '-3/2',

  'mod(1/2,1/3)',
  '1/6',

  'mod(5/2,5/2)',
  '0',

  // 1 % 0.1 is 0.09999999999999995 in floating point
  'mod(1,0.1)',
  '0.0',

  'mod(pi,2)',
  '-2+pi',

  'mod(10,pi)',
  '10-3*pi',

  'mod(2*pi,pi)',
  '0',

  // log(8)/log(2) is 3
  'mod(log(8)/log(2),1)',
  '0',

  'float(mod(pi,2))',
  '1.141593...',

  'mod(i,2)',
  'mod(i,2)',

  'mod(inf,2)',
  'mod(inf,2)',

  'mod(5,inf)',
  'mod(5,inf)',

  'mod(x,0)',
  'Stop: mod function: divide by zero',

  // the rules of floor
  'limit(mod(x,2),x,2,left)',
  '2',

  'limit(mod(x,2),x,2,right)',
  '0',

  // 8/3-3*(2-3^(1/2))
  'defint(mod(x^2,3),x,0,2)',
  '-10/3+3*3^(1/2)',

  'integral(mod(x,2),x)',
  '2*floor(1/2*x)+1/2*x^2+2*floor(1/2*x)^2-2*x*floor(1/2*x)',

  'laplace(mod(t,1),t,s)',
  '1/s^2-exp(-s)/(s*(1-exp(-s)))',

  'defint(f(mod(x,2)),x,0,1)',
  'defint(f(mod(x,2)),x,0,1)',

  // integers only where all numbers are integers: 2*x = 1 modulo 4
  'solve(mod(2*x,4)=1,x)',
  'Stop: solve: no solution',

  'solve(mod(x,3)=1,x,n)',
  '1+3*n',

  'solve(mod(x,2)=1/2,x,n)',
  '1/2+2*n',

  'solve(mod(x,3)=7/2,x)',
  'Stop: solve: no solution',

  // inequalities over the reals
  'solve(mod(x,3)<1,x)',
  'and(x>=0,x<1)',

  // the remainder 1/3 is no integer
  'solve(3*mod(x,2)=1,x)',
  '1/3',

  // it was "no solution"
  'solve(mod(x^2,3)=1/2,x)',
  'Stop: solve: cannot solve the equation for x, try nsolve',

  'nsolve(mod(x,3)=1/2,x,4)',
  '3.5',
]);
