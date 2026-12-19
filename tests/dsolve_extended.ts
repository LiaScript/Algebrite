import { run_test } from '../test-harness';

// dsolve beyond tests/dsolve.ts: any number of initial or boundary
// conditions, Euler-Cauchy, exact and homogeneous equations, y'' = f(x,y').
// Every solution was substituted back into its equation (sympy, and
// numerically at three points) and every condition was checked; the pairs
// "simplify(residual) => 0" repeat that check inside Algebrite.

// conditions as further arguments, as a list, or both
run_test([
  "dsolve(d(y(x),x,2)+y(x),y(x),y(0)=1,y'(0)=0)",
  'cos(x)',

  "dsolve(d(y(x),x,2)+y(x),y(x),[y(0)=1,y'(0)=0])",
  'cos(x)',

  "dsolve(d(y(x),x,2)+y(x),y(x),[y(0)=1],y'(0)=0)",
  'cos(x)',

  // the derivative written out
  'dsolve(d(y(x),x,2)+y(x),y(x),y(0)=1,d(y(x),x)(0)=0)',
  'cos(x)',

  'dsolve(d(y(x),x,2)+y(x),y(x),y(0)=0,d(y(x),x)(0)=3)',
  '3*sin(x)',

  'dsolve(d(y(x),x)=y(x),y(x),y(0)=2)',
  '2*exp(x)',

  // symbolic values
  "dsolve(d(y(x),x,2)+y(x),y(x),y(0)=a,y'(0)=b)",
  'a*cos(x)+b*sin(x)',

  // a symbolic point
  'dsolve(d(y(x),x)=y(x),y(x),y(a)=1)',
  'exp(x-a)',

  "dsolve(d(y(x),x,2)=0,y(x),y(0)=0,y'(a)=1)",
  'x',

  // other names
  "dsolve(d(u(t),t,2)+4*u(t),u(t),u(0)=0,u'(0)=2)",
  'sin(2*t)',

  // with a forcing term: x - sin(x)
  "s=dsolve(d(y(x),x,2)+y(x)=x,y(x),y(0)=0,y'(0)=0)",
  '',

  's',
  'x-sin(x)',

  'simplify(d(s,x,2)+s-x)',
  '0',

  // third order, y''(0)
  "s3=dsolve(d(y(x),x,3)-d(y(x),x)=0,y(x),y(0)=0,y'(0)=1,y''(0)=0)",
  '',

  // sinh(x)
  's3',
  '1/2*exp(x)-1/2*exp(-x)',

  "dsolve(d(y(x),x,3)=0,y(x),y(0)=1,y'(0)=2,y''(0)=6)",
  '3*x^2+2*x+1',

  'dsolve(d(y(x),x,3)=0,y(x),y(0)=1,d(y(x),x,2)(0)=6)',
  '3*x^2+C1*x+1',
]);

// boundary conditions at two points
run_test([
  'dsolve(d(y(x),x,2)+y(x),y(x),y(0)=0,y(pi/2)=1)',
  'sin(x)',

  'dsolve(d(y(x),x,2)=0,y(x),y(0)=1,y(1)=3)',
  '2*x+1',

  // exp(x)/(e - 1/e) - exp(-x)/(e - 1/e)
  's=dsolve(d(y(x),x,2)-y(x),y(x),y(0)=0,y(1)=1)',
  '',

  'simplify(d(s,x,2)-s)',
  '0',

  'simplify(subst(0,x,s))',
  '0',

  'simplify(subst(1,x,s))',
  '1',

  "dsolve(d(y(x),x,2)+y(x),y(x),y'(0)=1,y(pi)=2)",
  '-2*cos(x)+sin(x)',
]);

// fewer conditions than the order: the other constants stay, from C1 on
run_test([
  'dsolve(d(y(x),x,2)+y(x),y(x),y(0)=1)',
  'C1*sin(x)+cos(x)',

  'dsolve(d(y(x),x,2)+y(x),y(x),[y(0)=1])',
  'C1*sin(x)+cos(x)',

  "dsolve(d(y(x),x,2)+y(x),y(x),y'(0)=2)",
  'C1*cos(x)+2*sin(x)',

  // C1 cos(x) + C2 sin(x) + C3 x cos(x) + C4 x sin(x) with y(0)=0, y'(0)=0
  "s=dsolve(d(y(x),x,4)+2*d(y(x),x,2)+y(x)=0,y(x),y(0)=0,y'(0)=0)",
  '',

  'simplify(d(s,x,4)+2*d(s,x,2)+s)',
  '0',

  'subst(0,x,s)',
  '0',

  'subst(0,x,d(s,x))',
  '0',

  // C1 = 0 and C2 = -C3; what is left of C3 and C4 is now C1 and C2
  's',
  'C1*x*cos(x)-C1*sin(x)+C2*x*sin(x)',

  // a condition that says nothing new
  'dsolve(d(y(x),x,2)+y(x),y(x),y(0)=0,y(pi)=0)',
  'C1*sin(x)',

  "dsolve(d(y(x),x,2)+y(x),y(x),y(0)=1,y'(0)=0,y(pi)=-1)",
  'cos(x)',

  'dsolve(d(y(x),x)=y(x),y(x),y(0)=1,y(1)=exp(1))',
  'exp(x)',
]);

