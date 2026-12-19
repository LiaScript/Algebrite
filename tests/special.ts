import { run_test, run_value_test } from '../test-harness';

run_test([
  // Lambert W: W(x)*exp(W(x)) = x. W(1) = 0.5671432904, W(10) = 1.7455280027
  'lambertw(0)',
  '0',

  'lambertw(exp(1))',
  '1',

  'lambertw(-exp(-1))',
  '-1',

  // log(2)*exp(log(2)) = 2*log(2)
  'lambertw(2*log(2))',
  'log(2)',

  'lambertw(x)',
  'lambertw(x)',

  'float(lambertw(1))',
  '0.567143...',

  'float(lambertw(10))',
  '1.745528...',

  // W*exp(W) gives the argument back
  'abs(float(lambertw(3)*exp(lambertw(3)))-3)<10^(-12)',
  '1',

  'd(lambertw(x),x)',
  // W/(x*(1+W))
  'lambertw(x)/(x+x*lambertw(x))',

  // x*exp(x) = c
  'solve(x*exp(x)=1,x)',
  'lambertw(1)',

  'solve(x*exp(x)=exp(1),x)',
  '1',

  // 3*x*exp(3*x) = 15/2
  'solve(2*x*exp(3*x)=5,x)',
  '1/3*lambertw(15/2)',

  'float(solve(x*exp(x)=1,x))',
  '0.567143...',

  // x^x = c: x = exp(W(log(c))), and W(2*log(2)) = log(2)
  'solve(x^x=4,x)',
  '2',

  'solve(x^x=27,x)',
  '3',

  // x*log(x) = c: x = exp(W(c))
  'solve(x*log(x)=2*log(2),x)',
  '2',

  // sine, cosine and exponential integrals. Si(1) = 0.9460830704,
  // Si(10) = 1.6583475942, Si(30) = 1.5667565400, Ci(1) = 0.3374039229,
  // Ci(10) = -0.0454564330, Ei(1) = 1.8951178164, Ei(-1) = -0.2193839344,
  // Ei(10) = 2492.2289762418
  'Si(0)',
  '0',

  'Si(-x)',
  '-Si(x)',

  'float(Si(1))',
  '0.946083...',

  'float(Si(10))',
  '1.658348...',

  'float(Si(30))',
  '1.566757...',

  'float(Si(-1))',
  '-0.946083...',

  'float(Ci(1))',
  '0.337404...',

  'float(Ci(10))',
  '-0.045456...',

  'float(Ei(1))',
  '1.895118...',

  'float(Ei(-1))',
  '-0.219384...',

  'float(Ei(10))',
  '2492.228976...',

  'd(Si(x),x)',
  'sin(x)/x',

  'd(Ci(x),x)',
  'cos(x)/x',

  'd(Ei(x),x)',
  'exp(x)/x',

  'd(Ei(x^2),x)',
  '2*exp(x^2)/x',

  'integral(sin(x)/x,x)',
  'Si(x)',

  'integral(sin(2*x)/x,x)',
  'Si(2*x)',

  'integral(3*sin(x)/x,x)',
  '3*Si(x)',

  'integral(cos(x)/x,x)',
  'Ci(x)',

  'integral(exp(x)/x,x)',
  'Ei(x)',

  'integral(exp(-x)/x,x)',
  'Ei(-x)',

  'integral(1/log(x),x)',
  'Ei(log(x))',

  'd(integral(sin(x)/x,x),x)',
  'sin(x)/x',

  // the Dirichlet integral
  'defint(sin(x)/x,x,0,inf)',
  '1/2*pi',

  'defint(sin(x)/x,x,-inf,inf)',
  'pi',

  'limit(Si(x),x,inf)',
  '1/2*pi',

  'limit(Ci(x),x,inf)',
  '0',

  'limit(Ei(x),x,-inf)',
  '0',

  // Fresnel integrals, S(x) = integral of sin(pi*t^2/2).
  // S(1) = 0.4382591474, C(1) = 0.7798934004
  'fresnels(0)',
  '0',

  'float(fresnels(1))',
  '0.438259...',

  'float(fresnelc(1))',
  '0.779893...',

  'float(fresnels(-1))',
  '-0.438259...',

  'd(fresnels(x),x)',
  'sin(1/2*pi*x^2)',

  'd(fresnelc(x),x)',
  'cos(1/2*pi*x^2)',

  'limit(fresnels(x),x,inf)',
  '1/2',

  // integral(sin(x^2)) = sqrt(pi/2)*S(sqrt(2/pi)*x), checked by differentiating
  'abs(float(eval(d(integral(sin(x^2),x),x)-sin(x^2),x,7/10)))<10^(-9)',
  '1',

  'abs(float(eval(d(integral(cos(3*x^2),x),x)-cos(3*x^2),x,7/10)))<10^(-9)',
  '1',

  // sqrt(pi/8) = 0.6266570687
  'float(defint(sin(x^2),x,0,inf))',
  '0.626657...',

  // beta(a,b) = Gamma(a)*Gamma(b)/Gamma(a+b)
  'beta(2,3)',
  '1/12',

  'beta(1/2,1/2)',
  'pi',

  'beta(a,b)',
  'Gamma(a)*Gamma(b)/Gamma(a+b)',

  // digamma: psi(1) = -0.5772156649, psi(2) = 0.4227843351
  'float(digamma(1))',
  '-0.577216...',

  'float(digamma(2))',
  '0.422784...',

  'float(digamma(1/2))',
  '-1.963510...',

  'd(Gamma(x),x)',
  'Gamma(x)*digamma(x)',

  // Chebyshev polynomials, in the (x, n) order of hermite and legendre
  'chebyshevt(0,x)',
  '1',

  'chebyshevt(1,x)',
  'x',

  'chebyshevt(3,x)',
  '4*x^3-3*x',

  'chebyshevu(2,x)',
  '4*x^2-1',

  // T_n(cos(t)) = cos(n*t)
  'simplify(chebyshevt(2,cos(t))-cos(2*t))',
  '0',

  'chebyshevt(n,x)',
  'chebyshevt(n,x)',

  // numbers
  'fibonacci(10)',
  '55',

  'fibonacci(0)',
  '0',

  'fibonacci(1)',
  '1',

  'fibonacci(100)',
  '354224848179261915075',

  'fibonacci(n)',
  'fibonacci(n)',

  // 1+1/2+1/3+1/4+1/5
  'harmonic(5)',
  '137/60',

  'harmonic(0)',
  '0',

  'harmonic(1)',
  '1',

  'harmonic(n)',
  'harmonic(n)',

  'totient(10)',
  '4',

  'totient(1)',
  '1',

  'totient(97)',
  '96',

  // 36 = 2^2*3^2: 36*(1/2)*(2/3)
  'totient(36)',
  '12',

  // 1024 = 146*7 + 2
  'powermod(2,10,7)',
  '2',

  // 3^3 = 27 = 1 mod 13, 200 = 3*66 + 2
  'powermod(3,200,13)',
  '9',

  // the inverse: 2*4 = 8 = 1 mod 7
  'powermod(2,-1,7)',
  '4',

  'powermod(2,-1,4)',
  'Stop: powermod: 2 has no inverse modulo 4',

  'nextprime(10)',
  '11',

  'nextprime(13)',
  '17',

  'nextprime(1)',
  '2',

  'primes(20)',
  '[2,3,5,7,11,13,17,19]',

  'primes(1)',
  '[]',

  // 415/93 = 4 + 1/(2 + 1/(6 + 1/7))
  'cfrac(415/93)',
  '[4,2,6,7]',

  'cfrac(7)',
  '[7]',

  'cfrac(float(pi),5)',
  '[3,7,15,1,292]',

  // sqrt(2) = [1; 2, 2, 2, ...]
  'cfrac(sqrt(2),4)',
  '[1,2,2,2]',
]);

