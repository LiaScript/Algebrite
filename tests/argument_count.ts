import { run_test } from '../test-harness';

// Arguments that a function does not know are an error (sources/arity.ts),
// round(2.567,2) was 3.0 and sin(1,2) was sin(1).
run_test([
  'sin(1,2)',
  'Stop: sin: expected 1 argument, got 2',

  'sin()',
  'Stop: sin: expected 1 argument, got 0',

  'sqrt(4,3)',
  'Stop: sqrt: expected 1 argument, got 2',

  'arctan(1,2)',
  'Stop: arctan: expected 1 argument, got 2',

  'binomial(5)',
  'Stop: binomial: expected 2 arguments, got 1',

  'simplify(x+x,x)',
  'Stop: simplify: expected 1 argument, got 2',

  'eval(x^2,x)',
  'Stop: eval: expected f,x,value[,y,value...]',

  'eval(x^2,x,3)',
  '9',

  // the base is a second argument
  'log(100,10)',
  '2',

  'log(1,2,3)',
  'Stop: log: expected 1 to 2 arguments, got 3',

  // functions of the user and of the startup definitions
  'f(x)=x^2',
  '',

  'f(1,2)',
  'Stop: f: expected 1 argument, got 2',

  'ln(2,3)',
  'Stop: ln: expected 1 argument, got 2',
]);

// round to digits, half up as round(5/2) = 3 and round(-5/2) = -2
run_test([
  'round(2.567,2)',
  '2.57',

  // 2.675*100 is 267.49999999999997 in floats
  'round(2.675,2)',
  '2.68',

  'round(1/3,2)',
  '33/100',

  'round(1234,-2)',
  '1200',

  'round(2.567)',
  '3.0',

  'round(x,2)',
  '1/100*round(100*x)',

  'float(round(pi,2))',
  '3.14',

  'round(quantity(1.55,kg),1)',
  '1.6*kg',

  'round(2.5,x)',
  'Stop: round: the number of digits must be an integer',
]);

// names of other systems
run_test([
  'asin(1/2)',
  '1/6*pi',

  'integral(asin(x),x)',
  '(-x^2+1)^(1/2)+x*arcsin(x)',

  'ceil(5/2)',
  '3',

  'conjugate(a+i*b)',
  'a-i*b',

  'degree(x^3+x,x)',
  '3',

  'matrixexp([[0,1],[-1,0]])',
  '[[cos(1),sin(1)],[-sin(1),cos(1)]]',

  'diag([1,a])',
  '[[1,0],[0,a]]',

  'stdev([1,2,3])',
  'Stop: stdev: use ssd (sample, n-1) or sd (population, n)',

  // they stay free for the user
  'sign=3',
  '',

  'sign*2',
  '6',

  'degree(x)=x^2',
  '',

  'degree(3)',
  '9',
]);
