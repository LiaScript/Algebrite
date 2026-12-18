import { run_test } from '../test-harness';

// solve(f(x) < g(x), x): the real line is cut at the real roots of
// numerator and denominator of f-g (and of any log or radical argument),
// the inequality is checked on each piece and at each cut, and the true
// pieces are joined into and/or of comparisons. 1 means always, 0 never.
run_test([
  // comparisons print infix
  'x>1',
  'x>1',

  'x<=1',
  'x<=1',

  'x==1',
  'x==1',

  'printlatex(x<=1)',
  '{x} \\leq {1}',

  // LaTeX: \\lor, \\land and \\neg, an and inside an or in parentheses
  'printlatex(solve(x^2>1,x))',
  '{x} < {-1} \\lor {x} > {1}',

  'printlatex(solve(x^2<1,x))',
  '{x} > {-1} \\land {x} < {1}',

  'printlatex(solve((x-1)*(x-2)*(x-3)>0,x))',
  '\\left({x} > {1} \\land {x} < {2}\\right) \\lor {x} > {3}',

  'printlatex(and(a,b,c))',
  'a \\land b \\land c',

  'printlatex(and(a,or(b,c)))',
  'a \\land \\left(b \\lor c\\right)',

  'printlatex(not(a))',
  '\\neg a',

  'printlatex(not(and(a,b)))',
  '\\neg \\left(a \\land b\\right)',

  'solve(x^2>1,x)',
  'or(x<-1,x>1)',

  'solve(x^2<1,x)',
  'and(x>-1,x<1)',

  'solve(x^2<=1,x)',
  'and(x>=-1,x<=1)',

  'solve(x^2>=1,x)',
  'or(x<=-1,x>=1)',

  'solve(2*x+1>0,x)',
  'x>-1/2',

  'solve(2*x+1<=0,x)',
  'x<=-1/2',

  'solve(-x>1,x)',
  'x<-1',

  'solve(x^2+1>0,x)',
  '1',

  'solve(x^2<0,x)',
  '0',

  'solve(x^2<=0,x)',
  'x==0',

  'solve(x^2>=0,x)',
  '1',

  'solve(x^2>0,x)',
  'or(x<0,x>0)',

  'solve(x^2-2*x+1>0,x)',
  'or(x<1,x>1)',

  'solve(x^2-2*x+1>=0,x)',
  '1',

  'solve((x-1)*(x-2)*(x-3)>0,x)',
  'or(and(x>1,x<2),x>3)',

  'solve((x-1)*(x-2)*(x-3)<=0,x)',
  'or(x<=1,and(x>=2,x<=3))',

  'solve(x^3-x<0,x)',
  'or(x<-1,and(x>0,x<1))',

  // (x^2-1)*(x^2-4) <= 0
  'solve(x^4-5*x^2+4<=0,x)',
  'or(and(x>=-2,x<=-1),and(x>=1,x<=2))',

  'solve(x^2-2>0,x)',
  'or(x<-2^(1/2),x>2^(1/2))',

  // rational: poles are never included
  'solve(1/x>0,x)',
  'x>0',

  'solve(1/x<1,x)',
  'or(x<0,x>1)',

  'solve(1/x>=1,x)',
  'and(x>0,x<=1)',

  'solve((x-1)/(x+1)<0,x)',
  'and(x>-1,x<1)',

  // transcendental
  'solve(exp(x)>1,x)',
  'x>0',

  'solve(exp(x)>0,x)',
  '1',

  'solve(2^x<8,x)',
  'x<3',

  // log and sqrt are real on part of the line only
  'solve(log(x)<0,x)',
  'and(x>0,x<1)',

  'solve(sqrt(x)<2,x)',
  'and(x>=0,x<4)',

  'solve(abs(x)<2,x)',
  'and(x>-2,x<2)',

  'solve(abs(x-1)>=2,x)',
  'or(x<=-1,x>=3)',

  // constant after simplification
  'solve(x>x,x)',
  '0',

  'solve(x+1>x,x)',
  '1',

  // linear with a slope of known sign, more of these below
  'solve(x>a,x)',
  'x>a',

  'solve(x^2>a,x)',
  'Stop: solve: the solution depends on the sign of a, see assume',

  'solve(sin(x)>0,x)',
  'and(x>0,x<pi)',

  // with other functions
  'solve(d(x^3-3*x,x)>0,x)',
  'or(x<-1,x>1)',

  'solve(taylor(exp(x),x,1,0)>2,x)',
  'x>1',

  'solve(x^2>1)',
  'or(x<-1,x>1)',

  // assumptions restrict the line
  'assume(x,positive)\nsolve(x^2>1,x)',
  'x>1',

  'forget(x)\nassume(x,negative)\nsolve(x^2<4,x)',
  'and(x>-2,x<0)',

  'forget(x)\nsolve(x^2<4,x)',
  'and(x>-2,x<2)',

  // systems of inequalities: the intersection
  'solve([x>1,x<3],x)',
  'and(x>1,x<3)',

  'solve([x^2>1,x<5],x)',
  'or(x<-1,and(x>1,x<5))',

  'solve([x>3,x<1],x)',
  '0',

  'solve([x^2<4,x>=0],x)',
  'and(x>=0,x<2)',

  // linear in x with a coefficient of known sign
  'solve(x>a,x)',
  'x>a',

  'solve(2*x+a<=b,x)',
  'x<=1/2*(-a+b)',

  'assume(a,positive)',
  '',

  'solve(a*x>b,x)',
  'x>b/a',

  'forget(a)',
  '',

  'assume(a,negative)',
  '',

  'solve(a*x>b,x)',
  'x<b/a',

  'forget(a)',
  '',

  'solve(a*x>b,x)',
  'Stop: solve: the solution depends on the sign of a, see assume',

  // needs both branches of Lambert W: x*exp(x) < -1/4 between them
  'solve(x*exp(x)+1/4<0,x)',
  'and(x>lambertw(-1/4,-1),x<lambertw(-1/4))',

  // a root next to a huge constant is still found
  'solve(3^x>7^15,x)',
  'x>log(4747561509943)/log(3)',

  // a sign that cannot be decided is no 0: it stops
  'solve(a*x>0,x)',
  'Stop: solve: the solution depends on the sign of a, see assume',

  'solve(sin(y)*x>0,x)',
  'Stop: solve: the solution depends on the sign of sin(y), see assume',

  'solve(a*(x-1)*(x-2)<0,x)',
  'Stop: solve: the solution depends on the sign of a, see assume',

  'assume(a,positive)',
  '',

  'solve(a*x>0,x)',
  'x>0',

  'forget(a)',
  '',
]);

