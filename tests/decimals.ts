import { run_test } from '../test-harness';

// Decimal numbers in algorithms that need exact coefficients: they are taken
// as fractions (sources/decimals.ts) and the result is decimal again.
run_test([
  // a whole exponent stays an integer, so polynomials remain polynomials
  '0.5*x^2',
  '0.5*x^2',

  'x^2.0+x^2',
  '2.0*x^2',

  'deg(x^2+0.5*x,x)',
  '2',

  'leading(0.5*x^2+x,x)',
  '0.5',

  'nroots(x^2-0.5)',
  '[-0.707107...,0.707107...]',

  // e stays e next to decimals
  'exp(x)+0.5',
  '0.5+exp(x)',

  'float(exp(x/2))',
  'exp(0.5*x)',

  'float(exp(2))',
  '7.389056...',
]);

run_test([
  'gcd(0.5*x,x*y)',
  '0.5*x',

  // gcd(x^2-1/4,x-1/2) = 1/4*(2*x-1)
  'gcd(x^2-0.25,x-0.5)',
  '0.5*x-0.25',

  // x*y+x/2 = x*(y+1/2); overflowed the stack
  'abs(0.5*x+x*y)',
  '1.0*abs(x)*abs(y+0.5)',

  'rationalize(0.5*x/y+x*y)',
  '1.0*x*(y^2+0.5)/y',

  'simplify(0.5*x+0.5*y)',
  '0.5*x+0.5*y',

  // no rounding error left
  'simplify(0.1*x+0.2*x-0.3*x)',
  '0.0',

  'simplify((x^2-0.25)/(x-0.5))',
  'x+0.5',

  'simplify(0.5*sin(x)^2+0.5*cos(x)^2)',
  '0.5',

  'factor(x^2-0.25)',
  '0.25*(2.0*x-1.0)*(2.0*x+1.0)',

  // 0.02*(50*x^2+25*x-7)
  'factor(x^2+0.5*x-0.14)',
  '0.02*(5.0*x-1.0)*(10.0*x+7.0)',

  // out of a variable
  'a=0.5',
  '',

  'simplify(a*x+a*y)',
  '0.5*x+0.5*y',

  'factor(x^2-a^2)',
  '0.25*(2.0*x-1.0)*(2.0*x+1.0)',
]);

run_test([
  // (0.5-k)^2 = 1
  'eigenvalues([[0.5,1],[1,0.5]])',
  '[-0.5,1.5]',

  'eigenvectors([[0.5,1],[1,0.5]])',
  '[[-1.0,1.0],[1.0,1.0]]',

  // trace 0.3, determinant -0.1
  'eigenvalues([[0.2,0.3],[0.4,0.1]])',
  '[-0.2,0.5]',

  // R is upper triangular, without 1.8*10^(-15) below the diagonal
  'R=qr([[0.5,1],[2,3]])[2]',
  '',

  'R[2,1]',
  '0.0',

  // y = 4*x and y^2 = 4 from x^2 = 1/4, x*y = 1
  'groebner([x^2-0.25,x*y-1],[x,y])',
  '[4.0*x-y,-4.0+y^2]',

  'invlaplace(1/(s+0.5),s,t)',
  'exp(-0.5*t)',
]);

run_test([
  // d/dx: -2/x-4*x/(1-2*x^2) = -2/(x-2*x^3)
  'integral(1/(x^3-0.5*x),x)',
  '-2.0*log(abs(x))+log(abs(-2.0*x^2+1.0))',

  'integral((x^2-0.25)/(x-0.5),x)',
  '0.5*x^2+0.5*x',

  'defint(abs(x-0.5),x,0,1)',
  '0.25',

  // k = -1/4+-sqrt(1/16-1/4) = -0.25+-0.433013*i
  "dsolve(y''(x)+0.5*y'(x)+0.25*y(x)=0,y(x))",
  '1.0*C1*exp(-0.25*x)*cos(0.433013...*x)+1.0*C2*exp(-0.25*x)*sin(0.433013...*x)',

  // y' = 8*x/(x^2+2*C1)^2 = 0.5*x*y^2
  "dsolve(y'(x)=0.5*x*y(x)^2,y(x))",
  '4.0/(-x^2-2.0*C1)',

  // what stays unevaluated keeps its decimals
  'integral(0.5*f(x),x)',
  '0.5*integral(f(x),x)',

  'defint(exp(-x^2.5),x,0,1)',
  'defint(exp(-x^2.5),x,0,1)',
]);