// conditions nothing satisfies, conditions dsolve can't read
run_test([
  'dsolve(d(y(x),x,2)+y(x),y(x),y(0)=0,y(pi)=1)',
  'Stop: dsolve: no solution satisfies the conditions',

  "dsolve(d(y(x),x,2)+y(x),y(x),y(0)=1,y'(0)=0,y(pi)=1)",
  'Stop: dsolve: no solution satisfies the conditions',

  'dsolve(d(y(x),x)=y(x),y(x),y(0)=1,y(1)=1)',
  'Stop: dsolve: no solution satisfies the conditions',

  'dsolve(d(y(x),x)=x/y(x),y(x),y(0)=1,y(1)=1)',
  'Stop: dsolve: a first-order equation takes one initial condition y(x0)=y0',

  'dsolve(d(y(x),x,2)+y(x),y(x),z(0)=1)',
  "Stop: dsolve: conditions must look like y(0)=1, y'(0)=1 or d(y(x),x,2)(0)=1",

  'dsolve(d(y(x),x,2)+y(x),y(x),y(0))',
  "Stop: dsolve: conditions must look like y(0)=1, y'(0)=1 or d(y(x),x,2)(0)=1",

  'dsolve(d(y(x),x,2)+y(x),y(x),y(0)+y(1)=1)',
  "Stop: dsolve: conditions must look like y(0)=1, y'(0)=1 or d(y(x),x,2)(0)=1",

  'dsolve(d(y(x),x,2)+y(x))',
  'Stop: dsolve: 2nd argument must be a function call like y(x)',
]);

// Euler-Cauchy a x^2 y'' + b x y' + c y = 0: x^r for the roots r of
// a r (r-1) + b r + c. The solutions are written with log(x), real for
// x > 0; they solve the equation for x < 0 too, there with the complex
// log(x) = log(-x) + i pi. The residual checks below hold for every x.
run_test([
  // distinct real roots
  'dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-y(x),y(x))',
  'C1/x+C2*x',

  'dsolve(x^2*d(y(x),x,2)-2*y(x)=0,y(x))',
  'C1/x+C2*x^2',

  // double root
  's=dsolve(x^2*d(y(x),x,2)-x*d(y(x),x)+y(x),y(x))',
  '',

  's',
  'C1*x+C2*x*log(x)',

  'simplify(x^2*d(s,x,2)-x*d(s,x)+s)',
  '0',

  // complex roots -1 +- 2i
  's=dsolve(x^2*d(y(x),x,2)+3*x*d(y(x),x)+5*y(x),y(x))',
  '',

  's',
  'C1*cos(2*log(x))/x+C2*sin(2*log(x))/x',

  'simplify(x^2*d(s,x,2)+3*x*d(s,x)+5*s)',
  '0',

  'dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)+y(x),y(x))',
  'C1*cos(log(x))+C2*sin(log(x))',

  // irrational roots +- 2^(1/2)
  's=dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-2*y(x),y(x))',
  '',

  'simplify(x^2*d(s,x,2)+x*d(s,x)-2*s)',
  '0',

  's',
  'C1/(x^(2^(1/2)))+C2*x^(2^(1/2))',

  // divided by x^2, multiplied by a constant
  'dsolve(d(y(x),x,2)+d(y(x),x)/x-y(x)/x^2=0,y(x))',
  'C1/x+C2*x',

  'dsolve(3*x^2*d(y(x),x,2)=6*y(x),y(x))',
  'C1/x+C2*x^2',

  // x y'' + y' = 0
  'dsolve(x*d(y(x),x,2)+d(y(x),x)=0,y(x))',
  'C1+C2*log(x)',

  // other names
  'dsolve(t^2*d(u(t),t,2)+t*d(u(t),t)-4*u(t),u(t))',
  'C1/(t^2)+C2*t^2',

  // third order, (r-1)^3
  's=dsolve(x^3*d(y(x),x,3)+x*d(y(x),x)-y(x),y(x))',
  '',

  's',
  'C1*x+C2*x*log(x)+C3*x*log(x)^2',

  'simplify(x^3*d(s,x,3)+x*d(s,x)-s)',
  '0',
]);

