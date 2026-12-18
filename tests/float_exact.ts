import { run_test } from '../test-harness';

// float(x) evaluates x exactly first and converts the result: the exact
// algorithms (gcd, roots, tables, primality) cannot work on float input.
run_test([
  // gcd(x^2-1,x+1) = x+1, not 1
  'float(gcd(x^2-1,x+1))',
  'x+1.0',

  'float(isprime(7))',
  '1.0',

  'float(prime(10))',
  '29.0',

  'float(taylor(sin(x)/x,x,2,0))',
  '-0.166667...*x^2+1.0',

  'float(limit(sin(x)/x,x,0))',
  '1.0',

  'float(limit((x^2-1)/(x-1),x,1))',
  '2.0',

  // (5 -+ sqrt(33))/2
  'float(eigenvalues([[1,2],[3,4]]))',
  '[-0.372281...,5.372281...]',

  'float(eigenvalues([[2,1],[1,2]]))',
  '[1.0,3.0]',

  // (x^2-1 at x = 2) = 3
  'float(resultant(x^2-1,x-2,x))',
  '3.0',

  'float(nroots(x^2-2))',
  '[-1.414214...,1.414214...]',

  'float(simplify(sin(x)^2+cos(x)^2))',
  '1.0',

  'float(apart(1/(x^2-1),x))',
  '0.5/(x-1.0)-0.5/(x+1.0)',

  // unchanged
  'float(pi)',
  '3.141593...',

  'float(1/3+sin(1))',
  '1.174804...',

  'float(erf(1))',
  '0.842701...',

  'float(defint(x^2,x,0,1))',
  '0.333333...',

  'float(x+1/2)',
  'x+0.5',

  // zeta at negative arguments: zeta(-20) = 0, zeta(-1) = -1/12,
  // zeta(-1/2) = -0.2078862249...
  'float(zeta(-20))',
  '0.0',

  'float(zeta(-1))',
  '-0.083333...',

  'float(zeta(-1/2))',
  '-0.207886...',

  'float(zeta(3))',
  '1.202057...',

  'zeta(-20.0)',
  '0.0',
]);

// numbers beyond the largest double, 1.8*10^308: each was rounded on its own,
// to inf or 0, and the results were NaN, inf or 0.0
run_test([
  // 500*log(123/124)
  'float(log(123^500/124^500))',
  '-4.048605...',

  'float(log(-123^500/124^500))',
  '-4.048605...+3.141593...*i',

  // 400*log(10)
  'float([x*log(10^400),log(1/10^400)])',
  '[921.034037...*x,-921.034037...]',

  // (123/124)^(500/3)
  'float((123^500/124^500)^(1/3))',
  '0.259361...',

  'float((123^500+1)^(1/500))',
  '123.0',

  'float((10^400+1)^(-1/400))',
  '0.1',

  // 10^(400-1000/log(10))
  'float(10^400*exp(-1000))',
  '5.075959...*10^(-35)',

  // Stirling's formula, 1+1/12000+...
  'float(1000!/(1000^1000*exp(-1000)*sqrt(2000*pi)))',
  '1.000083...',

  // 10^(400/3)
  'float((10^400+1)^(1/3),17)',
  '2.1544346900318837*10^133',

  // a pole and inf itself stay
  'float([log(0),inf,exp(1000)])',
  '[-inf,inf,inf]',
]);

// the series of these functions are out of reach at such arguments
run_test([
  'float(erf(10^400))',
  '1.0',

  'float(erf(1000),20)',
  '1.0000000000000000000',

  'float(erfc(20),20)',
  '5.3958656116079009289*10^(-176)',

  'float(Si(10^400))',
  '1.570796...',

  'float(exp(10^10),20)',
  'Stop: float: cannot evaluate exp(10000000000) to 20 digits',
]);
