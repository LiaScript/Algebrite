import { run_test } from '../test-harness';

// Closed forms of sums (sources/sum_symmetric.ts, sources/sum_trig.ts), each
// checked against partial sums, and the numeric value of infinite ones.

// denominators without rational zeros
run_test([
  'sum(1/(k^2+1),k,0,inf)',
  '1/2+pi/(2*tanh(pi))',

  'sum(1/(k^2+1),k,-3,inf)',
  '13/10+pi/(2*tanh(pi))',

  'sum(1/(k^2-2),k,1,inf)',
  '1/4-pi/(2*2^(1/2)*tan(2^(1/2)*pi))',

  'sum(1/(k^2+k+1),k,0,inf)',
  'pi*tanh(1/2*3^(1/2)*pi)/(3^(1/2))',

  'sum(1/(k^2+3*k+5),k,2,inf)',
  '-29/45+pi*tanh(1/2*11^(1/2)*pi)/(11^(1/2))',

  'sum(1/(k^4+4),k,1,inf)',
  '-1/8+pi*sinh(2*pi)/(2*(-4+4*cosh(2*pi)))',

  'sum(1/(k^4+k^2+1),k,0,inf)',
  '1/2+pi*sinh(3^(1/2)*pi)/(2*(3^(1/2)+3^(1/2)*cosh(3^(1/2)*pi)))',

  'sum(k^2/((k^2+1)*(k^2+4)),k,1,inf)',
  '-pi/(6*tanh(pi))+pi/(3*tanh(2*pi))',

  'sum(1/(k^2*(k^2+1)),k,1,inf)',
  '1/2-pi/(2*tanh(pi))+1/6*pi^2',

  'sum(1/(k^2+1)^2,k,1,inf)',
  '-1/2+pi/(4*tanh(pi))+pi^2/(4*cosh(pi)^2*tanh(pi)^2)',

  // 1/(k^2-k+1)-1/(k^2+k+1), over 2
  'sum(k/(k^4+k^2+1),k,1,inf)',
  '1/2',

  'sum(1/(25*k^2-1),k,1,inf)',
  '1/2-pi/(10*tan(1/5*pi))',
]);

// a symbol in the denominator
run_test([
  'sum(1/(k^2+a^2),k,1,inf)',
  '(-1+a*pi/tanh(a*pi))/(2*a^2)',

  'sum(1/(k^2-x^2),k,1,inf)',
  '(1-pi*x/tan(pi*x))/(2*x^2)',

  'sum((-1)^k/(k^2-x^2),k,1,inf)',
  '(1-pi*x/sin(pi*x))/(2*x^2)',

  'sum(1/((2*k+1)^2-x^2),k,0,inf)',
  'pi*tan(1/2*pi*x)/(4*x)',
]);

// powers of shifted terms
run_test([
  'sum(1/(2*k+1)^2,k,0,inf)',
  '1/8*pi^2',

  'sum(1/(2*k+1)^3,k,2,inf)',
  '-28/27+7/8*zeta(3)',

  'sum(1/(k+1)^3,k,0,inf)',
  'zeta(3)',

  'sum(1/k^(3/2),k,1,inf)',
  'zeta(3/2)',

  'sum(1/sqrt(k),k,1,inf)',
  'Stop: sum: the series diverges',
]);

// alternating series
run_test([
  'sum((-1)^k/(k^2+1),k,0,inf)',
  '1/2+pi/(2*sinh(pi))',

  'sum((-1)^k/(2*k+1)^3,k,0,inf)',
  '1/32*pi^3',

  'sum((-1)^k/(2*k+1)^5,k,2,inf)',
  '-242/243+5/1536*pi^5',

  'sum((-1)^k/(k+2)^3,k,0,inf)',
  '1-3/4*zeta(3)',

  'sum((-1)^k/(3*k+2),k,1,inf)',
  '-1/2-1/3*log(2)+1/9*3^(1/2)*pi',

  'sum((-1)^k*(2*k+1)/(k^2+k+1),k,0,inf)',
  'pi/cosh(1/2*3^(1/2)*pi)',

  'sum((-1)^k/sqrt(k),k,1,inf)',
  '-zeta(1/2)+2^(1/2)*zeta(1/2)',
]);