// Euler-Cauchy with a right side, conditions, parameters
run_test([
  's=dsolve(x^2*d(y(x),x,2)-2*y(x)=x^3,y(x))',
  '',

  's',
  'C1/x+C2*x^2+1/4*x^3',

  'simplify(x^2*d(s,x,2)-2*s-x^3)',
  '0',

  // the right side solves the homogeneous equation
  's=dsolve(x^2*d(y(x),x,2)-2*y(x)=x^2,y(x))',
  '',

  's',
  'C1/x+C2*x^2+1/3*x^2*log(x)',

  'simplify(x^2*d(s,x,2)-2*s-x^2)',
  '0',

  's=dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-y(x)=log(x),y(x))',
  '',

  's',
  'C1/x+C2*x-log(x)',

  'simplify(x^2*d(s,x,2)+x*d(s,x)-s-log(x))',
  '0',

  // y(1) = 2, y'(1) = 0
  "dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-y(x),y(x),y(1)=2,y'(1)=0)",
  'x+1/x',

  // boundary values
  'dsolve(x^2*d(y(x),x,2)-2*y(x)=0,y(x),y(1)=1,y(2)=4)',
  'x^2',

  'dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)+y(x),y(x),y(1)=1)',
  'C1*sin(log(x))+cos(log(x))',

  'assume(a,positive)',
  '',

  'dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-a^2*y(x),y(x))',
  'C1*x^a+C2/(x^a)',

  'dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)+a^2*y(x),y(x))',
  'C1*cos(a*log(x))+C2*sin(a*log(x))',
]);

// second order, a right side laplace can't transform: variation of
// parameters, yp = -y1 integral(y2 g/W) + y2 integral(y1 g/W)
run_test([
  's=dsolve(d(y(x),x,2)+y(x)=1/cos(x),y(x))',
  '',

  's',
  'C1*cos(x)+C2*sin(x)+x*sin(x)+cos(x)*log(abs(cos(x)))',

  'simplify(d(s,x,2)+s-1/cos(x))',
  '0',

  // x exp(x) log(x) - x exp(x), the second term goes into C2
  's=dsolve(d(y(x),x,2)-2*d(y(x),x)+y(x)=exp(x)/x,y(x))',
  '',

  's',
  'C1*exp(x)+C2*x*exp(x)+x*exp(x)*log(abs(x))',

  'simplify(d(s,x,2)-2*d(s,x)+s-exp(x)/x)',
  '0',

  // leading coefficient 2
  'dsolve(2*d(y(x),x,2)+2*y(x)=2/cos(x),y(x))',
  'C1*cos(x)+C2*sin(x)+x*sin(x)+cos(x)*log(abs(cos(x)))',

  "s=dsolve(d(y(x),x,2)+y(x)=1/cos(x),y(x),y(0)=1,y'(0)=0)",
  '',

  's',
  'cos(x)+x*sin(x)+cos(x)*log(abs(cos(x)))',

  // Euler-Cauchy, in t = log(x): y'' - y = exp(t)/(1+exp(t))
  's=dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-y(x)=x/(1+x),y(x))',
  '',

  'simplify(x^2*d(s,x,2)+x*d(s,x)-s-x/(1+x))',
  '0',

  // sine and cosine integral
  's=dsolve(d(y(x),x,2)+y(x)=1/x,y(x))',
  '',

  's',
  'C1*cos(x)+C2*sin(x)+Ci(x)*sin(x)-Si(x)*cos(x)',

  'simplify(d(s,x,2)+s-1/x)',
  '0',

  // variation of parameters needs the integral of sin(x)*tan(x), found since
  // the integration package; -cos(x)*log|1/cos(x)+tan(x)| is the textbook
  // particular solution, and log|tan(x/2+pi/4)| = log|1/cos(x)+tan(x)|; dsolve
  // drops the abs inside logs
  'dsolve(d(y(x),x,2)+y(x)=tan(x),y(x))',
  'C1*cos(x)+C2*sin(x)-cos(x)*log(abs(tan(1/2*x+1/4*pi)))',

  'dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-y(x)=sin(x),y(x))',
  'Stop: dsolve: no particular solution for the right side sin(x)',

  // the same equation twice leaves y(t) free
  "dsolve([x'(t)=y(t),x'(t)=y(t)],[x(t),y(t)])",
  'Stop: dsolve: system has no unique solution',

  // a condition where the solution has no value
  'dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-y(x),y(x),y(0)=1)',
  'Stop: dsolve: the solution C1/x+C2*x has no value at x = 0',
]);

// float coefficients: roots +- 0.5
run_test([
  's=dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-0.25*y(x),y(x))',
  '',

  's',
  '1.0*C1/(x^0.5)+1.0*C2*x^0.5',

  'abs(float(subst(1,C2,subst(1,C1,subst(2,x,x^2*d(s,x,2)+x*d(s,x)-0.25*s)))))<10^(-12)',
  '1',

  // 2^0.5 + 2^(-0.5)
  'float(subst(1,C2,subst(1,C1,subst(2,x,s))))',
  '2.121320...',
]);

