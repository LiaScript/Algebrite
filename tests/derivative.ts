import { run_test } from '../test-harness';

run_test([
  'x=quote(x)',
  '',

  'f=quote(f)',
  '',

  'g=quote(g)',
  '',

  'd(a,x)',
  '0',

  'd(x,x)',
  '1',

  'd(x^2,x)',
  '2*x',

  'd(log(x),x)',
  '1/x',

  'd(exp(x),x)',
  'exp(x)',

  'd(a^x,x)',
  'a^x*log(a)',

  'd(x^x,x)-(x^x+x^x*log(x))',
  '0',

  'd(log(x^2+5),x)-(2*x/(5+x^2))',
  '0',

  'd(d(f(x),x),y)',
  '0',

  'd(d(f(x),y),x)',
  '0',

  'd(d(f(y),x),y)',
  '0',

  'd(d(f(y),y),x)',
  '0',

  'd([x*y*z,y,x+z],[x,y,z])',
  '[[y*z,x*z,x*y],[0,1,0],[1,0,1]]',

  'd(x+z,[x,y,z])',
  '[1,0,1]',

  'd(cos(theta)^2,cos(theta))',
  '2*cos(theta)',

  'd(f())',
  'd(f(),x)',

  'd(x^2)',
  '2*x',

  'd(t^2)',
  '2*t',

  'd(t^2 x^2)',
  '2*t^2*x',

  // trig functions

  'd(sin(x),x)-cos(x)',
  '0',

  'd(cos(x),x)+sin(x)',
  '0',

  'd(tan(x),x)-cos(x)^(-2)',
  '0',

  'd(arcsin(x),x)-1/sqrt(1-x^2)',
  '0',

  'd(arccos(x),x)+1/sqrt(1-x^2)',
  '0',

  'd(arctan(x),x)-1/(1+x^2)',
  '0',

  'd(arctan(y/x),x)',
  '-y/(x^2+y^2)',

  'd(arctan(y/x),y)',
  'x/(x^2+y^2)',

  // hyp functions

  'd(sinh(x),x)-cosh(x)',
  '0',

  'd(cosh(x),x)-sinh(x)',
  '0',

  'd(tanh(x),x)-cosh(x)^(-2)',
  '0',

  'd(arcsinh(x),x)-1/sqrt(x^2+1)',
  '0',

  'd(arccosh(x),x)-1/sqrt(x^2-1)',
  '0',

  'd(arctanh(x),x)-1/(1-x^2)',
  '0',

  'd(sin(cos(x)),x)+cos(cos(x))*sin(x)',
  '0',

  'd(sin(x)^2,x)-2*sin(x)*cos(x)',
  '0',

  'd(sin(cos(x)),cos(x))-cos(cos(x))',
  '0',

  'd(abs(x),x)',
  'sgn(x)',

  'd(sgn(x),x)',
  '2*dirac(x)',

  // generic functions

  'd(f(),x)',
  'd(f(),x)',

  'd(f(x),x)',
  'd(f(x),x)',

  'd(f(y),x)',
  '0',

  // the derivative of g with respect to its argument, at f(x)
  'd(g(f(x)),f(x))',
  "g'(f(x))",

  'd(g(f(x)),x)',
  'd(g(f(x)),x)',

  // other functions

  'd(erf(x))-2*exp(-x^2)/sqrt(pi)',
  '0',

  // arg lists

  'f=x^5*y^7',
  '',

  'd(f)',
  '5*x^4*y^7',

  'd(f,x)',
  '5*x^4*y^7',

  'd(f,x,0)',
  'x^5*y^7',

  'd(f,x,1)',
  '5*x^4*y^7',

  'd(f,x,2)',
  '20*x^3*y^7',

  'd(f,2)',
  '20*x^3*y^7',

  'd(f,2,y)',
  '140*x^3*y^6',

  'd(f,x,x,y,y)',
  '840*x^3*y^5',

  'f=quote(f)',
  '',

  // constants and other variables
  'd(5,x)',
  '0',

  'd(pi,x)',
  '0',

  'd(y,x)',
  '0',

  'd(x*y,y)',
  'x',

  'd(a*x^2+b*x+c,x)',
  '2*a*x+b',

  // power rule
  'd(x^n,x)',
  'n*x^(-1+n)',

  'd(sqrt(x),x)',
  '1/(2*x^(1/2))',

  'd(x^(1/3),x)',
  '1/(3*x^(2/3))',

  'd(1/x,x)',
  '-1/(x^2)',

  'd(2^x,x)',
  '2^x*log(2)',

  'd(1.5*x^2,x)',
  '3.0*x',

  // product and quotient rule
  'd(x*exp(x),x)',
  'exp(x)+x*exp(x)',

  'd(sin(x)*cos(x),x)',
  'cos(x)^2-sin(x)^2',

  // = 1/(x+1)^2
  'd(x/(1+x),x)',
  '1/(x+1)-x/((x+1)^2)',

  'd(f(x)*g(x),x)',
  'd(f(x),x)*g(x)+d(g(x),x)*f(x)',

  // chain rule
  'd(sin(3*x+1),x)',
  '3*cos(3*x+1)',

  'd(exp(-x^2),x)',
  '-2*x*exp(-x^2)',

  'd(sqrt(x^2+y^2),x)',
  'x/((x^2+y^2)^(1/2))',

  'd(log(x^2+y^2),y)',
  '2*y/(x^2+y^2)',

  'd(exp(x*y),y)',
  'x*exp(x*y)',

  'd(x^2*y+sin(x*y),x)',
  '2*x*y+y*cos(x*y)',

  'd(x^sin(x),x)',
  'x^(-1+sin(x))*sin(x)+x^(sin(x))*cos(x)*log(x)',

  // = 1/x
  // sgn(x)/abs(x), which is 1/x for x != 0
  'd(log(abs(x)),x)',
  '1/x',

  // reciprocal trig functions
  'd(sec(x),x)',
  'sin(x)/(cos(x)^2)',

  'd(csc(x),x)',
  '-cos(x)/(sin(x)^2)',

  // = -1/sin(x)^2
  'd(cot(x),x)',
  '-1-cos(x)^2/(sin(x)^2)',

  // higher derivatives
  'd(x^3,x,3)',
  '6',

  'd(x^3,x,4)',
  '0',

  'd(x^2,x,0)',
  'x^2',

  'd(exp(2*x),x,5)',
  '32*exp(2*x)',

  'd(sin(x),x,4)',
  'sin(x)',

  'd(tan(x),x,2)',
  '2*sin(x)/(cos(x)^3)',

  'd(arctan(x),x,2)',
  '-2*x/((x^2+1)^2)',

  'd(1/(x^2+1),x,2)',
  '-2/((x^2+1)^2)+8*x^2/((x^2+1)^3)',

  'd(exp(x)*sin(x),x,2)',
  '2*exp(x)*cos(x)',

  'd(abs(x),x,2)',
  '2*dirac(x)',

  'd(f(x),x,2)',
  'd(d(f(x),x),x)',

  // a symbolic 3rd argument is another variable
  'd(x^3,x,x)',
  '6*x',

  'd(x^2,y,x)',
  '0',

  // mixed partials commute
  'd(x^2*y^3,x,y)',
  '6*x*y^2',

  'd(x^2*y^3,y,x)',
  '6*x*y^2',

  'd(x^2*y,x,2,y)',
  '2',

  // a negative order integrates
  'd(x,x,-1)',
  '1/2*x^2',

  'd(x,x,1/2)',
  'Stop: nth derivative: check n',

  // with respect to a subexpression
  'd(sin(x),sin(x))',
  '1',

  'd(x^2,x^2)',
  '1',

  // tensors: componentwise, and gradients
  'd([x^2,sin(x)],x)',
  '[2*x,cos(x)]',

  'd([[x,y],[x*y,1]],x)',
  '[[1,0],[y,0]]',

  'd(x^2+y^2,[x,y])',
  '[2*x,2*y]',

  // special functions
  'd(besselj(n,x),x)',
  'besselj(-1+n,x)-n*besselj(n,x)/x',

  'd(Gamma(x),x)',
  'Gamma(x)*digamma(x)',

  // wrong number of arguments
  'd()',
  'Stop: d: expected at least 1 argument, got 0',
]);

