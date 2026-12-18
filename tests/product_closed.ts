import { run_test } from '../test-harness';

// Closed forms of products (sources/product_closed.ts), checked against partial
// products.

// finite products of rational factors
run_test([
  'product(1-1/k^2,k,2,n)',
  '(1+n)/(2*n)',

  'product(1+1/k,k,1,n)',
  '1+n',

  'product(k/(k+1),k,1,n)',
  '1/(1+n)',

  'product(1-4/k^2,k,3,n)',
  '(1+n)*(2+n)/(6*n*(-1+n))',

  'product(2*k-1,k,1,n)',
  '(2*n)!/(2^n*n!)',

  'product((2*k-1)/(2*k),k,1,n)',
  '(2*n)!/(2^(2*n)*n!^2)',

  'product(3*k+1,k,0,n)',
  '3^(1+n)*Gamma(4/3+n)/Gamma(1/3)',

  'product(k^2+3*k+2,k,1,n)',
  '1/2*(2+n)*(1+n)!^2',

  // the factor at k = 2 is 0, or has a pole
  'product(k-2,k,1,n)',
  '0',

  'product(1/(k-2),k,1,n)',
  'Stop: divide by zero',

  'product(1+1/k^2,k,1,n)',
  'product(1+1/k^2,k,1,n)',
]);

// powers and halved angles
run_test([
  'product(x^k,k,1,n)',
  'x^(1/2*n+1/2*n^2)',

  'product(exp(k),k,1,n)',
  'exp(1/2*n+1/2*n^2)',

  'product(cos(x/2^k),k,1,n)',
  'sin(x)/(2^n*sin(x/(2^n)))',

  'product(cos(2^k*x),k,0,n)',
  '2^(-1-n)*sin(2*2^n*x)/sin(x)',
]);

// infinite products
run_test([
  'product(1-1/k^2,k,2,inf)',
  '1/2',

  'product(1-1/k^2,k,1,inf)',
  '0',

  'product(1+1/k^2,k,1,inf)',
  'sinh(pi)/pi',

  'product(1+1/k^2,k,3,inf)',
  '2*sinh(pi)/(5*pi)',

  'product(1-1/(4*k^2),k,1,inf)',
  '2/pi',

  'product(4*k^2/(4*k^2-1),k,1,inf)',
  '1/2*pi',

  'product(1-1/(9*k^2),k,1,inf)',
  '3*3^(1/2)/(2*pi)',

  'product((k^3-1)/(k^3+1),k,2,inf)',
  '2/3',

  'product(1-1/k^4,k,2,inf)',
  'sinh(pi)/(4*pi)',

  'product((k^2+1)/(k^2+4),k,1,inf)',
  '2*sinh(pi)/sinh(2*pi)',

  'product((k+1/3)*(k+1/4)/(k*(k+7/12)),k,1,inf)',
  'Gamma(19/12)/(Gamma(5/4)*Gamma(4/3))',

  'product(exp(1/k^2),k,1,inf)',
  'exp(1/6*pi^2)',

  'product(cos(x/2^k),k,1,inf)',
  'sin(x)/x',
]);

// Euler's products
run_test([
  'product(1-x^2/k^2,k,1,inf)',
  'sin(pi*x)/(pi*x)',

  'product(1-x^2/(pi^2*k^2),k,1,inf)',
  'sin(x)/x',

  'product(1+x^2/k^2,k,1,inf)',
  'sinh(pi*x)/(pi*x)',

  'product(1-4*x^2/(pi^2*(2*k-1)^2),k,1,inf)',
  'cos(x)',
]);

// products that go to 0 or infinity
run_test([
  'product((k+1)/k,k,1,inf)',
  'inf',

  'product(k/(k+1),k,1,inf)',
  '0',

  'product(1/2^k,k,1,inf)',
  '0',

  'product(2,k,1,inf)',
  'inf',

  'product(-1/2,k,1,inf)',
  '0',
]);

// float() without a closed form
run_test([
  'product(1+1/2^k,k,1,inf)',
  'product(1+1/2^k,k,1,inf)',

  'float(product(1+1/2^k,k,1,inf))',
  '2.384231...',

  'float(product(1+1/k^3,k,1,inf))',
  '2.428190...',

  // (3/2)*(2/3)*(5/4)*(4/5)*...
  'float(product(1+(-1)^k/k,k,2,inf))',
  '1.000000...',

  'float(product(1+1/(k+sin(k)/2),k,1,inf))',
  'product(1+1/(k+sin(k)*1/2),k,1,inf)',
]);