// exact equations M + N y' = 0 with dM/dy = dN/dx: Psi(x,y) = C1 with
// dPsi/dx = M, dPsi/dy = N
run_test([
  // x^2 y + x + y^2 = C1
  's=dsolve(2*x*y(x)+1+(x^2+2*y(x))*d(y(x),x)=0,y(x))',
  '',

  's',
  '[-1/2*x^2-1/2*(4*C1-4*x+x^4)^(1/2),-1/2*x^2+1/2*(4*C1-4*x+x^4)^(1/2)]',

  'simplify(2*x*s[1]+1+(x^2+2*s[1])*d(s[1],x))',
  '0',

  'simplify(2*x*s[2]+1+(x^2+2*s[2])*d(s[2],x))',
  '0',

  'simplify(x^2*s[1]+x+s[1]^2)',
  'C1',

  'simplify(x^2*s[2]+x+s[2]^2)',
  'C1',

  // solved for y'
  's=dsolve(d(y(x),x)=-(2*x*y(x)+1)/(x^2+2*y(x)),y(x))',
  '',

  'simplify(x^2*s[1]+x+s[1]^2)',
  'C1',

  // the initial value picks the branch and C1 = 1
  's=dsolve(2*x*y(x)+1+(x^2+2*y(x))*d(y(x),x)=0,y(x),y(0)=1)',
  '',

  's',
  '-1/2*x^2+1/2*(x^4-4*x+4)^(1/2)',

  'subst(0,x,s)',
  '1',

  'simplify(2*x*s+1+(x^2+2*s)*d(s,x))',
  '0',

  // y^2 + y sin(x) = C1
  's=dsolve(y(x)*cos(x)+(2*y(x)+sin(x))*d(y(x),x)=0,y(x))',
  '',

  'simplify(s[1]^2+s[1]*sin(x))',
  'C1',

  'simplify(s[2]^2+s[2]*sin(x))',
  'C1',

  // other names: t^2 u + t + u^2 = C1
  's=dsolve(2*t*u(t)+1+(t^2+2*u(t))*d(u(t),t)=0,u(t))',
  '',

  'simplify(t^2*s[2]+t+s[2]^2)',
  'C1',

  // y = C1/s-W, W*exp(W) = x^2/s*exp(C1/s) with s = sin(x)-1
  'dsolve(y(x)*cos(x)+2*x*exp(y(x))+(sin(x)+x^2*exp(y(x))-1)*d(y(x),x)=0,y(x))',
  'C1/(-1+sin(x))-lambertw(x^2*exp(C1/(-1+sin(x)))/(-1+sin(x)))',
]);

// homogeneous equations y' = F(y/x): y = v x gives the separable
// x v' = F(v) - v
run_test([
  // x v' = v^2 + 1
  's=dsolve(d(y(x),x)=(y(x)^2+x*y(x)+x^2)/x^2,y(x))',
  '',

  's',
  'x*tan(C1+log(x))',

  'simplify(d(s,x)-(s^2+x*s+x^2)/x^2)',
  '0',

  's=dsolve(d(y(x),x)=(y(x)^2+x*y(x)+x^2)/x^2,y(x),y(1)=0)',
  '',

  's',
  'x*tan(log(x))',

  // y(1) = 1: arctan(1) = pi/4
  'dsolve(x^2*d(y(x),x)=y(x)^2+x*y(x)+x^2,y(x),y(1)=1)',
  'x*tan(1/4*pi+log(x))',

  'dsolve(d(u(t),t)=(u(t)^2+t*u(t)+t^2)/t^2,u(t))',
  't*tan(C1+log(t))',

  // x v' = exp(v): -exp(-v) = log(x) + C1
  'dsolve(d(y(x),x)=exp(y(x)/x)+y(x)/x,y(x))',
  'x*log(-1/(C1+log(x)))',

  // x v' = -(v^2+1)/(v+1): (x^2 + y^2) exp(2 arctan(y/x)) = C1
  'dsolve(d(y(x),x)=(y(x)-x)/(y(x)+x),y(x))',
  'Stop: dsolve: can only give the implicit solution x^2*exp(2*arctan(y(x)/x))+exp(2*arctan(y(x)/x))*y(x)^2 = C1',
]);

// y'' = f(x, y'): first order in p = y', then y = integral(p) + C2
run_test([
  's=dsolve((1+x^2)*d(y(x),x,2)+2*x*d(y(x),x)=0,y(x))',
  '',

  's',
  'C2+C1*arctan(x)',

  'simplify((1+x^2)*d(s,x,2)+2*x*d(s,x))',
  '0',

  "dsolve((1+x^2)*d(y(x),x,2)+2*x*d(y(x),x)=0,y(x),y(0)=1,y'(0)=2)",
  '1+2*arctan(x)',

  // p' = p^2
  's=dsolve(d(y(x),x,2)=d(y(x),x)^2,y(x))',
  '',

  'simplify(d(s,x,2)-d(s,x)^2)',
  '0',

  's',
  'C2-log(x+C1)',

  // p' = 1 + p^2: p = tan(x + C1)
  's=dsolve(d(y(x),x,2)=1+d(y(x),x)^2,y(x))',
  '',

  's',
  'C2-log(cos(x+C1))',

  'simplify(d(s,x,2)-1-d(s,x)^2)',
  '0',

  // y = -log(x+1)
  "s=dsolve(d(y(x),x,2)=d(y(x),x)^2,y(x),y(0)=0,y'(0)=-1)",
  '',

  'subst(0,x,s)',
  '0',

  'subst(0,x,d(s,x))',
  '-1',

  'simplify(d(s,x,2)-d(s,x)^2)',
  '0',

  's',
  '-log(x+1)',

  // third order without y and y': q' = q^2 for q = y'', integrated twice
  's=dsolve(d(y(x),x,3)=d(y(x),x,2)^2,y(x))',
  '',

  's',
  'C3+x-C1*log(x+C1)+C2*x-x*log(x+C1)',

  'simplify(d(s,x,3)-d(s,x,2)^2)',
  '0',

  // a constant inside tan: tan(C1) = 1, y = -log(cos(x+pi/4)) - log(2)/2
  "s=dsolve(d(y(x),x,2)=1+d(y(x),x)^2,y(x),y(0)=0,y'(0)=1)",
  '',

  's',
  '-1/2*log(2)-log(cos(x+1/4*pi))',

  'simplify(d(s,x,2)-1-d(s,x)^2)',
  '0',

  'simplify(subst(0,x,s))',
  '0',

  'simplify(subst(0,x,d(s,x)))',
  '1',
]);

