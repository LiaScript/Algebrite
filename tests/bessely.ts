import { run_test } from '../test-harness';

run_test([
  'bessely(n,x)',
  'bessely(n,x)',

  // Y_(-n) = (-1)^n Y_n
  'bessely(-1,x)',
  '-bessely(1,x)',

  'bessely(-2,x)',
  'bessely(2,x)',

  'd(bessely(n,x),x)',
  'bessely(-1+n,x)-n*bessely(n,x)/x',

  // numeric values (tables of Abramowitz and Stegun)
  'bessely(0,1.0)',
  '0.088257...',

  'bessely(1,1.0)',
  '-0.781213...',

  'bessely(2,2.0)',
  '-0.617408...',

  'bessely(0,10.0)',
  '0.055671...',

  'bessely(1,0.1)',
  '-6.458951...',

  'bessely(-1,1.0)',
  '0.781213...',

  // 13 digits and more, references from mpmath with 25 digits: large x
  // through Hankel's expansion (the old Simpson rule was off in the 4th
  // digit at 1000 and in the first at 100000), the rest by quadrature
  'abs(bessely(0,1000.0)-0.0047159179776228133998)<10^(-16)',
  '1',

  'abs(bessely(1,100000.0)-0.001719210350088256301)<10^(-16)',
  '1',

  'abs(bessely(10,50.0)-0.005723897182053513546)<10^(-15)',
  '1',

  'abs(bessely(5,0.5)/(-7946.3014788074733418)-1)<10^(-13)',
  '1',

  // Y_n has a singularity at 0 and is complex for x < 0
  'bessely(0,0.0)',
  'Stop: bessely: x must be positive',

  // wrong number of arguments
  'bessely(x)',
  'Stop: bessely: expected 2 arguments, got 1',

  // Y0(1) = 0.0882569642
  'float(bessely(0,1))',
  '0.088257...',

  // Y0' = -Y1 (not -J1)
  'd(bessely(0,x),x)',
  '-bessely(1,x)',
]);

// a pole: x*bessely(1,x) goes to -2/pi, not to 0
run_test([
  'bessely(1,0)',
  'Stop: bessely: x must be positive',
]);

// limits at the pole, checked with mpmath
run_test([
  'limit(x*bessely(1,x),x,0)',
  '-2/pi',

  'limit(x*bessely(0,x),x,0)',
  '0',

  'limit(x^3*bessely(3,x),x,0,1)',
  '-16/pi',

  'limit(bessely(0,x)/log(x),x,0,1)',
  '2/pi',

  'limit(besselj(1,x)*bessely(1,x),x,0)',
  '-1/pi',

  'limit(bessely(1,x),x,0,1)',
  '-inf',
]);
