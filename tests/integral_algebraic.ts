import { run_test } from '../test-harness';

// Roots other than of one linear term, powers of 1/cosh, denominators X^n+c.
// Every antiderivative was checked by a difference quotient at points of both
// signs, every definite integral by a quadrature outside Algebrite.
run_test([
  'integral(sqrt(1+cos(x)),x)',
  '2*sin(x)/((1+cos(x))^(1/2))',

  'integral(sqrt(1-cos(x)),x)',
  '-2*sin(x)/((1-cos(x))^(1/2))',

  'integral(sqrt(1-sin(2*x)),x)',
  'cos(2*x)/((1-sin(2*x))^(1/2))',

  'integral(1/sqrt(1+cos(x)),x)',
  '2*arctanh(sin(1/2*x))*cos(1/2*x)/((1+cos(x))^(1/2))',

  'integral(cos(x)*sqrt(1+cos(x)),x)',
  '2*cos(x)*sin(x)/(3*(1+cos(x))^(1/2))+4*sin(x)/(3*(1+cos(x))^(1/2))',

  'integral(sqrt(a+a*cos(3*x)),x)',
  '2*a*sin(3*x)/(3*(a+a*cos(3*x))^(1/2))',
]);

// roots of (a*x+b)/(c*x+d) and of two linear terms
run_test([
  'integral(sqrt((1-x)/(1+x)),x)',
  '-2*arctan((1/(x+1)-x/(x+1))^(1/2))+(1/(x+1)-x/(x+1))^(1/2)+x*(1/(x+1)-x/(x+1))^(1/2)',

  'integral(x*sqrt((1-x)/(1+x)),x)',
  'arctan((1/(x+1)-x/(x+1))^(1/2))-(1/(x+1)-x/(x+1))^(1/2)-1/2*x*(1/(x+1)-x/(x+1))^(1/2)+1/2*x^2*(1/(x+1)-x/(x+1))^(1/2)',

  'integral(sqrt(x/(1-x)),x)',
  'arctan((x/(-x+1))^(1/2))-(x/(-x+1))^(1/2)+x*(x/(-x+1))^(1/2)',

  'integral((x+1)*sqrt(x/(x+1)),x)',
  '1/8*log(abs(1-(x/(x+1))^(1/2)))-1/8*log(abs(1+(x/(x+1))^(1/2)))+1/4*(x/(x+1))^(1/2)+3/4*x*(x/(x+1))^(1/2)+1/2*x^2*(x/(x+1))^(1/2)',

  'integral(1/(sqrt(x+1)+sqrt(x)),x)',
  '-2/3*x^(3/2)+2/3*(x+1)^(3/2)',

  'integral(sqrt(x)*sqrt(x+1),x)',
  '-1/4*log(abs(x^(1/2)+(x+1)^(1/2)))-1/4*x^(1/2)*(x+1)^(1/2)+1/2*x^(1/2)*(x+1)^(3/2)',

  'integral(1/(x+sqrt(x^2+1)),x)',
  '1/2*log(abs(x+(x^2+1)^(1/2)))-1/2*x^2+1/2*x*(x^2+1)^(1/2)',
]);

// rational functions with the root of one quadratic
run_test([
  'integral(1/((x+1)*sqrt(x^2+1)),x)',
  'log(abs(x+1))/(2^(1/2))-log(abs(2-2*x+2*2^(1/2)*(x^2+1)^(1/2)))/(2^(1/2))',

  'integral(1/(x*sqrt(2*x-x^2)),x)',
  '-(-x^2+2*x)^(1/2)/x',

  'integral(1/(1+sqrt(1-x^2)),x)',
  'arcsin(x)-1/x+(-x^2+1)^(1/2)/x',

  'integral((x^2+1)^(5/2),x)',
  '5/16*log(abs(x+(x^2+1)^(1/2)))+5/16*x*(x^2+1)^(1/2)+5/24*x*(x^2+1)^(3/2)+1/6*x*(x^2+1)^(5/2)',

  'integral(1/(1-x^2)^(5/2),x)',
  'x/(3*(-x^2+1)^(3/2))+2*x/(3*(-x^2+1)^(1/2))',

  // the root of a square is an absolute value
  'integral(1/sqrt(x^2+2*x+1),x)',
  'Stop: integral: sorry, could not find a solution',

  // was 0: apart() read the factor (t^2+1)^3 of the numerator as a constant
  'float(abs(eval(d(integral((3*x-x^2)^(-3/2)/(x^2-3),x),x)-((3*x-x^2)^(-3/2)/(x^2-3)),x,7/5)))<10^(-9)',
  '1',
]);

