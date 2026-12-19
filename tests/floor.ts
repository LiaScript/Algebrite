import { run_test } from '../test-harness';

run_test([
  'floor(a)',
  'floor(a)',

  'floor(a+b)',
  'floor(a+b)',

  'floor(5/2)',
  '2',

  'floor(4/2)',
  '2',

  'floor(3/2)',
  '1',

  'floor(2/2)',
  '1',

  'floor(1/2)',
  '0',

  'floor(0/2)',
  '0',

  'floor(-1/2)',
  '-1',

  'floor(-2/2)',
  '-1',

  'floor(-3/2)',
  '-2',

  'floor(-4/2)',
  '-2',

  'floor(-5/2)',
  '-3',

  'floor(5/2.0)',
  '2.0',

  'floor(4/2.0)',
  '2.0',

  'floor(3/2.0)',
  '1.0',

  'floor(2/2.0)',
  '1.0',

  'floor(1/2.0)',
  '0.0',

  'floor(0.0)',
  '0.0',

  'floor(-1/2.0)',
  '-1.0',

  'floor(-2/2.0)',
  '-1.0',

  'floor(-3/2.0)',
  '-2.0',

  'floor(-4/2.0)',
  '-2.0',

  'floor(-5/2.0)',
  '-3.0',

  'floor(0)',
  '0',

  'floor(3)',
  '3',

  'floor(-3)',
  '-3',

  'floor(2.5)',
  '2.0',

  'floor(-2.5)',
  '-3.0',

  'floor(123456789012345678901/10)',
  '12345678901234567890',

  'floor(-123456789012345678901/10)',
  '-12345678901234567891',

  'floor(pi)',
  '3',

  'floor(x)-floor(x)',
  '0',

  // constants, from certified digits
  'floor(1000/pi)',
  '318',
  'floor(-pi)',
  '-4',
  // 262537412640768743.99999999999925, a double rounds it up
  'floor(exp(pi*sqrt(163)))',
  '262537412640768743',
  'floor(exp(-1/10^30))',
  '0',
  'floor(10^20*pi)',
  '314159265358979323846',
  // exactly 3
  'floor(log(8)/log(2))',
  '3',
  'floor(0.5*pi)',
  '1.0',
  // undecided: not real, with a symbol, out of reach
  'floor(i*pi)',
  'floor(i*pi)',
  'floor(x/pi)',
  'floor(x/pi)',
  'floor(exp(exp(10)))',
  'floor(exp(exp(10)))',
]);
