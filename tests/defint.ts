import { run_test } from '../test-harness';

run_test([
  'defint(x^2,y,0,sqrt(1-x^2),x,-1,1)',
  '1/8*pi',

  // from the eigenmath manual

  'z=2',
  '',

  'P=[x,y,z]',
  '',

  'a=abs(cross(d(P,x),d(P,y)))',
  '',

  'defint(a,y,-sqrt(1-x^2),sqrt(1-x^2),x,-1,1)',
  'pi',

  // from the eigenmath manual

  'z=x^2+2y',
  '',

  'P=[x,y,z]',
  '',

  'a=abs(cross(d(P,x),d(P,y)))',
  '',

  'defint(a,x,0,1,y,0,1)',
  '3/2+5/8*log(5)',

  // from the eigenmath manual

  'x=u*cos(v)',
  '',

  'y=u*sin(v)',
  '',

  'z=v',
  '',

  'S=[x,y,z]',
  '',

  'a=abs(cross(d(S,u),d(S,v)))',
  '',

  'defint(a,u,0,1,v,0,3pi)',
  '3/2*pi*log(1+2^(1/2))+3*pi/(2^(1/2))',

  // clear the assignments above
  'x=quote(x)',
  '',

  'y=quote(y)',
  '',

  'z=quote(z)',
  '',

  'a=quote(a)',
  '',

  'defint(x^2,x,0,1)',
  '1/3',

  // reversed and empty intervals
  'defint(x^2,x,1,0)',
  '-1/3',

  'defint(x^2,x,a,a)',
  '0',

  // symbolic bounds
  'defint(x^2,x,a,b)',
  '-1/3*a^3+1/3*b^3',

  'defint(x,x,0,y)',
  '1/2*y^2',

  'defint(sin(x),x,0,pi)',
  '2',

  'defint(1/(1+x^2),x,0,1)',
  '1/4*pi',

  'defint(sqrt(1-x^2),x,-1,1)',
  '1/2*pi',

  'defint(tan(x),x,0,1)',
  '-log(cos(1))',

  // 1/2*log((x-1)/(x+1)) from 2 to 3
  'defint(1/(x^2-1),x,2,3)',
  '-1/2*log(2)+1/2*log(3)',

  // iterated
  'defint(x*y,x,0,1,y,0,2)',
  '1',

  'defint(1,x,0,1,y,0,x)',
  'x',

  // infinite bounds, through limits of the antiderivative
  'defint(exp(-x),x,0,inf)',
  '1',

  'defint(exp(x),x,-inf,0)',
  '1',

  'defint(1/x^2,x,1,inf)',
  '1',

  'defint(1/x^3,x,1,inf)',
  '1/2',

  'defint(x^(-3/2),x,1,inf)',
  '2',

  'defint(1/(1+x^2),x,-inf,inf)',
  'pi',

  'defint(1/(1+x^2),x,inf,0)',
  '-1/2*pi',

  'defint(1/(x^2+2*x+5),x,-inf,inf)',
  '1/2*pi',

  'defint(exp(-x^2),x,-inf,inf)',
  'pi^(1/2)',

  'defint(exp(-x^2),x,0,inf)',
  '1/2*pi^(1/2)',

  // Gamma(2) and Gamma(3)
  'defint(x*exp(-x),x,0,inf)',
  '1',

  'defint(x^2*exp(-x),x,0,inf)',
  '2',

  // divergent
  'defint(1/x,x,1,inf)',
  'inf',

  'defint(exp(x),x,0,inf)',
  'inf',

  'defint(x,x,-inf,inf)',
  'Stop: indeterminate form: inf-inf',

  'defint(sin(x),x,0,inf)',
  'Stop: limit: the limit does not exist: cos(x) oscillates',

  // singular at a bound: one-sided limits
  'defint(log(x),x,0,1)',
  '-1',

  'defint(1/sqrt(x),x,0,1)',
  '2',

  'defint(1/x^2,x,0,1)',
  'inf',

  'defint(1/x,x,0,1)',
  'inf',

  // an integrable singularity inside: principal branch of sqrt
  'defint(x^(-1/2),x,-1,1)',
  '2-2*i',

  // a pole inside: improper, the antiderivative at the bounds would give
  // -2, -i*pi, -i*pi, ... for these divergent integrals
  'defint(1/x^2,x,-1,1)',
  'Stop: defint: the integrand has a pole at x = 0 inside the interval',

  'defint(1/x,x,-1,1)',
  'Stop: defint: the integrand has a pole at x = 0 inside the interval',

  'defint(1/(x-1),x,0,2)',
  'Stop: defint: the integrand has a pole at x = 1 inside the interval',

  'defint(1/(x^2-1),x,0,2)',
  'Stop: defint: the integrand has a pole at x = 1 inside the interval',

  'defint(1/(x*(x-2)),x,-1,1)',
  'Stop: defint: the integrand has a pole at x = 0 inside the interval',

  'defint(tan(x),x,0,pi)',
  'Stop: defint: the integrand has a pole at x = 1.5708 inside the interval',

  'defint(1/cos(x),x,0,3)',
  'Stop: defint: the integrand has a pole at x = 1.5708 inside the interval',

  // exp(x) = 2 at log(2) = 0.693147, on an infinite interval: no longer
  // -1/2*i*pi and 1/4*i*pi-1/2 from the logs of the antiderivative
  'defint(1/(exp(x)-2),x,0,inf)',
  'Stop: defint: the integrand has a pole at x = 0.693147 inside the interval',

  'defint(1/(exp(x)-2)^2,x,0,inf)',
  'Stop: defint: the integrand has a pole at x = 0.693147 inside the interval',

  // exp(x) = 1/2 at -log(2)
  'defint(1/(exp(x)-1/2),x,-inf,0)',
  'Stop: defint: the integrand has a pole at x = -0.693147 inside the interval',

  // sin(x) = 1/2 first at pi/6 = 0.523599
  'defint(cos(x)/(sin(x)-1/2)^2,x,0,inf)',
  'Stop: defint: the integrand has a pole at x = 0.523599 inside the interval',

  // poles far out: exp(x) = exp(60) at 60, exp(x/100) = exp(9) at 900; the
  // integrand is about 1e-24 beside the first one, the scan used to end
  // at 399. Before: a log of a negative number, -i*pi
  'defint(exp(x)/((exp(x)-exp(60))*(exp(x)-exp(121/2))),x,0,inf)',
  'Stop: defint: the integrand has a pole at x = 60 inside the interval',

  'defint(exp(x)/(exp(x)-exp(200))^2,x,0,inf)',
  'Stop: defint: the integrand has a pole at x = 200 inside the interval',

  'defint(1/(exp(x/100)-exp(9)),x,0,inf)',
  'Stop: defint: the integrand has a pole at x = 900 inside the interval',

  // no pole: d/dx -1/(exp(x)+exp(60)) = exp(x)/(exp(x)+exp(60))^2
  'defint(exp(x)/(exp(x)+exp(60))^2,x,0,inf)',
  '1/(1+exp(60))',

  // no zero of the denominator: d/dx log(1+exp(-x)) = -1/(exp(x)+1), so
  // the integral is log(1+1) - log(1) = log(2)
  'defint(1/(exp(x)+1),x,0,inf)',
  'log(2)',

  // x^2+2*x-3 = (x+3)*(x-1) < 0 on (-2,0): the integrand is
  // -i/sqrt(4-(x+1)^2), the integral -i*(arcsin(1/2)-arcsin(-1/2)) =
  // -i*pi/3. log(abs(1+x+sqrt(x^2+2*x-3))) is log(2) there and gave 0
  'float(defint(1/sqrt(x^2+2*x-3),x,-2,0))',
  '-1.047198...*i',

  // i*int_(-1)^1 sqrt(4-u^2) du = i*(sqrt(3)+2*pi/3)
  'float(defint(sqrt(x^2+2*x-3),x,-2,0))',
  '3.826446...*i',

  // a removable singularity is not a pole: this is x+1
  'defint((x^2-1)/(x-1),x,0,2)',
  '4',

  // abs and sgn of a nonlinear argument: split at its zeros.
  // 2 * int_0^pi sin(x) dx = 4
  'defint(abs(sin(x)),x,0,2*pi)',
  '4',

  // int_0^1 (1-x^2) dx + int_1^2 (x^2-1) dx = 2/3 + 4/3
  'defint(abs(x^2-1),x,0,2)',
  '2',

  'defint(abs(x^2-1),x,2,0)',
  '-2',

  'defint(sgn(sin(x)),x,0,2*pi)',
  '0',

  // 2*(int_0^1 (x-x^3) dx + int_1^2 (x^3-x) dx) = 2*(1/4 + 9/4)
  'defint(abs(x^3-x),x,-2,2)',
  '5',

  // 4*sqrt(2)/3 + (4*sqrt(2)/3 - 4/3)
  'defint(abs(x^2-2),x,0,2)',
  '-4/3+8/3*2^(1/2)',

  // (2*log(2)-1) + (exp(2)-6+2*log(2))
  'defint(abs(exp(x)-2),x,0,2)',
  '-7+4*log(2)+exp(2)',

  // (1/2-log(2)/2) + (2*log(2)-1), with x*log(x)-x
  'defint(abs(log(x)),x,1/2,2)',
  '-1/2+3/2*log(2)',

  // the odd part on (-1,1) is 0, int_1^2 (x^3-x) dx = 9/4
  'defint(x*abs(x^2-1),x,-1,2)',
  '9/4',

  // -(x+1)^2*exp(-x) is an antiderivative of (x^2-1)*exp(-x):
  // (4/e - 1) + 4/e
  'defint(abs(x^2-1)*exp(-x),x,0,inf)',
  '-1+8*exp(-1)',

  // wrong number of arguments
  'defint(x,x,0)',
  'Stop: defint: expected f,x,a,b[,y,c,d...], got 3 arguments',

  'defint(x*y,x,0,1,y)',
  'Stop: defint: expected f,x,a,b[,y,c,d...], got 5 arguments',
]);

