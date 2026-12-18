import { run_test } from '../test-harness';

run_test([
  'solve(x^2-4,x)',
  '[-2,2]',

  'solve(x^2-4==0,x)',
  '[-2,2]',

  'solve(x-4,x)',
  '4',

  'solve(a*x+b,x)',
  '-b/a',

  'solve(x^2+1,x)',
  '[-i,i]',

  // Linear systems: solve([eq1, eq2, ...], [x, y, ...]) returns the values
  // in variable order. Equations are expressions (= 0) or use = / ==.
  'solve([x+y-3,x-y-1],[x,y])',
  '[2,1]',

  'solve([x+y==3,x-y==1],[x,y])',
  '[2,1]',

  'solve([2*x+3*y-4,x-y-2],[x,y])',
  '[2,0]',

  'solve([x+y+z-6,x-y+z-2,2*x+y-z-1],[x,y,z])',
  '[1,2,3]',

  'solve([2*x-1],[x])',
  '[1/2]',

  'solve([x+y-a,2*x+y-b],[x,y])',
  '[-a+b,2*a-b]',

  'solve([a*x+b*y-u,c*x+k*y-v],[x,y])',
  '[-b*v/(a*k-b*c)+k*u/(a*k-b*c),a*v/(a*k-b*c)-c*u/(a*k-b*c)]',

  // the free variable y stands for itself
  'solve([x+y-1,2*x+2*y-2],[x,y])',
  '[1-y,y]',

  // Polynomial systems: one row [x,y,...] per solution, even for a single
  // one. Each row was checked by substituting it into the equations.
  // y = x, x^2 = 1
  'solve([x*y-1,x-y],[x,y])',
  '[[-1,-1],[1,1]]',

  // unit circle and the line through (1,0) and (0,1)
  'solve([x^2+y^2-1,x+y-1],[x,y])',
  '[[0,1],[1,0]]',

  // x^2 = x+2
  'solve([y-x^2,y-x-2],[x,y])',
  '[[-1,1],[2,4]]',

  // 2*x^2 = 1
  'solve([x^2+y^2-1,x-y],[x,y])',
  '[[-1/(2^(1/2)),-1/(2^(1/2))],[1/2^(1/2),1/2^(1/2)]]',

  // (x+y)^2 = 49, (x-y)^2 = 1
  'solve([x^2+y^2=25,x*y=12],[x,y])',
  '[[-4,-3],[-3,-4],[3,4],[4,3]]',

  // y = x^2, y^2+y-1 = 0: complex x for the negative y
  'solve([x^2+y^2-1,x^2-y],[x,y])',
  '[[-(-1/2-1/2*5^(1/2))^(1/2),-1/2-1/2*5^(1/2)],[-(-1/2+1/2*5^(1/2))^(1/2),-1/2+1/2*5^(1/2)],[(-1/2-1/2*5^(1/2))^(1/2),-1/2-1/2*5^(1/2)],[(-1/2+1/2*5^(1/2))^(1/2),-1/2+1/2*5^(1/2)]]',

  // nested radicals that simplify cannot bring to 0 in the back check: the
  // difference of the equations is (x-y)*(x+y+1), so x = y with
  // x^2-x-sqrt(2) = 0, or y = -1-x with x^2+x+1-sqrt(2) = 0; four real pairs
  'S=solve([y=x^2-sqrt(2),x=y^2-sqrt(2)],[x,y])',
  '',

  'dim(S,1)',
  '4',

  // x = y = (1+-sqrt(1+4*sqrt(2)))/2 = 1.790044, -0.790044 and
  // x = (-1+-sqrt(4*sqrt(2)-3))/2 = 0.314993, -1.314993 with y = -1-x
  'float(S)',
  '[[-0.790044...,-0.790044...],[0.314993...,-1.314993...],[-1.314993...,0.314993...],[1.790044...,1.790044...]]',

  // the same with +sqrt(2): x = y with x^2-x+sqrt(2) = 0, or y = -1-x with
  // x^2+x+1+sqrt(2) = 0, four complex pairs
  'S=solve([y=x^2+sqrt(2),x=y^2+sqrt(2)],[x,y])',
  '',

  'dim(S,1)',
  '4',

  // x = y = 1/2+-1/2*i*sqrt(4*sqrt(2)-1) = 1/2+-1.078987*i, and
  // x = -1/2+-1/2*i*sqrt(3+4*sqrt(2)) = -1/2+-1.471127*i with y = -1-x
  'float(S)',
  '[[-0.500000...-1.471127...*i,-0.500000...+1.471127...*i],[-0.500000...+1.471127...*i,-0.500000...-1.471127...*i],[0.500000...-1.078987...*i,0.500000...-1.078987...*i],[0.500000...+1.078987...*i,0.500000...+1.078987...*i]]',

  // x = y = z, x^2 = 4
  'solve([x-y,y-z,x*z-4],[x,y,z])',
  '[[-2,-2,-2],[2,2,2]]',

  'solve([x*y-1,x-y])',
  '[[-1,-1],[1,1]]',

  'solve([x^2-y,x^2-y+1],[x,y])',
  'Stop: solve: system has no solution',

  'solve([x^2+y^2-1,x^2+y^2-4],[x,y])',
  'Stop: solve: system has no solution',

  // x*(y-1) = 0 is the lines x = 0 and y = 1
  'solve([x*y-x,x*y-x],[x,y])',
  'Stop: solve: system has infinitely many solutions',

  'solve([x+y-1],[x,y])',
  '[1-y,y]',

  'solve([x+y=3,x-y=1],[x,y])',
  '[2,1]',

  'solve([x+y+z=6,x-y+z=2,2*x+y-z=1],[x,y,z])',
  '[1,2,3]',

  // = in a list must not define a function as a side effect
  'x+y',
  'x+y',

  // Without a variable list: variables in order of first appearance.
  'solve([x+y=3,x-y=1])',
  '[2,1]',

  'solve([2*b+a=5,a-b=-1])',
  '[1,2]',

  'solve([x+y=3])',
  '[3-y,y]',

  // a single variable is a one element list, not a request to guess
  'solve([x+y=3,x-y=1],y)',
  'Stop: solve: system has no solution for general parameters',

  'solve([x+1=3],x)',
  '[2]',

  'solve([x+y=3,x-y=1],[x,2])',
  'Stop: solve: variables must be distinct symbols',

  'solve([x+y=3,x-y=1],[x,x])',
  'Stop: solve: variables must be distinct symbols',

  // results follow the order of the variable list
  'solve([x+y=3,x-y=1],[y,x])',
  '[1,2]',

  // inconsistent
  'solve([x+y=2,x+y=3],[x,y])',
  'Stop: solve: system has no solution',

  'solve([x+y+z=1,x+y+z=2,x-y=0],[x,y,z])',
  'Stop: solve: system has no solution',

  // dependent
  'solve([x+2*y=5,3*x+6*y=15],[x,y])',
  '[5-2*y,y]',

  // one equation needs no list
  'solve(x+y=1,[x,y])',
  '[1-y,y]',

  // 2*x+z = 1, y = x
  'solve([x+y+z=1,x-y=0],[x,y,z])',
  '[1/2-1/2*z,1/2-1/2*z,z]',

  'solve([x+y+z=6],[x,y,z])',
  '[6-y-z,y,z]',

  'solve([x=x,y=1],[x,y])',
  '[x,1]',

  'solve([x+y=a,2*x+2*y=2*a],[x,y])',
  '[a-y,y]',

  'solve([x+y=a,x+y=b],[x,y])',
  'Stop: solve: system has no solution for general parameters',

  // more equations than variables
  'solve([x+y=3,x-y=1,2*x+y=5],[x,y])',
  '[2,1]',

  'solve([x+y=3,x-y=1,2*x+y=6],[x,y])',
  'Stop: solve: system has no solution',

  // (2,1) and (-1,-2) of x-y = 1, x*y = 2 have x^2+y^2 = 5
  'solve([x^2+y^2=5,x*y=2,x-y=1],[x,y])',
  '[[-1,-2],[2,1]]',

  'solve([x*y=1,x+y=3,x-y=1],[x,y])',
  'Stop: solve: system has no solution',

  // x = 0 leaves y = 3, x != 0 needs y = 0 and y = 1
  'solve([x*y=0,x*(y-1)=0,x+y=3],[x,y])',
  '[[0,3]]',

  // x = y gives x^2 = 1, x+y = 2 and x = 1 give (1,1) again
  'solve([(x-y)*(x+y-2)=0,(x-y)*(x-1)=0,x^2+y^2=2],[x,y])',
  '[[-1,-1],[1,1]]',

  'solve([x^2+y^2=1],[x,y])',
  'Stop: solve: system has infinitely many solutions',

  'solve([x^2=a,x=b],[x])',
  'Stop: solve: system has no solution for general parameters',

  // rounding errors are no contradiction: both equations are x+2*y = 3
  'solve([0.1*x+0.2*y=0.3,0.3*x+0.6*y=0.9],[x,y])',
  '[3.0-2.0*y,y]',

  'solve([0.1*x=0.3,x=3],[x])',
  '[3.0]',

  'solve([0.1*x+0.2*y=0.3,x+2*y=4],[x,y])',
  'Stop: solve: system has no solution',

  'solve([x+1],[y])',
  'Stop: solve: system has no solution for general parameters',

  // sin(x)+x = 1
  'solve([sin(x)+y=1,x-y=0],[x,y])',
  'Stop: solve: cannot solve the system',

  'solve([x=1,y=2],[x,y])',
  '[1,2]',

  // 1/2*19/15+1/3*11/10 = 1, 19/15-11/10 = 1/6
  'solve([1/2*x+1/3*y=1,x-y=1/6],[x,y])',
  '[19/15,11/10]',

  // one equation with a symbolic coefficient: inv of a 1x1 matrix, whose
  // adjugate needs the determinant of the empty matrix
  'solve([a*x=1],[x])',
  '[1/a]',

  'solve([exp(1)*x=1],[x])',
  '[exp(-1)]',

  // Cramer: x = (c*f-b*g)/(a*f-b*d), y = (a*g-c*d)/(a*f-b*d)
  'solve([a*x+b*y=c,d*x+f*y=g],[x,y])',
  '[-b*g/(a*f-b*d)+c*f/(a*f-b*d),a*g/(a*f-b*d)-c*d/(a*f-b*d)]',

  // x = y = 1/(1+2^(1/2))
  'solve([sqrt(2)*x+y=1,x-y=0],[x,y])',
  '[-1/(-1-2^(1/2)),-1/(-1-2^(1/2))]',

  'solve([a*x=1,b*y=1],[x,y])',
  '[1/a,1/b]',

  // x = y = 1/(1+a)
  'solve([a*x+y=1,x-y=0],[x,y])',
  '[-1/(-1-a),-1/(-1-a)]',

  'solve([x+y=1.5,x-y=0.5],[x,y])',
  '[1.0,0.5]',

  // x = y, (1+i)*x = 1
  'solve([x+i*y=1,x-y=0],[x,y])',
  '[1/2-1/2*i,1/2-1/2*i]',

  // pi is a constant, not a variable
  'solve([x+pi=1])',
  '[1-pi]',

  'solve([x=y+1,y=2])',
  '[3,2]',

  'solve([2=x+y,x=y])',
  '[1,1]',

  'x',
  'x',

  'y',
  'y',

  // single equations
  'solve(x^2-2*x+1,x)',
  '1',

  'solve(x^3-6*x^2+11*x-6,x)',
  '[1,2,3]',

  'solve(x=5,x)',
  '5',

  'solve(2*x=x+1,x)',
  '1',

  'solve(x^2=4)',
  '[-2,2]',

  'solve(x^2==-1)',
  '[-i,i]',

  // (-1+2*i)^2+2*(-1+2*i)+5 = -3-4*i-2+4*i+5 = 0
  'solve(x^2+2*x+5,x)',
  '[-1-2*i,-1+2*i]',

  // (i*(-b/a)^(1/2))^2 = b/a
  'solve(a*x^2-b,x)',
  '[-(b/a)^(1/2),(b/a)^(1/2)]',

  'solve(sin(x),x)',
  '[0,pi]',

  'solve(3,x)',
  'Stop: solve: 1st argument does not contain the variable x',

  // symbolic leading coefficient: normalising divided it by itself, which
  // expanded to 1/(s^2+1)+s^2/(s^2+1) instead of 1
  'solve(a*Y+b*Y-1,Y)',
  '1/(a+b)',

  'solve(Y*s^2-1+Y,Y)',
  '1/(s^2+1)',

  'solve(Y*s+3*Y-2,Y)',
  '2/(s+3)',
]);

