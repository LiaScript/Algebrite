import { run_test } from '../test-harness';

run_test([
  'conj(0)',
  '0',

  // real numbers (conj(3) used to be 3*(-1)^0)
  'conj(3)',
  '3',

  'conj(-3)',
  '-3',

  'conj(2.5)',
  '2.5',

  'conj(i)',
  '-i',

  'conj(3+4*i)',
  '3-4*i',

  'conj(-2.5*i+1.0)',
  '1.0+2.5*i',

  'conj(x+i*y)',
  'x-i*y',

  'conj(exp(i*x))',
  'exp(-i*x)',

  'conj((-1)^(1/3))',
  '1/2-1/2*i*3^(1/2)',

  'conj(1/(1+i))',
  '1/2+1/2*i',

  'conj(sqrt(-4))',
  '-2*i',

  'conj(conj(3+4*i))',
  '3+4*i',

  '(3+4*i)*conj(3+4*i)',
  '25',

  'conj([1+i,2-3*i])',
  '[1-i,2+3*i]',

  // symbols are real: an expression without powers of -1 is its own
  // conjugate, whatever its sign (conj(a-b) used to be abs(a-b))
  'conj(a-b)',
  'a-b',

  'conj(-x)',
  '-x',

  'conj(x^2-y)',
  '-y+x^2',

  'conj(sin(x)-2)',
  '-2+sin(x)',

  'conj([a-b,x])',
  '[a-b,x]',
]);

// z = (1-5^(1/2))^(1/3) is complex, the principal root of a negative number:
// real(z), conj(z), imag(z) gave z itself. |z| = 1.0732003, arg(z) = pi/3
run_test([
  'conj((1-sqrt(5))^(1/3))',
  '1/2*(-1+5^(1/2))^(1/3)-1/2*i*3^(1/2)*(-1+5^(1/2))^(1/3)',

  'real((1-sqrt(5))^(1/2))',
  '0',

  'imag((1-sqrt(5))^(1/2))',
  '(-1+5^(1/2))^(1/2)',

  'arg((1-sqrt(5))^(1/3))',
  '1/3*pi',

  'real(log(1-sqrt(5)))',
  'log(-1+5^(1/2))',

  // |0.5366001+1.9294187*i|
  'float(abs((1-sqrt(5))^(1/3)+i))',
  '2.002647...',

  // recursed without end: i and (-1)^(1/3) have no common factor
  // (-5)^(1/3) = 0.8549880+1.4808826*i, with +i the angle is 1.2389130
  'float(arg((-5)^(1/3)+i))',
  '1.238913...',

  'simplify((-5)^(1/3)+i)',
  'i+(-1)^(1/3)*5^(1/3)',
]);