// what stays unsupported says so
run_test([
  // x and y both, nonlinear
  'dsolve(d(y(x),x,2)=x*y(x)*d(y(x),x),y(x))',
  "Stop: dsolve: unsupported equation. Supported: first order separable, linear, Bernoulli, homogeneous y'=F((y-b)/(x-a)), y'=F(a*x+b*y), exact, also with an integrating factor in x or in y, Riccati, Clairaut; linear with constant coefficients; Euler-Cauchy, also in (x-x0); order 2 with a solution exp(k*x)*polynomial or Bessel functions; y''=f(x,y'), y''=f(y,y')",

  // Bessel functions of order 1/2*i*3^(1/2)
  'dsolve(x^2*d(y(x),x,2)+x^2*d(y(x),x)+y(x)=0,y(x))',
  "Stop: dsolve: unsupported equation. Supported: first order separable, linear, Bernoulli, homogeneous y'=F((y-b)/(x-a)), y'=F(a*x+b*y), exact, also with an integrating factor in x or in y, Riccati, Clairaut; linear with constant coefficients; Euler-Cauchy, also in (x-x0); order 2 with a solution exp(k*x)*polynomial or Bessel functions; y''=f(x,y'), y''=f(y,y')",
]);

// the new classes in the form of the textbooks; tests/check_dsolve.ts puts
// more of them into the equation
run_test([
  // Clairaut: lines and envelope
  'dsolve(y(x)=x*d(y(x),x)+d(y(x),x)^2,y(x))',
  '[C1*x+C1^2,-1/4*x^2]',

  'dsolve((y(x)-x*d(y(x),x))^2=1+d(y(x),x)^2,y(x))',
  '[C1*x-(1+C1^2)^(1/2),C1*x+(1+C1^2)^(1/2),-(1-x^2)^(1/2),(1-x^2)^(1/2)]',

  // y = x f(y') + g(y')
  'dsolve(y(x)=2*x*d(y(x),x)+d(y(x),x)^2,y(x))',
  "Stop: dsolve: can only give the parametric solution x = -2/3*p+C1/(p^2), y = (6*C1-p^3)/(3*p) with p = y'",

  // factor y: x y^2 - 3 e^y y^2 + e^y y^3 + 6 y e^y - 6 e^y has the
  // derivatives y^2 and 2 x y + y^3 e^y
  'dsolve(y(x)+(2*x+y(x)^2*exp(y(x)))*d(y(x),x)=0,y(x))',
  'Stop: dsolve: can only give the implicit solution -6*exp(y(x))+x*y(x)^2-3*exp(y(x))*y(x)^2+exp(y(x))*y(x)^3+6*exp(y(x))*y(x) = C1',

  // Legendre: P2 and Q2
  'dsolve((1-x^2)*d(y(x),x,2)-2*x*d(y(x),x)+6*y(x)=0,y(x))',
  '-C1+3*C1*x^2-3*C2*x-C2*arctanh(x)+3*C2*x^2*arctanh(x)',

  // with a right side y = x/4
  'dsolve((1-x^2)*d(y(x),x,2)-2*x*d(y(x),x)+6*y(x)=x,y(x))',
  '-C1+1/4*x+3*C1*x^2-3*C2*x-C2*arctanh(x)+3*C2*x^2*arctanh(x)',

  // Hermite and the oscillator exp(-x^2/2): -i*erf(i*x) is real
  'dsolve(d(y(x),x,2)-2*x*d(y(x),x)+4*y(x)=0,y(x))',
  '-C1+2*C1*x^2-C2*x*exp(x^2)+1/2*i*C2*pi^(1/2)*erf(i*x)-i*C2*pi^(1/2)*x^2*erf(i*x)',

  'dsolve(d(y(x),x,2)+(3-x^2)*y(x)=0,y(x))',
  'C1*x*exp(-1/2*x^2)-1/2*C2*exp(1/2*x^2)-1/2*i*C2*pi^(1/2)*x*exp(-1/2*x^2)*erf(i*x)',

  'dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)+(x^2-n^2)*y(x)=0,y(x))',
  'C1*besselj(n,x)+C2*bessely(n,x)',

  'dsolve(x*d(y(x),x,2)+y(x)=0,y(x))',
  'C1*x^(1/2)*besselj(1,2*x^(1/2))+C2*x^(1/2)*bessely(1,2*x^(1/2))',

  // Airy
  'dsolve(d(y(x),x,2)=x*y(x),y(x))',
  'C1*x^(1/2)*besseli(1/3,2/3*x^(3/2))+C2*x^(1/2)*besseli(-1/3,2/3*x^(3/2))',

  // J(-n) = (-1)^n J(n) holds for whole n only
  'besselj(-2/3,x)',
  'besselj(-2/3,x)',

  'besselj(-3,x)',
  '-besselj(3,x)',

  'bessely(-1/3,x)',
  'bessely(-1/3,x)',
]);

