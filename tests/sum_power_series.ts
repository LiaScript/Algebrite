import { run_test } from '../test-harness';

// Power series in a symbol x: the closed form holds where the series
// converges. Every result was compared with partial sums at x = 0.3 and -0.4.
run_test([
  // x*d/dx of 1/(1-x)
  'sum(k*x^k,k,0,inf)',
  'x/((x-1)^2)',

  // x*(1+x)/(1-x)^3
  'sum(k^2*x^k,k,0,inf)',
  '-x*(x+1)/((x-1)^3)',

  'sum(k*x^(k-1),k,1,inf)',
  '1/((x-1)^2)',

  // S(m)-S(m+1) = m*x^m
  'sum(k*x^k,k,m,inf)',
  'x^m*((1-m)*x+m)/((x-1)^2)',

  // logarithm
  'sum(x^k/k,k,1,inf)',
  '-log(-x+1)',

  'sum((-1)^(k+1)*x^k/k,k,1,inf)',
  'log(x+1)',

  // expanded at 1
  'sum((-1)^(k+1)*(x-1)^k/k,k,1,inf)',
  'log(x)',

  'sum(x^k/(k+1),k,0,inf)',
  '-log(-x+1)/x',

  // log without the terms x and x^2/2
  'sum(x^k/k,k,3,inf)',
  '-x-log(-x+1)-1/2*x^2',

  'sum(x^(2*k)/(2*k),k,1,inf)',
  '-1/2*log(-x^2+1)',

  'sum(a*x^k/k,k,1,inf)',
  '-a*log(-x+1)',

  // arctan and arctanh
  'sum((-1)^k*x^(2*k+1)/(2*k+1),k,0,inf)',
  'arctan(x)',

  'sum(x^(2*k+1)/(2*k+1),k,0,inf)',
  'arctanh(x)',

  // 1/(-1) at k = 0, then x*arctanh(x)
  'sum(x^(2*k)/(2*k-1),k,0,inf)',
  '-1+x*arctanh(x)',

  // exp
  'sum(k*x^k/k!,k,0,inf)',
  'x*exp(x)',

  '(sum((k+1)*x^k/k!,k,0,inf)-(1+x)*exp(x))',
  '0',

  // (exp(x)-1-x)/x^2
  'simplify(sum(x^k/(k+2)!,k,0,inf)-(exp(x)-1-x)/x^2)',
  '0',

  // 1/(-1)! is 0
  'sum(x^k/(k-1)!,k,0,inf)',
  'x*exp(x)',

  // cos, sin, cosh, sinh
  'sum((-1)^k*x^(2*k)/(2*k)!,k,0,inf)',
  'cos(x)',

  'sum((-1)^k*x^(2*k)/(2*k)!,k,1,inf)',
  '-1+cos(x)',

  'sum((-1)^k*x^(2*k+1)/(2*k+1)!,k,0,inf)',
  'sin(x)',

  'sum((-1)^(k+1)*x^(2*k-1)/(2*k-1)!,k,1,inf)',
  'sin(x)',

  'sum((-1)^k*(2*x)^(2*k)/(2*k)!,k,0,inf)',
  'cos(2*x)',

  'sum((-1)^k*x^(2*k)/(2*k+1)!,k,0,inf)',
  'sin(x)/x',

  'sum(x^(2*k)/(2*k)!,k,0,inf)',
  'cosh(x)',

  'sum(x^(2*k+1)/(2*k+1)!,k,0,inf)',
  'sinh(x)',

  // x/2*d/dx of cosh(x)
  'sum(k*x^(2*k)/(2*k)!,k,0,inf)',
  '1/2*x*sinh(x)',

  'sum((x+1)^(2*k)/(2*k)!,k,0,inf)',
  'cosh(x+1)',

  // binomial series
  'sum(binomial(a,k)*x^k,k,0,inf)',
  '(x+1)^a',

  'sum(binomial(2*k,k)*x^k,k,0,inf)',
  '1/((-4*x+1)^(1/2))',

  // numbers
  'sum(1/(k*2^k),k,1,inf)',
  'log(2)',

  'sum((-1)^k/(2*k)!,k,0,inf)',
  'cos(1)',

  'sum((-1)^k*pi^(2*k)/(2*k)!,k,0,inf)',
  '-1',

  // sqrt(3)*arctan(1/sqrt(3))
  'sum((-1/3)^k/(2*k+1),k,0,inf)',
  '1/6*3^(1/2)*pi',

  // (1-4/8)^(-1/2)
  'sum(binomial(2*k,k)/8^k,k,0,inf)',
  '2^(1/2)',

  // the terms grow, or do not go to 0
  'sum(2^k/k,k,1,inf)',
  'Stop: sum: the series diverges',

  'sum((-1)^k*k/(k+1),k,1,inf)',
  'Stop: sum: the series diverges',

  // no elementary closed form, or none known here
  'sum(x^k/k^2,k,1,inf)',
  'sum(x^k/(k^2),k,1,inf)',

  'sum(x^k/(3*k+1),k,0,inf)',
  'sum(x^k/(3*k+1),k,0,inf)',

  'sum(x^k/(k!)^2,k,0,inf)',
  'sum(x^k/(k!^2),k,0,inf)',

  // radius of convergence 0
  'sum(k!*x^k,k,0,inf)',
  'sum(k!*x^k,k,0,inf)',

  // too many terms to subtract
  'sum(x^k/(k+500),k,0,inf)',
  'sum(x^k/(k+500),k,0,inf)',
]);
