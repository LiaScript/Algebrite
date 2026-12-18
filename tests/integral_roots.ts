import { run_test } from '../test-harness';

// Biquadratic denominators, roots of a linear term, exp and hyperbolic
// functions, inverse hyperbolic functions, sin(x)/x^n. Every antiderivative
// was compared with the integrand by a central difference at four points.
run_test([
  'integral(x^2/(x^4+1),x)',
  'arctan(2^(1/2)*x-1)/(2*2^(1/2))+arctan(2^(1/2)*x+1)/(2*2^(1/2))-log(abs(x^2+2^(1/2)*x+1)/abs(x^2-2^(1/2)*x+1))/(4*2^(1/2))',

  'integral((x^2+1)/(x^4+1),x)',
  'arctan(2^(1/2)*x-1)/(2^(1/2))+arctan(2^(1/2)*x+1)/(2^(1/2))',

  // real roots
  'integral(x^2/(x^4-2),x)',
  'arctan(x/(2^(1/4)))/(2*2^(1/4))+log(abs(x-2^(1/4))/abs(x+2^(1/4)))/(4*2^(1/4))',

  // with an odd part
  'integral(x^3/(x^4-x^2+3),x)',
  '1/4*log(abs(x^4-x^2+3))+arctan(2*x^2/(11^(1/2))-1/(11^(1/2)))/(2*11^(1/2))',

  // factors over the rationals: partial fractions as before
  'integral(x^2/(x^4+4),x)',
  '1/4*arctan(x-1)+1/4*arctan(x+1)+1/8*log(x^2-2*x+2)-1/8*log(x^2+2*x+2)',

  // known values
  'defint(x^2/(x^4+1),x,0,inf)',
  '1/4*2^(1/2)*pi',

  'defint(sqrt(x)/(1+x^2),x,0,inf)',
  'pi/(2^(1/2))',
]);

run_test([
  'integral(sqrt(x)/(1+x),x)',
  '-2*arctan(x^(1/2))+2*x^(1/2)',

  'integral(1/(sqrt(x)*(1+x)),x)',
  '2*arctan(x^(1/2))',

  'defint(1/(sqrt(x)*(1+x)),x,0,inf)',
  'pi',

  // two roots: u = x^(1/6)
  'integral(1/(sqrt(x)+x^(1/3)),x)',
  '-6*log(abs(1+x^(1/6)))+6*x^(1/6)-3*x^(1/3)+2*x^(1/2)',

  'integral(sqrt(2*x+3)/(x-1),x)',
  '2*(2*x+3)^(1/2)+5^(1/2)*log(abs(5-5^(1/2)*(2*x+3)^(1/2))/abs(5+5^(1/2)*(2*x+3)^(1/2)))',

  'integral(sqrt(x)*log(1+x),x)',
  '-4/3*arctan(x^(1/2))+4/3*x^(1/2)-4/9*x^(3/2)+2/3*x^(3/2)*log(x+1)',

  'integral(arcsinh(x),x)',
  '-(x^2+1)^(1/2)+x*arcsinh(x)',

  'integral(arccosh(x),x)',
  '-(x^2-1)^(1/2)+x*arccosh(x)',

  'integral(arctanh(x),x)',
  '1/2*log(abs(-x^2+1))+x*arctanh(x)',

  'integral(log(x+sqrt(x^2+1)),x)',
  '-(x^2+1)^(1/2)+x*log(x+(x^2+1)^(1/2))',
]);

run_test([
  'integral(1/cosh(x),x)',
  '2*arctan(exp(x))',

  'integral(1/cosh(x)^2,x)',
  'tanh(x)',

  'integral(1/sinh(x),x)',
  'log(abs(1-exp(x)))-log(1+exp(x))',

  'integral(exp(x)/(exp(2*x)+1),x)',
  'arctan(exp(x))',

  'integral(1/(2+tanh(x)),x)',
  'x-1/3*log(1+3*exp(2*x))',

  'integral(cos(x)/x^2,x)',
  '-Si(x)-cos(x)/x',

  'integral(exp(x)/x^2,x)',
  'Ei(x)-exp(x)/x',

  'integral(sin(2*x)/x^3,x)',
  '-2*Si(2*x)-sin(2*x)/(2*x^2)-cos(2*x)/x',

  'integral(sin(x)^2/x^2,x)',
  'Si(2*x)-sin(x)^2/x',

  'defint(sin(x)^2/x^2,x,0,inf)',
  '1/2*pi',

  'integral(sqrt(x)*sin(x),x)',
  'pi^(1/2)*fresnelc(2^(1/2)*x^(1/2)/(pi^(1/2)))/(2^(1/2))-x^(1/2)*cos(x)',
]);