// Decimal numbers: solved with the exact fraction, the result is decimal.
run_test([
  'solve(sin(x)=0.5,x)',
  '[0.523599...,2.617994...]',

  'solve(sin(x)=0.5,x,n)',
  '[0.523599...+6.283185...*n,2.617994...+6.283185...*n]',

  'solve(2.5*x=5,x)',
  '2.0',

  // (x+2)*(x-1.5)
  'solve(x^2+0.5*x-3,x)',
  '[-2.0,1.5]',

  'roots(x^2+0.5*x-3,x)',
  '[-2.0,1.5]',

  // log(2)/log(1.05)
  'solve(1000*1.05^x=2000,x)',
  '14.206699...',

  'solve(x^1.5=8,x)',
  '4.0',

  'solve(0.5*x+a=1,x)',
  '2.0-2.0*a',

  // the rounding error of 0.1+0.2 is no part of the number
  'solve((0.1+0.2)*x=0.3,x)',
  '1.0',

  'solve([x*y=0.5,x+y=1.5],[x,y])',
  '[[0.5,1.0],[1.0,0.5]]',

  'solve(x^2>0.5,x)',
  'or(x<-0.707107...,x>0.707107...)',

  'solve(sin(x)>0.5,x)',
  'and(x>0.523599...,x<2.617994...)',

  // out of a variable or a function
  'c=0.25\nsolve(x^2=c,x)',
  '[-0.5,0.5]',

  'solve(x=float(pi),x)',
  '3.141593...',

  // 10^(-20) and a fraction of 16 digits
  'solve(x^2=1.0e-20,x)',
  '[-1.0*10^(-10),1.0*10^(-10)]',

  'solve(x^2=float(1/3),x)',
  '[-0.577350...,0.577350...]',

  // 2^(1/1.234567), without the power 1234567
  'solve(x^1.234567=2,x)',
  '1.753212...',

  'solve(sin(x)=1.5,x)',
  'Stop: solve: no solution',
]);