// Ei and Ci have a logarithmic pole at 0, Ei(x) = log(abs(x))+gamma+x+...,
// gamma = -digamma(1); values checked by numerical integration
run_test([
  'Ei(0)',
  'Stop: divide by zero',

  'Ci(0)',
  'Stop: divide by zero',

  'limit(Ei(x),x,0)',
  '-inf',

  'limit(x*Ei(x),x,0)',
  '0',

  'limit(Ei(x)-log(x),x,0,right)',
  '-digamma(1)',

  'limit((Ci(x)-log(x)+digamma(1))/x^2,x,0,right)',
  '-1/4',

  'limit(cos(x)*log(x)-log(x)+x+3,x,0,right)',
  '3',

  // 0.693147, was 0
  'defint((exp(-x)-exp(-2*x))/x,x,0,inf)',
  'log(2)',

  // -0.577216, was -inf
  'defint(exp(-x)*log(x),x,0,inf)',
  'digamma(1)',

  // 0.422784
  'defint(x*exp(-x)*log(x),x,0,inf)',
  '1+digamma(1)',

  // -0.239812
  'defint(sin(x)*log(x),x,0,1)',
  'Ci(1)+digamma(1)',

  // 2.114502, was complex like the next two
  'defint((exp(x)-1)/x,x,-1,1)',
  '-Ei(-1)+Ei(1)',

  // odd integrand
  'defint((1-cos(x))/x,x,-1,1)',
  '0',

  // -0.607570
  'defint((1-cos(x))/x,x,-2,1)',
  '-Ci(1)+Ci(2)-log(2)',

  'defint(exp(x)/x,x,0,1)',
  'inf',

  // finite constants of any sign disappear beside inf, symbols do not
  'inf+Ei(1)+zeta(3)+digamma(1)',
  'inf',

  'inf+a',
  'a+inf',
]);