// finite sums of sin and cos
run_test([
  'sum(cos(k*x),k,1,n)',
  'cos((1/2+1/2*n)*x)*sin(1/2*n*x)/sin(1/2*x)',

  'sum(sin(k*x),k,1,n)',
  'sin((1/2+1/2*n)*x)*sin(1/2*n*x)/sin(1/2*x)',

  'sum(sin((2*k-1)*x),k,1,n)',
  'sin(n*x)^2/sin(x)',

  'sum(sin(k*x)^2,k,1,n)',
  '1/2*n-cos((1+n)*x)*sin(n*x)/(2*sin(x))',

  'sum(cos(k*x+y),k,a,n)',
  'cos(y+1/2*a*x+1/2*n*x)*sin((1/2-1/2*a+1/2*n)*x)/sin(1/2*x)',

  'sum(k*cos(k*x),k,1,n)',
  '1/2*n+n*cos(1/2*n*x)*cos(1/2*x)*sin(1/2*n*x)/sin(1/2*x)-n*sin(1/2*n*x)^2-sin(1/2*n*x)^2/(2*sin(1/2*x)^2)',

  'sum(r^k*sin(k*x),k,0,n)',
  '(r*sin(x)-r^(1+n)*sin((1+n)*x)+r^(2+n)*sin(n*x))/(1+r^2-2*r*cos(x))',

  // cot(pi/(2*n))
  'sum(sin(k*pi/n),k,1,n-1)',
  'cos(pi/(2*n))/sin(pi/(2*n))',
]);

// Fourier series: v = arccos(cos(x)) is x on [0,pi], for every real x
run_test([
  'sum(sin(k*x)/k,k,1,inf)',
  '1/2*pi*sgn(sin(x))-1/2*arccos(cos(x))*sgn(sin(x))',

  'sum(cos(k*x)/k,k,1,inf)',
  '-1/2*log(2-2*cos(x))',

  'sum(cos(k*x)/k^2,k,1,inf)',
  '-1/2*pi*arccos(cos(x))+1/6*pi^2+1/4*arccos(cos(x))^2',

  'sum(sin((2*k+1)*x)/(2*k+1),k,0,inf)',
  '1/4*pi*sgn(sin(x))',

  'sum(cos((2*k+1)*x)/(2*k+1)^2,k,0,inf)',
  '-1/4*pi*arccos(cos(x))+1/8*pi^2',

  'sum((-1)^(k+1)*sin(k*x)/k,k,1,inf)',
  '1/2*arccos(cos(x))*sgn(sin(x))',

  // (pi-5)/2
  'sum(sin(5*k)/k,k,1,inf)',
  '-5/2+1/2*pi',

  'sum(cos(5*k)/k^2,k,1,inf)',
  '25/4-5/2*pi+1/6*pi^2',

  'sum(sin(k)/k,k,3,inf)',
  '-1/2+1/2*pi-sin(1)-1/2*sin(2)',

  // the same as sum(sin(k)/k), 1/2 = 1^2/2
  'sum(sin(k)^2/k^2,k,1,inf)',
  '-1/2+1/2*pi',

  // no elementary value
  'sum(sin(k*x)/k^2,k,1,inf)',
  'sum(sin(k*x)/(k^2),k,1,inf)',
]);

// power series with sin and cos
run_test([
  'sum(r^k*cos(k*x),k,0,inf)',
  '(1-r*cos(x))/(1+r^2-2*r*cos(x))',

  'sum(r^k*cos(k*x)/k,k,1,inf)',
  '-1/2*log(1+r^2-2*r*cos(x))',

  'sum(r^k*sin(k*x)/k,k,1,inf)',
  'arctan(r*sin(x)/(1-r*cos(x)))',

  'sum(cos(k*x)/k!,k,0,inf)',
  'exp(cos(x))*cos(sin(x))',

  'sum(sin(k*pi/3)/2^k,k,1,inf)',
  '1/3^(1/2)',

  'sum(k*cos(k)/2^k,k,0,inf)',
  '(-4+5*cos(1))/(8*(5/4-cos(1))^2)',
]);

// float() of series without a closed form, unevaluated when they diverge
run_test([
  'float(sum(1/(k^3+1),k,1,inf))',
  '0.686503...',

  // Catalan's constant
  'float(sum((-1)^k/(2*k+1)^2,k,0,inf))',
  '0.915966...',

  'float(sum((-1)^k/sqrt(k),k,1,inf))',
  '-0.604899...',

  'float(sum(1/(k^3+sin(k)+2),k,1,inf))',
  '0.425875...',

  'float(sum(log(k)/k^2,k,1,inf))',
  '0.937548...',

  'float(sum(1/(2^k-1),k,1,inf))',
  '1.606695...',

  'float(sum(3^k/(k!+1),k,0,inf))',
  '15.789450...',

  'float(sum(1/(k*log(k)),k,2,inf))',
  'sum(1/(k*log(k)),k,2,inf)',

  'float(sum(log(1+1/k),k,1,inf))',
  'sum(log(1+1/k),k,1,inf)',
]);

// numerator and denominator beyond the largest double: was NaN
run_test([
  'float(harmonic(1000))',
  '7.485471...',

  'float(sum(1/k,k,1,1000))',
  '7.485471...',
]);