// sin, cos and tan. Every answer was compared with the inequality itself at
// some thousand points.
run_test([
  // the pieces of one period, with n all of them
  'solve(sin(x)>1/2,x)',
  'and(x>1/6*pi,x<5/6*pi)',

  'solve(sin(x)>1/2,x,n)',
  'and(x>1/6*pi+2*n*pi,x<5/6*pi+2*n*pi)',

  // across the end of the period
  'solve(sin(x)<=1/2,x,n)',
  'and(x>=-7/6*pi+2*n*pi,x<=1/6*pi+2*n*pi)',

  'solve(cos(x)<0,x)',
  'and(x>1/2*pi,x<3/2*pi)',

  // pi/2 is a pole, no zero
  'solve(tan(x)>1,x,n)',
  'and(x>1/4*pi+n*pi,x<1/2*pi+n*pi)',

  'solve(tan(x)<=0,x)',
  'and(x>-1/2*pi,x<=0)',

  // always, never, one point, all but one point
  'solve(sin(x)<2,x)',
  '1',

  'solve(sin(x)<=1,x,n)',
  '1',

  'solve(sin(x)>1,x)',
  '0',

  'solve(sin(x)^2+cos(x)^2>0,x)',
  '1',

  'solve(sin(x)>=1,x,n)',
  'x==1/2*pi+2*n*pi',

  'solve(sin(x)<1,x)',
  'and(x>-3/2*pi,x<1/2*pi)',

  // linear arguments, periods pi and 2
  'solve(sin(2*x+1)>1/2,x,n)',
  'and(x>-1/2+1/12*pi+n*pi,x<-1/2+5/12*pi+n*pi)',

  'solve(sin(pi*x)>0,x,n)',
  'and(x>2*n,x<1+2*n)',

  // the two pieces of one period are pi apart: one family
  'solve(sin(x)^2<1/4,x,n)',
  'and(x>-1/6*pi+n*pi,x<1/6*pi+n*pi)',

  'solve(sin(x)^2<1/4,x)',
  'or(and(x>-1/6*pi,x<1/6*pi),and(x>5/6*pi,x<7/6*pi))',

  // several functions; sin(2*x) = 2*sin(x)*cos(x): cos(x) < 1/2 where sin(x) > 0
  'solve(sin(x)>cos(x),x,n)',
  'and(x>1/4*pi+2*n*pi,x<5/4*pi+2*n*pi)',

  'solve(sin(x)>sin(2*x),x)',
  'or(and(x>-1/3*pi,x<0),and(x>1/3*pi,x<pi))',

  'solve(1/sin(x)>2,x)',
  'or(and(x>0,x<1/6*pi),and(x>5/6*pi,x<pi))',

  'solve(sin(x)>1/3,x)',
  'and(x>arcsin(1/3),x<pi-arcsin(1/3))',

  // several relations
  'solve([sin(x)>0,cos(x)>0],x,n)',
  'and(x>2*n*pi,x<1/2*pi+2*n*pi)',

  'solve([sin(x)>0,tan(x)<0,cos(x)>0],x)',
  '0',

  // every piece in a bounded range: 17/6*pi = 8.9 < 10 < 25/6*pi
  'solve([sin(x)>1/2,x>0,x<10],x)',
  'or(and(x>1/6*pi,x<5/6*pi),and(x>13/6*pi,x<17/6*pi))',

  'solve([cos(x)<=1/2,x>=0,x<2*pi],x)',
  'and(x>=1/3*pi,x<=5/3*pi)',

  'solve([x^2<9,tan(x)>1],x)',
  'or(and(x>-3/4*pi,x<-1/2*pi),and(x>1/4*pi,x<1/2*pi))',

  'solve([sin(x)<2,x>0],x)',
  'x>0',

  'solve([sin(x)>1/2,x>0],x)',
  'Stop: solve: infinitely many intervals, bound x on both sides',

  // the period from 0 on when the sign of x is known
  'assume(x,positive)',
  '',

  'solve(sin(x)<1/2,x)',
  'or(and(x>0,x<1/6*pi),and(x>5/6*pi,x<=2*pi))',

  'forget(x)',
  '',

  // not covered
  'solve(x*sin(x)>0,x)',
  'Stop: solve: infinitely many intervals, bound x on both sides',

  'solve(sin(x)>a,x)',
  'Stop: solve: inequalities with parameters are not supported',

  'solve(sin(x)+sin(sqrt(2)*x)>0,x)',
  'Stop: solve: the inequality has no period',

  'solve(sin(x^2)>0,x)',
  'Stop: solve: periodic inequalities need sin, cos, tan of a linear argument',

  'solve(sin(x)>n,x,n)',
  'Stop: solve: the parameter n occurs in the equation',
]);