// x! = Gamma(x+1) and harmonic(x) = digamma(x+1)-digamma(1) between the
// integers, values from mpmath
run_value_test(
  [
    ['(1/2)!', 0.88622692545275801],
    ['(-3/2)!', -3.5449077018110321],
    ['(1/3)!', 0.89297951156924921],
    ['binomial(1/2,1/3)', 1.0697611917189898],
    ['harmonic(1/2)', 0.61370563888010938],
    ['harmonic(-5/2)', 1.280372305546776],
    ['harmonic(10001)', 9.7877060260453822],
    ['harmonic(10^20)', 46.628917524782447],
    ['harmonic(10^400)', 921.61125286251979],
    // t^(x+1/2) in Lanczos' formula was beyond a double: inf
    ['gamma(321/2)/(37244054830528196*10^267)', 1],
    ['digamma(13/2)', 1.7929113303999329],
  ],
  /Stop/,
  1e-12
);

run_test([
  '0.5!',
  '0.886227...',

  'float(harmonic(1/2),20)',
  '0.61370563888010938117',

  // pi^2/6*x
  'float(harmonic(1/10^30),20)',
  '1.6449340668482264365*10^(-30)',

  'harmonic(1000)-harmonic(999)',
  '1/1000',

  // the fraction would have thousands of digits
  'harmonic(10^20)',
  'harmonic(100000000000000000000)',

  // poles have no value
  'float(harmonic(-1))',
  'harmonic(-1.0)',
]);

// arguments beyond a double or far from 0: NaN, inf, a stack overflow or the
// time limit before. Values from mpmath
run_value_test(
  [
    ['arcsinh(-10^9)', -21.41641301750636],
    ['arcsinh(-10^400)', -921.7271843781782],
    ['arcsinh(1/10^20)*10^20', 1],
    ['zeta(-401/2)/(-2320000663352899*10^200)', 1],
    // Gamma(1-s) alone is beyond a double
    ['zeta(-481/2)/(-1549632656389566*10^262)', 1],
    ['zeta(-10^20)', 0],
    ['zeta(1000)', 1],
    ['zeta(10^400)', 1],
    ['gamma(343/2)/(9483367566824799*10^292)', 1],
    ['(10^400)!', Infinity],
    ['log((10^20)!)/10^21', 4.505170185988091],
    ['log(gamma(10^400))/10^402', 9.200340371976183],
  ],
  /Stop/,
  1e-12
);

run_test([
  'gamma(-10^20)',
  'Stop: divide by zero',

  // (2*n)!/(4^n*n!) for n = 2, the reflection formula for -5/2
  '[gamma(5/2),gamma(-5/2)]',
  '[3/4*pi^(1/2),-8/15*pi^(1/2)]',

  // was a recursion over every half-integer
  'gamma(10^5+1/2)/gamma(10^5+1/2)',
  '1',

  // the parity of a huge double is unknown
  'float(zeta(-10^20-1))',
  'zeta(-1.0*10^20)',

  // the gcd and the size estimate of a power took minutes
  '(10^5+1)!/(10^5)!',
  '100001',
]);

// 1/10^400 is 0 as a double and 10^400 is inf: each was put in first, and the
// result was divide by zero, Ci(0.0) or Si(inf). Values from mpmath
run_value_test(
  [
    ['cot(1/10^200)/10^200', 1],
    ['cot(-1/10^400)', -Infinity],
    ['gamma(-1/10^400)', -Infinity],
    ['Ci(1/10^400)', -920.45682153271674],
    ['Ei(-1/10^400)', -920.45682153271674],
    ['bessely(0,1/10^400)', -586.42228339865088],
    ['Si(-10^400)', -Math.PI / 2],
    ['fresnelc(10^400)', 0.5],
    ['lambertw(10^400)', 914.21597036265133],
    // sin below 10^(-10) was 0
    ['sin(1/10^20)*10^20', 1],
    ['10^5*harmonic(1/10^5)', 1.64492204638742613],
    ['10^5*harmonic(-1/10^5)', -1.64494608752549139],
    ['sin(10^15)', 0.8582727931702359],
  ],
  /Stop/,
  1e-12
);