// x^p*exp(-a*x^k) from 0 to infinity: Gamma(s)/(k*a^s), s = (p+1)/k
run_test([
  // Gamma(3/2)
  'defint(sqrt(x)*exp(-x),x,0,inf)',
  '1/2*pi^(1/2)',

  // Gamma(5/2) = 3/2*1/2*sqrt(pi)
  'defint(x^(3/2)*exp(-x),x,0,inf)',
  '3/4*pi^(1/2)',

  // Gamma(1/2)
  'defint(exp(-x)/sqrt(x),x,0,inf)',
  'pi^(1/2)',

  // Gamma(3/2)/3^(3/2)
  'defint(sqrt(x)*exp(-3*x),x,0,inf)',
  'pi^(1/2)/(6*3^(1/2))',

  'defint(x^(1/3)*exp(-x),x,0,inf)',
  'Gamma(4/3)',

  'defint(exp(-x^3),x,0,inf)',
  '1/3*Gamma(1/3)',

  // mpmath: quad(x^(1/4)*exp(-2*x^(3/2)), [0,inf]) = 0.4223402...
  'float(defint(x^(1/4)*exp(-2*x^(3/2)),x,0,inf))',
  '0.422340...',

  // term by term
  'defint((1+sqrt(x))*exp(-x),x,0,inf)',
  '1+1/2*pi^(1/2)',

  'defint(sqrt(x)*exp(-x),x,inf,0)',
  '-1/2*pi^(1/2)',

  // like x^(-3/2) at 0
  'defint(x^(-3/2)*exp(-x),x,0,inf)',
  'inf',

  // finite bounds: erf
  'defint(sqrt(x)*exp(-x),x,0,1)',
  '-exp(-1)+1/2*pi^(1/2)*erf(1)',

  'assume(a,positive)',
  '',

  'assume(n,positive)',
  '',

  'defint(x^(n-1)*exp(-a*x),x,0,inf)',
  'Gamma(n)/(a^n)',

  'defint(sqrt(x)*exp(-a*x),x,0,inf)',
  'pi^(1/2)/(2*a^(3/2))',

  // impulses: g(x0)/abs(a) for an x0 between the bounds
  'defint(dirac(x-1)*exp(x),x,0,2)',
  'e',

  'defint(dirac(x),x,-inf,inf)',
  '1',

  'defint(dirac(x-3),x,0,2)',
  '0',

  'defint(dirac(2*x-1)*x,x,1,0)',
  '-1/4',

  // beside a kink at the same point
  'defint(dirac(x)+abs(x),x,-1,1)',
  '2',

  'defint(dirac(x-1),x,0,b)',
  '1/2+1/2*sgn(-1+b)',

  // on a bound it counts in full, by half or not at all
  'defint(dirac(x),x,0,2)',
  'defint(dirac(x),x,0,2)',
]);

