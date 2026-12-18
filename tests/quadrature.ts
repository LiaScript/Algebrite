import { run_test } from '../test-harness';

// float() of a definite integral without a closed form. The values were
// computed with python mpmath (20 digits).
run_test([
  // no antiderivative: the call stays
  'defint(exp(sin(x)),x,0,1)',
  'defint(exp(sin(x)),x,0,1)',

  'float(defint(exp(sin(x)),x,0,1))',
  '1.631870...',

  'float(defint(exp(sin(x)),x,1,0))',
  '-1.631870...',

  'float(2*defint(exp(sin(x)),x,0,1)+1)',
  '4.263739...',

  'float(defint(x^x,x,0,1))',
  '0.783431...',

  'float(defint(sqrt(1+x^3),x,0,1))',
  '1.111448...',

  // odd
  'float(defint(sin(x)/(1+x^2),x,-1,1))',
  '0.0',

  // infinite intervals, the second is pi^2/6
  'float(defint(exp(-x^4),x,-inf,inf))',
  '1.812805...',

  'float(defint(x/(exp(x)-1),x,0,inf))',
  '1.644934...',

  // singular at 0, at 1 and at both ends
  'float(defint(log(x)*exp(sin(x)),x,0,1))',
  '-1.298852...',

  'float(defint(exp(sin(x))/sqrt(1-x),x,0,1))',
  '3.722811...',

  'float(defint(log(sin(x)),x,0,pi))',
  '-2.177586...',

  // a kink and jumps inside
  'float(defint(abs(x-1/3)*exp(sin(x)),x,0,1))',
  '0.509673...',

  'float(defint(floor(x)*exp(sin(x)),x,0,3))',
  '6.244938...',

  // oscillating
  'float(defint(sin(100*x)*exp(sin(x)),x,0,10))',
  '0.006695...',

  'float(defint(erf(x)*exp(sin(x)),x,0,2))',
  '3.369464...',

  'float(defint(exp(sin(x*y)),x,0,1,y,0,1))',
  '1.298852...',

  'nsolve(defint(exp(sin(t)),t,0,x)=1,x)',
  '0.701726...',

  'F=defint(exp(sin(a*x)),x,0,1)',
  '',

  'float(F)',
  'defint(exp(sin(a*x)),x,0,1)',

  'a=2',
  '',

  'float(F)',
  '2.118266...',
]);

// divergent or out of reach: never a number
run_test([
  'float(defint(exp(sin(x))/x,x,0,1))',
  'defint(exp(sin(x))/x,x,0,1)',

  'float(defint(exp(sin(x)),x,0,inf))',
  'defint(exp(sin(x)),x,0,inf)',

  'float(defint(exp(sin(x))/(x+1),x,0,inf))',
  'defint(exp(sin(x))/(x+1),x,0,inf)',

  // converges, but too slowly
  'float(defint(cos(x)/(1+x^4),x,-inf,inf))',
  'defint(cos(x)/(x^4+1),x,-inf,inf)',

  // not real
  'float(defint(sqrt(x)*exp(sin(x)),x,-1,1))',
  'defint(x^(1/2)*exp(sin(x)),x,-1,1)',

  'float(defint(exp(sin(x))/(x-1/3),x,0,1))',
  'Stop: defint: the integrand has a pole at x = 0.333333 inside the interval',
]);