// powers of a quadratic in the denominator, X^n+c and its factors
run_test([
  'integral(1/(x^2+1)^3,x)',
  '3/8*arctan(x)+x/(4*(x^2+1)^2)+3*x/(8*(x^2+1))',

  'integral(1/(x^2-2)^3,x)',
  '-x/(8*(x^2-2)^2)+3*x/(32*(x^2-2))+3*log(abs(x-2^(1/2)))/(64*2^(1/2))-3*log(abs(x+2^(1/2)))/(64*2^(1/2))',

  'integral(1/(x^5+1),x)',
  '1/5*log(abs(x+1))+2/5*arctan(x/sin(1/5*pi)-cos(1/5*pi)/sin(1/5*pi))*sin(1/5*pi)+2/5*arctan(x/sin(2/5*pi)+cos(2/5*pi)/sin(2/5*pi))*sin(2/5*pi)-1/5*cos(1/5*pi)*log(x^2-2*cos(1/5*pi)*x+1)+1/5*cos(2/5*pi)*log(x^2+2*cos(2/5*pi)*x+1)',

  'float(abs(eval(d(integral(1/(x^4+x^3+x^2+x+1),x),x)-(1/(x^4+x^3+x^2+x+1)),x,7/5)))<10^(-9)',
  '1',

  'float(abs(eval(d(integral(1/(x^8+1),x),x)-(1/(x^8+1)),x,7/5)))<10^(-9)',
  '1',

  'integral(1/cosh(x)^3,x)',
  'arctan(exp(x))+sinh(x)/(2*cosh(x)^2)',

  'integral(1/sinh(x)^4,x)',
  '2/(3*tanh(x))-cosh(x)/(3*sinh(x)^3)',

  'integral(tanh(x)^4,x)',
  'x-1/3*tanh(x)^3-tanh(x)',

  'integral(arctan(x)/(x^2+1),x)',
  '1/2*arctan(x)^2',

  'integral(x*arctan(x)^2,x)',
  '1/2*log(x^2+1)+1/2*arctan(x)^2-x*arctan(x)+1/2*x^2*arctan(x)^2',
]);

// definite: split where the integrand has a kink or a jump
run_test([
  'defint(sqrt(1+cos(x)),x,0,2*pi)',
  '4*2^(1/2)',

  'defint(x*sqrt(1-sin(2*x)),x,0,pi)',
  'pi+1/2*2^(1/2)*pi',

  'defint(1/sqrt(1+cos(x)),x,0,2*pi)',
  '2^(1/2)*inf',

  'defint(sqrt((1-x)/(1+x)),x,-1,1)',
  'pi',

  'defint(x*sqrt((1+x)/(1-x)),x,0,1)',
  '1+1/4*pi',

  'defint(floor(x),x,0,5/2)',
  '2',

  'defint(floor(x),x,5/2,0)',
  '-2',

  'defint(floor(x^2),x,0,2)',
  '5-2^(1/2)-3^(1/2)',

  'defint(round(x),x,0,2)',
  '2',

  'defint(x-floor(x),x,-2,3)',
  '5/2',

  'defint(floor(x)*abs(x-3/2),x,0,3)',
  '9/4',

  // unknown places of the jumps: the continuous antiderivative
  'defint(floor(a*x),x,0,1)',
  'floor(a)-floor(a)/(2*a)-floor(a)^2/(2*a)',
]);

// closed forms from 0 or -inf to inf
run_test([
  'defint(1/(x^8+1),x,0,inf)',
  'pi/(8*sin(1/8*pi))',

  'defint(1/(x^8+1),x,-inf,inf)',
  'pi/(4*sin(1/8*pi))',

  'float(defint(x/(x^5+1),x,1,inf))',
  '0.253752...',

  'defint(1/(x^4+1)^2,x,0,inf)',
  '1/4*Gamma(1/4)*Gamma(7/4)',

  'defint(1/sqrt(x^4+1),x,0,inf)',
  'Gamma(1/4)^2/(4*pi^(1/2))',

  'defint(log(x)/(1+x^2),x,0,inf)',
  '0',

  'defint(log(x)^2/(1+x^2),x,0,inf)',
  '1/8*pi^3',

  'defint(cos(x)/(1+x^2),x,0,inf)',
  '1/2*pi*exp(-1)',

  'defint(x*sin(x)/(1+x^2),x,-inf,inf)',
  'pi*exp(-1)',

  'defint(sin(x)/(x*(x^2+1)),x,0,inf)',
  '1/2*pi-1/2*pi*exp(-1)',

  'defint(sin(x)/(x^2+2*x+2),x,-inf,inf)',
  '-pi*exp(-1)*sin(1)',

  // values in check_integrals.ts
  'defint(x*sin(x)/(1+x^4),x,0,inf)',
  '1/2*pi*exp(-1/2*2^(1/2))*sin(1/2*2^(1/2))',

  'defint(cos(x)^2/(1+x^2),x,0,inf)',
  '1/4*pi+1/4*pi*exp(-2)',

  'defint(cos(x)/cosh(x),x,0,inf)',
  'pi/(2*cosh(1/2*pi))',

  // any real a
  'defint(sin(a*x)/x,x,0,inf)',
  '1/2*pi*sgn(a)',

  'defint(cos(a*x)/(1+x^2),x,0,inf)',
  '1/2*pi*exp(-abs(a))',

  // like x/(2*x^2) without the cosine: no value
  'defint(x*cos(x)^2/(1+x^2),x,-inf,inf)',
  'defint(x*cos(x)^2/(x^2+1),x,-inf,inf)',

  // not even
  'defint(cos(x)/(1+x),x,0,inf)',
  'defint(cos(x)/(x+1),x,0,inf)',

  // divergent
  'defint(x^7/(1+x^8),x,0,inf)',
  'inf',

  // a of unknown sign
  'defint(exp(-a*x),x,0,inf)',
  'defint(exp(-a*x),x,0,inf)',

  'float(erf(i))',
  '1.650426...*i',

  'float(erf(-2*i))',
  '-18.564802...*i',

  'float(defint(exp(x^2),x,0,1))',
  '1.462652...',
]);
