import { run_test } from '../test-harness';

run_test([
  'besselj(n,x)',
  'besselj(n,x)',

  'besselj(0,0)',
  '1',

  'besselj(1,0)',
  '0',

  'besselj(-1,0)',
  '0',

  'besselj(1/2,x)-sqrt(2/pi/x)*sin(x)',
  '0',

  'besselj(-1/2,x)-sqrt(2/pi/x)*cos(x)',
  '0',

  'besselj(3/2,x)-sqrt(2/pi/x)*(sin(x)/x-cos(x))',
  '0',

  'besselj(-3/2,x)-sqrt(2/pi/x)*(-cos(x)/x-sin(x))',
  '0',

  'besselj(5/2,x)-sqrt(2/pi/x)*((3/x^2-1)*sin(x)-3/x*cos(x))',
  '0',

  'besselj(-5/2,x)-sqrt(2/pi/x)*((3/x^2-1)*cos(x)+3/x*sin(x))',
  '0',

  // From the note above

  'besselj(3/2,x)-(1/x)*besselj(1/2,x)+besselj(-1/2,x)',
  '0',

  'besselj(-3/2,x)+(1/x)*besselj(-1/2,x)+besselj(1/2,x)',
  '0',

  // this should simplify

  'y=besselj(5/2,x)',
  '',

  'x^2*d(y,x,x)+x*d(y,x)+(x^2-(5/2)^2)*y',
  '0',

  'y=quote(y)',
  '',

  // J_n(0) = 0 for n > 0 and for integers n != 0
  'besselj(5,0)',
  '0',

  'besselj(1/2,0)',
  '0',

  'besselj(3/2,0)',
  '0',

  // J_(-1/2)(0) is infinite
  'besselj(-1/2,0)',
  'Stop: divide by zero',

  // J_(-n) = (-1)^n J_n, J_n(-x) = (-1)^n J_n(x)
  'besselj(-1,x)',
  '-besselj(1,x)',

  'besselj(-2,x)',
  'besselj(2,x)',

  'besselj(2,-x)',
  'besselj(2,x)',

  'besselj(3,-x)',
  '-besselj(3,x)',

  // J_0' = -J_1
  'd(besselj(0,x),x)+besselj(1,x)',
  '0',

  // Bessel equation for n = 1/2
  'y=besselj(1/2,x)',
  '',

  'x^2*d(y,x,2)+x*d(y,x)+(x^2-1/4)*y',
  '0',

  'y=quote(y)',
  '',

  // numeric values (tables of Abramowitz and Stegun)
  'besselj(0,1.0)',
  '0.765198...',

  'besselj(1,1.0)',
  '0.440051...',

  'besselj(2,2.5)',
  '0.446059...',

  'besselj(0,10.0)',
  '-0.245936...',

  'besselj(1,-1.0)',
  '-0.440051...',

  'besselj(-1,1.0)',
  '-0.440051...',

  'float(besselj(0,1))',
  '0.765198...',

  'besselj(1,0.0)',
  '0.0',

  // order above the argument: tiny values with full relative accuracy
  // (the integral gave rounding noise near 1e-17); references from mpmath
  'abs(besselj(20,0.01)/(3.9198996830746469195*10^(-65))-1)<10^(-13)',
  '1',

  'abs(besselj(50,1.0)/(2.9060049481732393945*10^(-80))-1)<10^(-13)',
  '1',

  // large x by Hankel's expansion: the integral lost about 10 digits to
  // the rounding of x*sin(t)
  'abs(besselj(0,1000.0)-0.024786686152420174561)<10^(-17)',
  '1',

  'abs(besselj(1,100000.0)-0.0018467575628825677164)<10^(-17)',
  '1',

  // J_(-3) = -J_3, J_4(-x) = J_4(x)
  'abs(besselj(-3,0.5)/(-0.0025637299945872440754)-1)<10^(-13)',
  '1',

  'abs(besselj(4,-0.3)/0.00002099900591295836794-1)<10^(-13)',
  '1',

  // wrong number of arguments
  'besselj(x)',
  'Stop: besselj: expected 2 arguments, got 1',

  // besselj(n, x): order first, as in Maxima, Mathematica and SymPy.
  // J0(1) = 0.7651976866, J1(2) = 0.5767248078
  'float(besselj(0,1))',
  '0.765198...',

  'float(besselj(1,2))',
  '0.576725...',

  // J0' = -J1
  'd(besselj(0,x),x)',
  '-besselj(1,x)',

  'd(besselj(0,2*x),x)',
  '-2*besselj(1,2*x)',
]);

// huge arguments: the numeric loop had no end for an infinite one. Values
// from mpmath with 900 digits
run_test([
  'float(besselj(0,10^400))',
  '-5.938593...*10^(-201)',

  'float(bessely(0,10^400))',
  '-5.328704...*10^(-201)',

  // the argument is not rounded to a double first
  'float(besselj(0,10^20+1))',
  '7.052163...*10^(-11)',

  // J_1(-x) = -J_1(x) = J_(-1)(x)
  'float([besselj(1,-10^20),besselj(-1,10^20)])',
  '[7.950682...*10^(-11),7.950682...*10^(-11)]',

  'float(besselj(5,30),30)',
  '-0.143240295512077076985258021660',

  'float(bessely(2,200),30)',
  '0.0544187934956218105856967932192',

  'float(besselj(10^400,1))',
  '0.0',

  '[besselj(0,inf),besselj(1,-inf),bessely(2,inf)]',
  '[0,0,0]',

  'limit(besselj(0,x),x,inf)',
  '0',

  // the numeric loop keeps the time limit
  'timelimit=0.2',
  '',

  'float(besselj(10^9,10^10))',
  'Stop: time limit of 0.2 s exceeded, see timelimit',

  'timelimit=20',
  '',
]);
