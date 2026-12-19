import { run_test } from '../test-harness';

// values from mpmath
run_test([
  'besselk(n,x)',
  'besselk(n,x)',

  'besselk(x)',
  'Stop: besselk: expected 2 arguments, got 1',

  // the same for n and -n, but complex for x < 0
  '[besselk(-n,x),besselk(-1/3,x),besselk(2,-x)]',
  '[besselk(n,x),besselk(1/3,x),besselk(2,-x)]',

  // the pole: x*besselk(1,x) is 1 there, not 0
  'besselk(0,0)',
  'Stop: besselk: x must be positive',

  '[besselk(0,inf),besselk(1/3,inf)]',
  '[0,0]',

  // elementary at half orders
  'besselk(-1/2,x)-sqrt(pi/(2*x))*exp(-x)',
  '0',

  'simplify(besselk(5/2,x)-sqrt(pi/(2*x))*exp(-x)*(1+3/x+3/x^2))',
  '0',

  // no keyword: the name stays free
  'besselk=3',
  '',

  'besselk+1',
  '4',
]);

run_test([
  'float(besselk(0,1),25)',
  '0.4210244382407083333356274',

  'float(besselk(1/3,2),24)',
  '0.116544961296165248758943',

  'float(besselk(3,1/100),22)',
  '7999900.001249882545677',

  'float(besselk(0,1000),20)',
  '2.0115173162429969967*10^(-436)',

  // close to an underflow, and far beyond the peak of the integrand
  'abs(float(besselk(2001/2,690))/(4.7655604092651775*10^(-23))-1)<10^(-12)',
  '1',

  '[besselk(0,1)<1/2,floor(100*besselk(1,1))]',
  '[1,60]',

  'abs(float(defint(besselk(0,x),x,0,inf))-float(pi/2))<10^(-12)',
  '1',
]);

// the other functions at orders that are no whole numbers
run_test([
  '[besselj(1/3,0),besseli(1/3,0)]',
  '[0,0]',

  'besselj(-1/3,0)',
  'Stop: divide by zero',

  'besseli(-1/3,0)',
  'Stop: divide by zero',

  'float(besselj(1/3,2),25)',
  '0.4429398181485762122504224',

  'float(besselj(-5/3,2),25)',
  '-0.1880627414545063515375927',

  'float(bessely(1/3,2),25)',
  '0.3431999662603443422614992',

  'float(besseli(1/3,2),25)',
  '2.158782581372863023950198',

  // Hankel's expansion
  'float(besselj(1/3,1000),25)',
  '0.02382432112156392698996932',

  'float(bessely(1/3,1000),25)',
  '-0.008307914976367343397185538',

  'abs(float(besselj(0.3,2))-0.425694061981413728)<10^(-14)',
  '1',

  'abs(float(besselj(sqrt(2),2))-0.512093693995167333)<10^(-14)',
  '1',

  // no real number: (-2)^(1/3)/2^(1/3)*J
  'abs(float(besselj(1/3,-2))-0.22146990907428811-0.38359713486432654*i)<10^(-14)',
  '1',

  // the closed form at half orders had the other sign
  'abs(float(besselj(1/2,-3)+besselj(5/2,-3)+besseli(5/2,-2))-0.874745295226482295*i)<10^(-12)',
  '1',

  // too long for a closed form, or x so small that its terms cancel
  'besselj(43/2,x)',
  'besselj(43/2,x)',

  'abs(float(besselj(21/2,1/100))/(5.8030751572643559*10^(-32))-1)<10^(-12)',
  '1',

  'abs(float(besseli(21/2,1/100))/(5.8031003880807588*10^(-32))-1)<10^(-12)',
  '1',

  'abs(float(besselj(-21/2,1/100))/(5.2239959518542204*10^29)-1)<10^(-12)',
  '1',

  'abs(float(defint(besselj(1/3,x),x,0,1))-0.618264687826385997)<10^(-12)',
  '1',

  'abs(nsolve(besselj(1/3,x),x,3)-2.90258624841695248)<10^(-12)',
  '1',
]);

run_test([
  'd(besselk(0,2*x),x)',
  '-2*besselk(1,2*x)',

  'd(besselk(n,x),x)',
  '-besselk(-1+n,x)-n*besselk(n,x)/x',

  // sqrt(pi/(2*x))*exp(-x)*(1+(4*n^2-1)/(8*x)+...)
  'limit(besselk(0,x)*exp(x)*sqrt(x),x,inf)',
  'pi^(1/2)/(2^(1/2))',

  'limit(x*(besselk(1,x)/besselk(0,x)-1),x,inf)',
  '1/2',

  '[limit(besselk(0,x),x,inf),limit(besselk(0,x)*besseli(0,x)*x,x,inf)]',
  '[0,1/2]',

  // log(2)-gamma
  'limit(besselk(0,x)+log(x),x,0,right)',
  'digamma(1)+log(2)',

  '[limit(x*besselk(1,x),x,0),limit(x^2*besselk(2,x),x,0)]',
  '[1,2]',

  'taylor(besselk(n,x),x,2)',
  'Stop: taylor: the order of a Bessel function must be a number',

  'dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-(x^2+n^2)*y(x)=0,y(x))',
  'C1*besseli(n,x)+C2*besselk(n,x)',
]);