// z^e = c for a fraction e: c^(1/e)*exp(2*pi*i*k/e) for the angles below pi
run_test([
  // 6/7*pi*7/3 = 2*pi; the other 7th roots of 8 do not solve it
  'solve(x^(7/3)=2,x)',
  '[2^(3/7),i*2^(3/7)*sin(6/7*pi)+2^(3/7)*cos(6/7*pi),-i*2^(3/7)*sin(6/7*pi)+2^(3/7)*cos(6/7*pi)]',

  'solve(x^(17/10)=2,x)',
  '2^(10/17)',

  // (8*exp(2/5*pi*i))^(5/3) = 32*exp(2/3*pi*i)
  'solve(x^(5/3)=32,x)',
  '8',

  // used to give 1/0
  'sqrt(1/10^20)',
  '1/10000000000',

  '(10^21)^(-1/3)',
  '1/10000000',
]);

// systems with exp, sin, ...
run_test([
  'solve([exp(x)=y,y=2],[x,y])',
  '[[log(2),2]]',

  'solve([sin(x)=y,y=1/2],[x,y])',
  '[[1/6*pi,1/2],[5/6*pi,1/2]]',

  'solve([x+y=3,2^x=4],[x,y])',
  '[[2,1]]',

  // x^2 = exp(1)
  'solve([log(x)+log(y)=1,x=y],[x,y])',
  '[[exp(1/2),exp(1/2)]]',

  'solve([exp(x)+y=3,exp(x)-y=1],[x,y])',
  '[[log(2),1]]',

  // x = 0 or exp(y) = 0
  'solve([x*exp(y)=0,x+y=1],[x,y])',
  '[[0,1]]',

  'solve([exp(x)=1,y^2=x+4],[x,y])',
  '[[0,-2],[0,2]]',

  'solve([exp(x)=y,y+z=3,z=1],[x,y,z])',
  '[[log(2),2,1]]',

  'solve([exp(x)=1,y=x,y=2],[x,y])',
  'Stop: solve: system has no solution',

  'solve([exp(x)=y],[x,y])',
  'Stop: solve: system has infinitely many solutions',
]);