run_test([
  'solve(sinh(x)>2,x)',
  'x>arcsinh(2)',

  'solve(cosh(x)<=2,x)',
  'and(x>=-arccosh(2),x<=arccosh(2))',

  'solve(tanh(x)<1,x)',
  '1',

  // was 0, the factor x-1 got lost
  'solve((x-1)*exp(x)>0,x)',
  'x>1',

  // ends of the domain: was x>0
  'solve(arcsin(x)>0,x)',
  'and(x>0,x<=1)',

  'solve(arccosh(x)<1,x)',
  'and(x>=1,x<cosh(1))',

  'solve([x*sin(x)>0,x>-5,x<5],x)',
  'or(and(x>-pi,x<0),and(x>0,x<pi))',
]);

// quadratic with parameters
run_test([
  // the discriminant is b^2-4
  'solve(x^2+b*x+1>0,x)',
  'Stop: solve: the solution depends on the sign of -4+b^2, see assume',

  // right for a = 0 as well
  'solve(x^2<a^2,x)',
  'and(x>-abs(a),x<abs(a))',

  'solve(x^2+a^2+1>0,x)',
  '1',

  'solve(x^2-2*a*x+a^2<=0,x)',
  'x==a',

  'assume(a,positive)',
  '',

  'solve(x^2>a,x)',
  'or(x<-a^(1/2),x>a^(1/2))',

  // a negative leading coefficient turns the relation
  'solve(1-a*x^2>=0,x)',
  'and(x>=-1/(a^(1/2)),x<=1/a^(1/2))',

  'forget(a)',
  '',

  'assume(a,negative)',
  '',

  'solve(x^2>a,x)',
  '1',
]);