// the classes of tests/dsolve.ts keep their results
run_test([
  // linear, not taken as homogeneous
  'dsolve(d(y(x),x)-(x+y(x))/x,y(x))',
  'C1*x+x*log(x)',

  // Bernoulli, not taken as homogeneous
  'dsolve(d(y(x),x)=(x^2+y(x)^2)/(x*y(x)),y(x))',
  '[-(C1*x^2+2*x^2*log(x))^(1/2),(C1*x^2+2*x^2*log(x))^(1/2)]',

  // separable and exact
  'dsolve(x+y(x)*d(y(x),x)=0,y(x))',
  '[-(-2*C1-x^2)^(1/2),(-2*C1-x^2)^(1/2)]',

  'dsolve(x*d(y(x),x)=2*y(x),y(x))',
  'C1*x^2',

  'dsolve(d(y(x),x,2)+3*d(y(x),x)+2*y(x)=0,y(x))',
  'C1*exp(-2*x)+C2*exp(-x)',

  'dsolve(d(y(x),x,2)=0,y(x))',
  'C2*x+C1',

  'dsolve(d(y(x),x)=exp(y(x))*x,y(x))',
  'log(2)+log(1/(-x^2-2*C1))',

  'dsolve(d(y(x),x)=0.5*y(x),y(x))',
  '1.0*C1*exp(0.5*x)',

  // y is still undefined
  'y(2)',
  'y(2)',
]);

// first-order linear systems with constant coefficients, by laplace
// transform: the constants are the values at 0, C1 = x(0), C2 = y(0)
run_test([
  // a rotation
  'dsolve([d(x(t),t)=y(t),d(y(t),t)=-x(t)],[x(t),y(t)])',
  '[C1*cos(t)+C2*sin(t),-C1*sin(t)+C2*cos(t)]',

  'dsolve([d(x(t),t)=y(t),d(y(t),t)=-x(t)],[x(t),y(t)],x(0)=1,y(0)=0)',
  '[cos(t),-sin(t)]',

  // a condition elsewhere, one constant stays
  'dsolve([d(x(t),t)=y(t),d(y(t),t)=-x(t)],[x(t),y(t)],x(pi/2)=1)',
  '[C1*cos(t)+sin(t),-C1*sin(t)+cos(t)]',

  "dsolve([d(x(t),t)=y(t),d(y(t),t)=-x(t)],[x(t),y(t)],x(0)=0,x'(0)=2)",
  '[2*sin(t),2*cos(t)]',

  // expressions instead of equations, other names
  'dsolve([d(u(x),x)-v(x),d(v(x),x)+u(x)],[u(x),v(x)],[u(0)=1,v(0)=0])',
  '[cos(x),-sin(x)]',

  // real eigenvalues 4 and -1
  's=dsolve([d(x(t),t)=x(t)+2*y(t),d(y(t),t)=3*x(t)+2*y(t)],[x(t),y(t)])',
  '',

  'simplify(d(s[1],t)-s[1]-2*s[2])',
  '0',

  'simplify(d(s[2],t)-3*s[1]-2*s[2])',
  '0',

  'simplify(subst(0,t,s))',
  '[C1,C2]',

  // x = exp(4t) + exp(-t), y = 3/2 exp(4t) - exp(-t)
  'dsolve([d(x(t),t)=x(t)+2*y(t),d(y(t),t)=3*x(t)+2*y(t)],[x(t),y(t)],x(0)=2,y(0)=1/2)',
  '[exp(-t)*(1+exp(5*t)),1/2*exp(-t)*(-2+3*exp(5*t))]',

  // a double eigenvalue without a second eigenvector
  'dsolve([d(x(t),t)=x(t)+y(t),d(y(t),t)=y(t)],[x(t),y(t)])',
  '[C1*exp(t)+C2*t*exp(t),C2*exp(t)]',

  // complex eigenvalues 1 +- 2i
  's=dsolve([d(x(t),t)=x(t)-2*y(t),d(y(t),t)=2*x(t)+y(t)],[x(t),y(t)])',
  '',

  's',
  '[C1*exp(t)*cos(2*t)-C2*exp(t)*sin(2*t),C1*exp(t)*sin(2*t)+C2*exp(t)*cos(2*t)]',

  // with right sides
  's=dsolve([d(x(t),t)=y(t)+1,d(y(t),t)=-x(t)+t],[x(t),y(t)],x(0)=0,y(0)=0)',
  '',

  'simplify(d(s[1],t)-s[2]-1)',
  '0',

  'simplify(d(s[2],t)+s[1]-t)',
  '0',

  's',
  '[t,0]',

  // the derivatives coupled: x' = (x+y)/2, y' = (x-y)/2
  's=dsolve([d(x(t),t)+d(y(t),t)=x(t),d(x(t),t)-d(y(t),t)=y(t)],[x(t),y(t)])',
  '',

  'simplify(d(s[1],t)+d(s[2],t)-s[1])',
  '0',

  'simplify(d(s[1],t)-d(s[2],t)-s[2])',
  '0',

  'simplify(subst(0,t,s))',
  '[C1,C2]',

  // three functions, a triangular matrix
  's=dsolve([d(x(t),t)=x(t),d(y(t),t)=x(t)+2*y(t),d(z(t),t)=y(t)+3*z(t)],[x(t),y(t),z(t)])',
  '',

  'simplify(d(s[2],t)-s[1]-2*s[2])',
  '0',

  'simplify(d(s[3],t)-s[2]-3*s[3])',
  '0',

  's[1]',
  'C1*exp(t)',

  'simplify(subst(0,t,s))',
  '[C1,C2,C3]',
]);

