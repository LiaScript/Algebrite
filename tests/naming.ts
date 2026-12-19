import { run_test } from '../test-harness';

// Names and conventions users bring from other CAS.
run_test([
  // infinity is inf
  'infinity',
  'inf',

  '-infinity',
  '-inf',

  '1/infinity',
  '0',

  'infinity-infinity',
  'Stop: indeterminate form: inf-inf',

  'limit(1/x,x,infinity)',
  '0',

  'limit(exp(-x)*x^3,x,infinity)',
  '0',

  'limit(exp(x),x,-infinity)',
  '0',

  'defint(exp(-x^2),x,-infinity,infinity)',
  'pi^(1/2)',

  'defint(1/x^2,x,1,infinity)',
  '1',

  'sum(1/2^k,k,0,infinity)',
  '2',

  // gamma(x) is Gamma(x), while gamma stays free as a variable name
  'gamma(5)',
  '24',

  'Gamma(5)',
  '24',

  'gamma(1/2)',
  'pi^(1/2)',

  'gamma(x+1)/gamma(x)',
  'x',

  'gamma(x)',
  'Gamma(x)',

  'float(gamma(3.7))',
  '4.170652...',

  'gamma=3',
  '',

  'gamma+1',
  '4',

  // the Lorentz factor at v = 3/5: 1/sqrt(16/25) = 5/4
  'gamma=1/sqrt(1-v^2)',
  '',

  'subst(3/5,v,gamma)',
  '5/4',

  'clear(gamma)',
  '',

  'gamma(4)',
  '6',

  // limit from one side by name
  'limit(1/x,x,0,right)',
  'inf',

  'limit(1/x,x,0,left)',
  '-inf',

  'limit(abs(x)/x,x,0,left)',
  '-1',

  'limit(abs(x)/x,x,0,right)',
  '1',

  'limit(tan(x),x,pi/2,left)',
  'inf',

  'limit(1/x,x,0,1)',
  'inf',

  'limit(1/x,x,0,-1)',
  '-inf',

  'limit(1/x,x,0,up)',
  'Stop: limit: 4th argument must be left, right or a positive or negative number',

  // mod takes the sign of the divisor, as in Maxima, Mathematica and SymPy:
  // -7 = -3*3 + 2, 7 = -3*(-3) - 2, -7 = 2*(-3) - 1
  'mod(-7,3)',
  '2',

  'mod(7,-3)',
  '-2',

  'mod(-7,-3)',
  '-1',

  'mod(7,3)',
  '1',

  'mod(-6,3)',
  '0',

  'mod(-2.0,3.0)',
  '1',

  // 1024 = 146*7 + 2
  'mod(2^10,7)',
  '2',

  'mod(-1,n)',
  'mod(-1,n)',

  // the functions added later are soft: a definition of the user's own with
  // the same name wins, and the names stay free for variables
  'laplacian(f)=d(f,r,r)',
  '',

  'laplacian(r^3)',
  '6*r',

  'norm(v)=v[1]',
  '',

  'norm([3,4])',
  '3',

  'map=5',
  '',

  'map+1',
  '6',

  'zeta=2',
  '',

  'zeta^2',
  '4',

  'clearall',
  '',

  'e=quote(e)',
  '',

  // back to the builtins
  'norm([3,4])',
  '5',

  'laplacian(x^2+y^2,[x,y])',
  '4',

  'zeta(2)',
  '1/6*pi^2',

  // the variable of an equation is still guessed past a soft function name
  'solve(lambertw(x)=1)',
  'e',

  // orthogonal polynomials take the degree first, the argument last, as in
  // Maxima, Mathematica and SymPy: H3 = 8x^3-12x, P2 = (3x^2-1)/2,
  // L2 = (x^2-4x+2)/2, T3 = 4x^3-3x
  'hermite(3,x)',
  '8*x^3-12*x',

  'legendre(2,x)',
  '3/2*x^2-1/2',

  'laguerre(2,x)',
  '1/2*x^2-2*x+1',

  'chebyshevt(3,x)',
  '4*x^3-3*x',

  // associated forms: the extra parameter sits in the middle.
  // L_1^k = 1+k-x, P_1^1 = -(1-x^2)^(1/2)
  'laguerre(1,k,x)',
  '-x+1+k',

  'legendre(1,1,x)',
  '-(-x^2+1)^(1/2)',

  // H_n' = 2*n*H_(n-1): 6*H2 = 6*(4x^2-2)
  'd(hermite(3,x),x)',
  '24*x^2-12',

  'd(hermite(n,x),x)',
  '2*n*hermite(-1+n,x)',

  // the old order does not evaluate any more: x is no degree
  'hermite(x,3)',
  'hermite(x,3)',
]);

// other names for the same function, with exact values where there are some
run_test([
  // cos(pi/3) = 1/2, sin(pi/6) = 1/2, tan(pi/4) = 1
  '[acos(1/2),asin(1/2),atan(1)]',
  '[1/3*pi,1/6*pi,1/4*pi]',

  '[acosh(1),arcosh(1),asinh(0),arsinh(0),atanh(0),artanh(0)]',
  '[0,0,0,0,0,0]',

  '[acosh(x),arcosh(x)]',
  '[arccosh(x),arccosh(x)]',

  '[asinh(x),arsinh(x),atanh(x),artanh(x)]',
  '[arcsinh(x),arcsinh(x),arctanh(x),arctanh(x)]',

  'average(1,2,6)',
  '3',

  '[ceil(5/2),sign(-3),fact(5),nCr(5,2)]',
  '[3,-1,120,10]',

  'conjugate(2+3*i)',
  '2-3*i',

  'degree(x^3+x,x)',
  '3',

  'determinant([[1,2],[3,4]])',
  '-2',

  'inverse([[2,0],[0,4]])',
  '[[1/2,0],[0,1/4]]',

  // N^2 = 0: exp(N) = 1+N
  '[expm([[0,1],[0,0]]),matrixexp([[0,1],[0,0]])]',
  '[[[1,1],[0,1]],[[1,1],[0,1]]]',

  'integrate(x^2,x)',
  '1/3*x^3',

  // ambiguous between n and n-1
  'std([1,2,3])',
  'Stop: std: use ssd (sample, n-1) or sd (population, n)',

  'stddev(1,2,3)',
  'Stop: stddev: use ssd (sample, n-1) or sd (population, n)',

  'stdev(1,2,3)',
  'Stop: stdev: use ssd (sample, n-1) or sd (population, n)',

  // a definition of the user's own wins
  'std(x)=x^2',
  '',

  'std(3)',
  '9',
]);
