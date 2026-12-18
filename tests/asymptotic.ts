import { run_test } from '../test-harness';

// Limits at infinity by asymptotic expansion (sources/asymptotic.ts).

// factorials against powers and exponentials
run_test([
  'limit(x!/x^x,x,inf)',
  '0',

  'limit(x^x/x!,x,inf)',
  'inf',

  'limit(2^x/x!,x,inf)',
  '0',

  'limit(x!/2^x,x,inf)',
  'inf',

  // was -inf
  'limit(x^5/x!,x,inf)',
  '0',

  'limit(a^x/x!,x,inf)',
  '0',

  'limit((-2)^x/x!,x,inf)',
  '0',

  'limit(2^x-x!,x,inf)',
  '-inf',

  'limit((x!+2^x)/(x!-3^x),x,inf)',
  '1',

  'limit((n!)^2/(2*n)!,n,inf)',
  '0',
]);

// Stirling's formula x! = (x/e)^x*sqrt(2*pi*x)*(1+1/(12*x)+...)
run_test([
  'limit(x!*exp(x)/x^x/sqrt(x),x,inf)',
  '2^(1/2)*pi^(1/2)',

  'limit((x!)^(1/x),x,inf)',
  'inf',

  // 1/e
  'limit((x!)^(1/x)/x,x,inf)',
  'exp(-1)',

  'limit(log(x!)/(x*log(x)),x,inf)',
  '1',

  'limit(log(x!)-x*log(x)+x,x,inf)',
  'inf',

  'limit((2*x)!/(x!)^2/4^x*sqrt(x),x,inf)',
  '1/pi^(1/2)',

  'limit((3*x)!/(x!)^3/27^x*x,x,inf)',
  '3^(1/2)/(2*pi)',
]);

// quotients of factorials and Gamma values: X^r times a series in 1/X
run_test([
  'limit((x+1)!/x!,x,inf)',
  'inf',

  'limit(x!/(x+1)!,x,inf)',
  '0',

  'limit((x+1)!/(x*x!),x,inf)',
  '1',

  // x - x*(x+1)/(x+2) = x/(x+2)
  'limit(x-x*(x+1)!/(x!*(x+2)),x,inf)',
  '1',

  'limit(gamma(x+1/2)/(gamma(x)*sqrt(x)),x,inf)',
  '1',

  // gamma(x+1/2)/gamma(x) = sqrt(x)*(1-1/(8*x)+...)
  'limit(x*(gamma(x+1/2)/(gamma(x)*sqrt(x))-1),x,inf)',
  '-1/8',

  'limit(binomial(n,k)/n^k,n,inf)',
  '1/(k!)',
]);

// digamma(x) = log(x)-1/(2*x)-1/(12*x^2)+..., Euler's constant is -digamma(1)
run_test([
  'limit(digamma(x)-log(x),x,inf)',
  '0',

  'limit(x^2*(digamma(x)-log(x)+1/(2*x)),x,inf)',
  '-1/12',

  'limit(harmonic(n)-log(n),n,inf)',
  '-digamma(1)',

  'limit(harmonic(2*n)-harmonic(n),n,inf)',
  'log(2)',
]);

// exponentials: the absolute value decides, or the sign of a symbol
run_test([
  'limit((-1/2)^x,x,inf)',
  '0',

  'limit((-1)^x/x,x,inf)',
  '0',

  'limit((-2)^x,x,inf)',
  'Stop: limit: the limit does not exist: (-2)^x keeps changing its sign',

  // ran into the time limit
  'limit(27^x*exp(2*x)*2^x/x^x,x,inf)',
  '0',

  // the term that decides names the sign
  'limit(exp(-x)+2^x/a,x,inf)',
  'Stop: limit: the result depends on the sign of 1/a, use assume',

  'limit(2^x-exp(x),x,inf)',
  '-inf',

  'limit(x^n/exp(x),x,inf)',
  '0',

  'limit(a^x,x,inf)',
  'Stop: limit: the result depends on the sign of log(abs(a)), use assume',

  'limit(a*2^x,x,inf)',
  'Stop: limit: the result depends on the sign of a, use assume',

  'limit(x^n*exp(-b*x),x,inf)',
  'Stop: limit: the result depends on the sign of -b, use assume',
]);