run_test([
  'dsolve([d(x(t),t)=x(t)*y(t),d(y(t),t)=-x(t)],[x(t),y(t)])',
  'Stop: dsolve: only first-order linear systems with constant coefficients are supported',

  'dsolve([d(x(t),t)=t*y(t),d(y(t),t)=-x(t)],[x(t),y(t)])',
  'Stop: dsolve: only first-order linear systems with constant coefficients are supported',

  'dsolve([d(x(t),t,2)=y(t),d(y(t),t)=-x(t)],[x(t),y(t)])',
  'Stop: dsolve: only first-order linear systems with constant coefficients are supported',

  // decimal coefficients; x' = 0.5*(-C1*sin(0.5*t)+C2*cos(0.5*t)) = 0.5*y
  'dsolve([d(x(t),t)=0.5*y(t),d(y(t),t)=-0.5*x(t)],[x(t),y(t)])',
  '[1.0*C1*cos(0.5*t)+1.0*C2*sin(0.5*t),-C1*sin(0.5*t)+1.0*C2*cos(0.5*t)]',

  'dsolve([d(x(t),t)=1/2*y(t),d(y(t),t)=-1/2*x(t)],[x(t),y(t)],x(0)=1,y(0)=0)',
  '[cos(1/2*t),-sin(1/2*t)]',

  // a parameter of unknown sign: a sin(t abs(a))/abs(a) is sin(a t)
  'dsolve([d(x(t),t)=a*y(t),d(y(t),t)=-a*x(t)],[x(t),y(t)],x(0)=1,y(0)=0)',
  '[cos(t*abs(a)),-a*sin(t*abs(a))/abs(a)]',

  'assume(a,positive)',
  '',

  'dsolve([d(x(t),t)=a*y(t),d(y(t),t)=-a*x(t)],[x(t),y(t)],x(0)=1,y(0)=0)',
  '[cos(a*t),-sin(a*t)]',

  'dsolve([d(x(t),t)=y(t)],[x(t),y(t)])',
  'Stop: dsolve: a system takes as many equations as functions like x(t), y(t) of one variable',

  'dsolve([d(x(t),t)=y(u),d(y(u),u)=-x(t)],[x(t),y(u)])',
  'Stop: dsolve: a system takes as many equations as functions like x(t), y(t) of one variable',

  // more equations than functions
  'dsolve([d(x(t),t)=x(t),d(x(t),t)=y(t),d(y(t),t)=x(t)],[x(t),y(t)])',
  'Stop: dsolve: a system takes as many equations as functions like x(t), y(t) of one variable',

  'dsolve([d(x(t),t)=y(t),d(y(t),t)=-x(t)],[x(t),y(t)],z(0)=1)',
  "Stop: dsolve: conditions must look like y(0)=1, y'(0)=1 or d(y(x),x,2)(0)=1",

  'dsolve([d(x(t),t)=y(t),d(y(t),t)=-x(t)],[x(t),y(t)],x(0)=0,x(pi)=1)',
  'Stop: dsolve: no solution satisfies the conditions',
]);

