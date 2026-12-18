import { run_test } from '../test-harness';

run_test([
  // symbolic bounds with a non-polynomial summand stay unevaluated
  'sum(1/k,k,b,c)',
  'sum(1/k,k,b,c)',

  'sum(sin(k)/k,k,1,n)',
  'sum(sin(k)/k,k,1,n)',

  // polynomial times geometric term, by Gosper's algorithm (sum_gosper.ts):
  // (n-1)*2^(n+1)+2
  'sum(k*2^k,k,0,n)',
  '2+2^(1+n)*(-1+n)',

  // geometric terms (ratio of consecutive terms free of the index) get
  // first*(r^count-1)/(r-1), simplified to a single fraction
  'sum(2^k,k,0,n)',
  '-1+2^(1+n)',

  'sum(2^k,k,1,n)',
  '2*(-1+2^n)',

  'sum(x^k,k,0,n)',
  '(-1+x^(1+n))/(x-1)',

  'sum(x^k,k,m,n)',
  '(-x^m+x^(1+n))/(x-1)',

  'sum(a*r^k,k,0,n)',
  'a*(-1+r^(1+n))/(-1+r)',

  'sum((1/2)^k,k,0,n)',
  '2*(1-(1/2)^(1+n))',

  'sum(3*2^k,k,m,n)',
  '3*(-2^m+2^(1+n))',

  'sum((-1)^k,k,0,n)',
  '1/2*(1-(-1)^(1+n))',

  'eval(sum(2^k,k,0,n),n,10)',
  '2047',

  'simplify(eval(sum(x^k,k,0,n),n,2))',
  'x^2+x+1',

  // polynomial and geometric terms may be mixed: 62 + 15
  'eval(sum(2^k+k,k,1,n),n,5)',
  '77',

  // polynomial summands get a closed form (Faulhaber) for symbolic bounds;
  // the result is in expanded form, factor() gives the textbook shape
  'sum(k,k,1,n)',
  '1/2*n+1/2*n^2',

  'factor(sum(k,k,1,n),n)',
  '1/2*n*(1+n)',

  'sum(k^2,k,1,n)',
  '1/6*n+1/2*n^2+1/3*n^3',

  'factor(sum(k^2,k,1,n),n)',
  '1/6*n*(1+n)*(1+2*n)',

  'sum(k^3,k,1,n)',
  '1/4*n^2+1/2*n^3+1/4*n^4',

  // degree 60: the binomials C(61,j) exceed 2^53, the differences must be n^60
  'sum(k^60,k,1,n)-sum(k^60,k,1,n-1)-n^60',
  '0',

  // 1 + 2^60
  'eval(sum(k^60,k,1,n),n,2)',
  '1152921504606846977',

  'sum(k,k,0,n)',
  '1/2*n+1/2*n^2',

  'sum(k,k,3,n)',
  '-3+1/2*n+1/2*n^2',

  'sum(k,k,m,n)',
  '1/2*m+1/2*n-1/2*m^2+1/2*n^2',

  'sum(k,k,1,2*n)',
  'n+2*n^2',

  'sum(c,k,1,n)',
  'c*n',

  'sum(a*k+b,k,1,n)',
  '1/2*a*n+1/2*a*n^2+b*n',

  'sum((k+1)^2,k,1,n)',
  '13/6*n+3/2*n^2+1/3*n^3',

  'sum(body + k,k,b,c)',
  '1/2*b+body+1/2*c-b*body+body*c-1/2*b^2+1/2*c^2',

  'eval(sum(k^2,k,1,n),n,10)',
  '385',

  // a bound index variable does not leak into the closed form
  'k=7',
  '',

  'sum(k,k,1,n)',
  '1/2*n+1/2*n^2',

  'k',
  '7',

  'k=quote(k)',
  '',

  'f=sum(a^k,k,0,9)',
  '',

  'eval(f,a,-1/2)',
  '341/512',

  // Leibniz formula for π as a series
  'sum(float((-1)^k * (1/(2*k + 1))),k,0,100)*4',
  '3.151493...',

  // -------------------

  'f(a,b)=sum(k,k,a,b)',
  '',

  'f(0,1)',
  '1',

  // --- cleanup

  'f = quote(f)',
  '',

  // numeric bounds
  'sum(k,k,1,10)',
  '55',

  'sum(k,k,1,1000)',
  '500500',

  'sum(k,k,-3,3)',
  '0',

  'sum(k,k,3,3)',
  '3',

  'sum(1/k^2,k,1,4)',
  '205/144',

  'sum(x^k,k,0,3)',
  'x^3+x^2+x+1',

  'sum([k,k^2],k,1,3)',
  '[6,14]',

  // zeta(2) minus a tail of about 1/1000
  'sum(float(1/k^2),k,1,1000)',
  '1.643935...',

  // float bounds with integer values
  'sum(k,k,1.0,3)',
  '6.0',

  // empty ranges (upper < lower) sum to 0
  'sum(k,k,5,1)',
  '0',

  'sum(k^2,k,1,0)',
  '0',

  'sum(2^k,k,5,3)',
  '0',

  // ... and so do the closed forms at upper = lower - 1
  'sum(k,k,n+1,n)',
  '0',

  'eval(sum(k,k,m,n),m,5,n,4)',
  '0',

  'eval(sum(k^2,k,1,n),n,0)',
  '0',

  'eval(sum(2^k,k,0,n),n,-1)',
  '0',

  'sum(k,k,n,n)',
  'n',

  // more closed forms
  'sum(k^4,k,1,n)',
  '-1/30*n+1/3*n^3+1/2*n^4+1/5*n^5',

  'sum(1,k,1,n)',
  'n',

  'sum(n,k,1,n)',
  'n^2',

  'sum(k*n,k,1,n)',
  '1/2*n^2+1/2*n^3',

  // the whole row of binomial coefficients, see sum_gosper.ts
  'sum(binomial(n,k),k,0,n)',
  '2^n',

  // telescopes: 1/k - 1/(k+1), see series_sums.ts
  'sum(1/(k*(k+1)),k,1,n)',
  '1-1/(1+n)',

  // sin(n/2)*sin((n+1)/2)/sin(1/2), see sum_trig.ts
  'sum(sin(k),k,1,n)',
  'sin(1/2+1/2*n)*sin(1/2*n)/sin(1/2)',

  // non-integer numeric bounds: the closed form would give 49/8 and 5.625,
  // but k takes the values 1/2, 3/2, 5/2 (and 1.5, 2.5)
  'sum(k,k,1/2,3)',
  'sum(k,k,1/2,3)',

  'sum(k,k,1.5,3)',
  'sum(k,k,1.5,3)',

  'sum(2^k,k,1/2,n)',
  'sum(2^k,k,1/2,n)',

  // the index must be a symbol
  'sum(k,1,1,3)',
  'Stop: sum: 2nd arg?',

  // wrong number of arguments
  'sum(k,k,1)',
  'Stop: sum: expected 4 arguments, got 3',
]);