// with respect to the order there is no closed form: the call stays, it is
// not 0
run_test([
  'd(besselj(y,x),y)',
  'd(besselj(y,x),y)',

  'd(bessely(y,x*y),y)',
  'd(bessely(y,x*y),y)',

  'd(hermite(y,x),y)',
  'd(hermite(y,x),y)',

  'd(lambertw(x,y),y)',
  'd(lambertw(x,y),y)',

  'd(besselj(n,x*y),y)',
  '-n*besselj(n,x*y)/y+x*besselj(-1+n,x*y)',
]);

// x! = Gamma(x+1); max and min as cases, one side's slope where two
// arguments are equal
run_test([
  'd(x!,x)',
  'digamma(x+1)*x!',

  'd((2*x)!,x)',
  '2*digamma(2*x+1)*(2*x)!',

  // at 0: -0.5772156649, minus Euler's constant
  'float(at(d(x!,x),x,0))',
  '-0.577216...',

  'd(x!,y)',
  '0',

  'integral(x!*digamma(x+1),x)',
  'x!',

  'd(max(x,3),x)',
  'piecewise(1,x>=3,0)',

  'd(min(x^2,x),x)',
  'piecewise(2*x,x^2<=x,1)',

  'd(max(x,y,z),y)',
  'piecewise(0,and(x>=y,x>=z),1,y>=z,0)',

  // the same slope in both cases
  'd(max(x+1,x+y),x)',
  '1',

  'd(max(x,y),z)',
  '0',

  // the integral of the derivative: max(3,1)-max(0,1)
  'defint(d(max(x,1),x),x,0,3)',
  '2',

  'x=3',
  '',

  'd(max(x,1)^2,x)',
  '6',

  'clear(x)',
  '',

  // 0 beside the jumps
  // mod(f,g) = f-g*floor(f/g), beside the jumps
  'd(mod(x,3),x)',
  '1',
  'd(mod(x^2,3),x,2)',
  '2',
  'd(mod(x,y),y)',
  '-floor(x/y)',
  'd(floor(x),x)',
  '0',
  'd(round(2*x)*x^2,x)',
  '2*x*round(2*x)',
  'd((-1)^floor(x/pi)*sin(x),x)',
  '(-1)^(floor(x/pi))*cos(x)',
  'd(integral(x*ceiling(x),x),x)-x*ceiling(x)',
  'x-x*ceiling(x)+x*floor(x)',
  'hessian(floor(x)*y^2,[x,y])',
  '[[0,0],[0,2*floor(x)]]',
  'div([x*floor(x),y,z])',
  '2+floor(x)',
]);