// variation of parameters of any order, Riccati, shifted Euler-Cauchy and
// y'' = f(y, y'): every general solution substituted back into its equation
run_test([
  // the laplace transform of sec is not known: basis 1, cos(x), sin(x)
  's=dsolve(d(y(x),x,3)+d(y(x),x)=sec(x),y(x))',
  '',

  // yp = log(sec(x)+tan(x)) - x cos(x) + sin(x) log(cos(x)), as in the
  // textbooks; simplify does not see that the residual is 0, the digits do
  's',
  'C1+C2*cos(x)+C3*sin(x)+log(abs(tan(1/2*x+1/4*pi)))-x*cos(x)+log(abs(cos(x)))*sin(x)',

  'abs(float(eval(d(s,x,3)+d(s,x)-sec(x),x,0.3)))<10^(-10)',
  '1',

  'abs(float(eval(d(s,x,3)+d(s,x)-sec(x),x,-1.1)))<10^(-10)',
  '1',

  // z = x+1: z^2 y'' - 3 z y' + 4 y, r^2-4r+4, y = (C1 + C2 log(x+1)) (x+1)^2
  's=dsolve((x+1)^2*d(y(x),x,2)-3*(x+1)*d(y(x),x)+4*y(x)=0,y(x))',
  '',

  'simplify((x+1)^2*d(s,x,2)-3*(x+1)*d(s,x)+4*s)',
  '0',

  // (x+1)^2
  'dsolve((x+1)^2*d(y(x),x,2)-3*(x+1)*d(y(x),x)+4*y(x)=0,y(x),y(0)=1,y\'(0)=2)',
  'x^2+2*x+1',

  // (2x-1)^2 y'' + 2(2x-1) y' - 4 y: z = x-1/2, 4z^2 y'' + 4z y' - 4y, r^2 = 1
  's=dsolve((2*x-1)^2*d(y(x),x,2)+2*(2*x-1)*d(y(x),x)-4*y(x)=0,y(x))',
  '',

  'simplify((2*x-1)^2*d(s,x,2)+2*(2*x-1)*d(s,x)-4*s)',
  '0',

  // Riccati: y = -u'/u with u'' - 2u/x^2 = 0, u = C1 x^2 + 1/x
  's=dsolve(d(y(x),x)=y(x)^2-2/x^2,y(x))',
  '',

  'simplify(d(s,x)-s^2+2/x^2)',
  '0',

  // C1 = 0: y' = -1/x^2 = 1/x^2 - 2/x^2
  'dsolve(d(y(x),x)=y(x)^2-2/x^2,y(x),y(1)=1)',
  '1/x',

  // y'' = f(y, y'): p = y' as a function of y, p dp/dy = p^2/y, p = C y
  's=dsolve(y(x)*d(y(x),x,2)=d(y(x),x)^2,y(x))',
  '',

  'simplify(s*d(s,x,2)-d(s,x)^2)',
  '0',

  'dsolve(y(x)*d(y(x),x,2)=d(y(x),x)^2,y(x),y(0)=1,d(y(x),x)(0)=2)',
  'exp(2*x)',

  // p dp/dy = y p: p = y^2/2 + C
  's=dsolve(d(y(x),x,2)=y(x)*d(y(x),x),y(x))',
  '',

  'simplify(d(s,x,2)-s*d(s,x))',
  '0',

  // right sides with jumps and impulses, see also tests/check_dsolve.ts:
  // the RC circuit switched on at t = 1, heaviside(t-1)*(1-exp(1-t))
  'dsolve(d(y(t),t)+y(t)=heaviside(t-1),y(t),y(0)=0)',
  '1/2*(1-exp(-t+1)+sgn(t-1)-exp(-t+1)*sgn(t-1))',

  'dsolve(d(y(t),t)=y(t)*heaviside(t-1),y(t),y(0)=1)',
  'exp(-1/2+1/2*t+1/2*abs(-t+1))',

  // laplace only sees t >= 0
  "dsolve(d(y(t),t,2)+y(t)=abs(t),y(t),y(0)=0,y'(0)=0)",
  '(t-sin(t))*sgn(t)',

  // y'(0) is the value before the impulse
  "dsolve(d(y(t),t,2)+y(t)=dirac(t),y(t),y(0)=0,y'(0)=0)",
  '1/2*(1+sgn(t))*sin(t)',

  'dsolve([d(x(t),t)=-x(t)+dirac(t),d(y(t),t)=x(t)],[x(t),y(t)],x(0)=0,y(0)=0)',
  '[1/2*exp(-t)*(1+sgn(t)),1/2*(1-exp(-t)+sgn(t)-exp(-t)*sgn(t))]',

  'assume(a,positive)',
  '',

  "dsolve(d(y(t),t,2)+y(t)=heaviside(t-a),y(t),y(0)=0,y'(0)=0)",
  '1/2*(1-cos(-t+a)+sgn(t-a)-cos(-t+a)*sgn(t-a))',

  'dsolve([d(x(t),t)=-x(t)+heaviside(t+a),d(y(t),t)=x(t)],[x(t),y(t)],x(0)=0,y(0)=0)',
  'Stop: dsolve: the position of a jump before t = 0 must be a number',

  // a rectified sine: resonance with its second harmonic
  "dsolve(d(y(x),x,2)+4*y(x)=abs(sin(x)),y(x),y(0)=0,y'(0)=0)",
  '1/6*(-sin(2*x)-2*floor(x/pi)*sin(2*x)+2*(-1)^(floor(x/pi))*sin(x))',
]);
