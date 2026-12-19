import { run_test } from '../test-harness';

// values from mpmath
run_test([
  'besseli(n,x)',
  'besseli(n,x)',

  '[besseli(0,0),besseli(3,0),besseli(1/2,0)]',
  '[1,0,0]',

  'besseli(-1/2,0)',
  'Stop: divide by zero',

  'besseli(x)',
  'Stop: besseli: expected 2 arguments, got 1',

  // I_(-n) = I_n and I_n(-x) = (-1)^n I_n(x) for integer n only
  '[besseli(-3,x),besseli(3,-x),besseli(2,-x)]',
  '[besseli(3,x),-besseli(3,x),besseli(2,x)]',

  '[besseli(-n,x),besseli(n,-x)]',
  '[besseli(-n,x),besseli(n,-x)]',

  // elementary at half orders
  'besseli(1/2,x)-sqrt(2/pi/x)*sinh(x)',
  '0',

  'besseli(-1/2,x)-sqrt(2/pi/x)*cosh(x)',
  '0',

  'simplify(besseli(5/2,x)-sqrt(2/pi/x)*((1+3/x^2)*sinh(x)-3/x*cosh(x)))',
  '0',

  'simplify(besseli(-5/2,x)-sqrt(2/pi/x)*((1+3/x^2)*cosh(x)-3/x*sinh(x)))',
  '0',

  'abs(besseli(-5/2,2.0)-0.645180040677282534)<10^(-14)',
  '1',

  'abs(besseli(0.5,2.0)-2.04623686308905504)<10^(-14)',
  '1',

  '[besseli(0,inf),besseli(3,-inf),besseli(2,-inf)]',
  '[inf,-inf,inf]',
]);

// numbers: series, Hankel's expansion, both scaled, out of range
run_test([
  'abs(float(besseli(0,24.9))/5235629675.80442947-1)<10^(-14)',
  '1',

  'abs(float(besseli(30,26))/1566.7536773431937-1)<10^(-14)',
  '1',

  // exp(713) alone is beyond a double
  'float(besseli(5,-713))',
  '-6.588521...*10^307',

  'abs(float(besseli(1200,700))/(4.79381381102409852*10^(-81))-1)<10^(-13)',
  '1',

  'abs(float(besseli(1000000,663000))/(1.75534855848801402*10^198)-1)<10^(-12)',
  '1',

  'abs(float(besseli(20,1/100))/(3.91990901618023963*10^(-65))-1)<10^(-13)',
  '1',

  '[float(besseli(10^9,10^10)),float(besseli(10^400,1))]',
  '[inf,0.0]',

  'float(besseli(2,3/2),30)',
  '0.337834618335680730673624915003',

  'float(besseli(0,1000),20)',
  '2.4856860960758641746*10^432',

  '[besseli(0,1)>1,floor(besseli(0,10))]',
  '[1,2815]',
]);

run_test([
  'd(besseli(0,2*x),x)',
  '2*besseli(1,2*x)',

  'd(besseli(n,x*y),y)',
  '-n*besseli(n,x*y)/y+x*besseli(-1+n,x*y)',

  'd(besseli(y,x),y)',
  'd(besseli(y,x),y)',

  // x^2*y''+x*y'-(x^2+n^2)*y = 0, with I_0-I_2 = 2/x*I_1
  'y=besseli(2,x)',
  '',

  'simplify(x^2*d(d(y,x),x)+x*d(y,x)-(x^2+4)*y-x*(x*besseli(0,x)-2*besseli(1,x)-x*besseli(2,x)))',
  '0',

  'y=quote(y)',
  '',

  // sum (x/2)^(2k+n)/(k!*(n+k)!)
  'taylor(besseli(0,x),x,8)',
  '1/147456*x^8+1/2304*x^6+1/64*x^4+1/4*x^2+1',

  'taylor(besseli(3,x),x,7)',
  '1/30720*x^7+1/768*x^5+1/48*x^3',

  'taylor(besseli(n,x),x,2)',
  'Stop: taylor: the order of a Bessel function must be a number',

  'limit((besseli(0,x)-1)/x^2,x,0)',
  '1/4',

  '[limit(besseli(0,x),x,inf),limit(besseli(1,x),x,-inf)]',
  '[inf,-inf]',

  // exp(x)/sqrt(2*pi*x)*(1-(4*n^2-1)/(8*x)+...)
  'limit(besseli(0,x)*exp(-x)*sqrt(x),x,inf)',
  '1/(2^(1/2)*pi^(1/2))',

  'limit(x*(1-besseli(1,x)/besseli(0,x)),x,inf)',
  '1/2',

  'limit(x^2*(1-besseli(2,x)/besseli(0,x)-2/x),x,inf)',
  '-1',

  '[limit(besseli(0,x)/x!,x,inf),limit(besseli(0,x)/exp(2*x),x,inf)]',
  '[0,0]',
]);

run_test([
  'laplace(besseli(0,t),t,s)',
  '1/((s^2-1)^(1/2))',

  'invlaplace(1/sqrt(s^2-1),s,t)',
  'besseli(0,t)',

  // the impulse from besseli(0,0) = 1
  'invlaplace(s/sqrt(s^2-1),s,t)',
  'besseli(1,t)+dirac(t)',

  'invlaplace(1/(sqrt(s)*sqrt(s+1)),s,t)',
  'exp(-1/2*t)*besseli(0,1/2*t)',

  'invlaplace(exp(1/s)/s,s,t)',
  'besseli(0,2*t^(1/2))',

  // no keyword: the name stays free
  'besseli=3',
  '',

  'besseli+1',
  '4',
]);