// max and min
run_test([
  // 1 + 3/2
  'defint(max(x,1),x,0,2)',
  '5/2',

  // 1/2 + 7/3
  'defint(max(x,x^2),x,0,2)',
  '17/6',

  // the triangle
  'defint(max(1-abs(x),0),x,-inf,inf)',
  '1',

  // cos(x) up to pi/4, then sin(x)
  'defint(max(sin(x),cos(x)),x,0,pi)',
  '1+2^(1/2)',

  'defint(abs(sin(x)-1/2),x,0,2*pi)',
  '1/3*pi+2*3^(1/2)',

  'defint(max(x,1),x,0,a)',
  'piecewise(a,a<1,1/2+1/2*a^2)',

  // the mean of the larger of two random numbers
  'defint(max(x,y),x,0,1,y,0,1)',
  '2/3',

  'defint(max(1/x,1),x,0,1)',
  'inf',

  // no closed form for the point where they are equal
  'defint(max(x^5-x-1,0),x,0,2)',
  'defint(max(x^5-x-1,0),x,0,2)',

  // steps with symbolic, many and infinitely many jumps: 1/(e-1)
  'defint(floor(t),t,0,x)',
  '-1/2*floor(x)-1/2*floor(x)^2+x*floor(x)',
  'defint(floor(x),x,0,1000)',
  '499500',
  'simplify(defint(floor(x)*exp(-x),x,0,inf)-1/(exp(1)-1))',
  '0',
  // a jump on the bound
  'defint(round(x),x,-5/2,c)-defint(round(x),x,-5/2,-1)-defint(round(x),x,-1,c)',
  '0',

  'defint(abs(sin(t)),t,0,x)',
  '1+2*floor(x/pi)-(-1)^(floor(x/pi))*cos(x)',
  'defint(abs(sin(x)),x,0,1000*pi)',
  '2000',
  // coth(pi/2)/2
  'defint(exp(-x)*abs(sin(x)),x,0,inf)',
  '(1+exp(pi))/(2*(-1+exp(pi)))',
  // exp(1) times the laplace transform at 2, 1/(5*(1-exp(-2*pi)))
  'float(defint(max(sin(x),0)*exp(-2*x+1),x,0,inf)-exp(1)/(5*(1-exp(-2*pi))))',
  '0.0',

  // 318 half waves and a rest
  'defint(abs(sin(t)),t,0,1000)',
  '637-cos(1000)',
]);