run_test([
  'float(cot(1/10^400),20)',
  '1.0000000000000000000*10^400',

  'float(sin(1/10^20))',
  '1.0*10^(-20)',

  // the rounding error of pi is no value
  '[sin(3.141592653589793),cos(1.5707963267948966),tan(3.141592653589793)]',
  '[0.0,0.0,0.0]',

  '[lambertw(inf),harmonic(inf)]',
  '[inf,inf]',

  // stopped with divide by zero while the result was put in order
  'float(y*10^400)',
  'inf*y',

  'float(log(0))',
  '-inf',
]);

// Bernoulli numbers with B1 = -1/2, values from SymPy
run_test([
  '[bernoulli(0),bernoulli(1),bernoulli(2),bernoulli(3),bernoulli(4)]',
  '[1,-1/2,1/6,0,-1/30]',

  '[bernoulli(10),bernoulli(12),bernoulli(31)]',
  '[5/66,-691/2730,0]',

  'bernoulli(50)',
  '495057205241079648212477525/66',

  'bernoulli(4.0)',
  '-1/30',

  // sum(k^4, k=1..n) from Bernoulli numbers: 1+16+81+256 = 354
  'sum(binomial(5,j)*(-1)^j*bernoulli(j)*4^(5-j),j,0,4)/5',
  '354',

  '[bernoulli(n),bernoulli(-1),bernoulli(1/2)]',
  '[bernoulli(n),bernoulli(-1),bernoulli(1/2)]',

  'bernoulli()',
  'Stop: bernoulli: expected 1 argument, got 0',
]);

// ---- polygamma(n,x), the n-th derivative of digamma
run_test([
  'polygamma(0,x)',
  'digamma(x)',

  // 1 + 1/4 + 1/9 + ...
  'polygamma(1,1)',
  '1/6*pi^2',

  'polygamma(1,1/2)',
  '1/2*pi^2',

  'polygamma(2,1)',
  '-2*zeta(3)',

  // pi^4/15 - 6*(1+1/16+1/81+1/256)
  'polygamma(3,5)',
  '-22369/3456+1/15*pi^4',

  // pi^2/2 + 4 + 4/9
  'polygamma(1,-3/2)',
  '40/9+1/2*pi^2',

  'polygamma(1,-2)',
  'Stop: divide by zero',

  'polygamma(1,inf)',
  '0',

  'polygamma(n,x)',
  'polygamma(n,x)',

  'float(polygamma(1,1/3),30)',
  '10.0955971254270940817920040999',

  'float(polygamma(2,-7/3),30)',
  '47.6163478374350662277043569790',

  'd(digamma(x),x)',
  'polygamma(1,x)',

  'd(harmonic(2*x),x)',
  '2*polygamma(1,2*x+1)',

  'd(polygamma(2,x),x)',
  'polygamma(3,x)',

  'd(x!,x,2)',
  'x!*polygamma(1,x+1)+digamma(x+1)^2*x!',

  // zeta(2)*x-zeta(3)*x^2+zeta(4)*x^3
  'taylor(harmonic(x),x,3)',
  '1/90*pi^4*x^3-zeta(3)*x^2+1/6*pi^2*x',

  'taylor(polygamma(1,x),x,2,0)',
  '1/6*pi^2+1/x^2-2*zeta(3)*x+1/30*pi^4*x^2',

  'limit(x*polygamma(1,x),x,inf)',
  '1',

  // 1/x + 1/(2*x^2) + ...
  'limit(x^2*(polygamma(1,x)-1/x),x,inf)',
  '1/2',

  'limit(x^3*polygamma(2,x),x,0)',
  '-2',

  'limit(polygamma(1,x)*(x+1)^2,x,-1)',
  '1',

  // the user's own
  'polygamma(a,b)=a+b',
  '',

  'polygamma(1,2)',
  '3',

  'clear(polygamma)',
  '',
]);
run_value_test(
  [
    // mpmath
    ['polygamma(5,-7/3)', 88874.9756483710069],
    ['polygamma(1,-1000.3)', 15.0784145022459863],
    ['polygamma(10,2.5)', -156.229596593232995],
    ['polygamma(100,2.5)/10^117', -5.99877784494342],
  ],
  /Stop/,
  1e-12
);
