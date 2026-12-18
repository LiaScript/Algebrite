import { run_test, run_value_test } from '../test-harness';

run_test([
  'erfc(a)',
  'erfc(a)',

  'erfc(0.0)',
  '1.0',

  'float(erfc(0))',
  '1.0',

  'erfc(0.0)',
  '1.0',

  'erfc(-0.0)',
  '1.0',

  'erfc(0)',
  '1',

  'erfc(-0)',
  '1',

  'float(erfc(1))',
  '0.157299...',

  'erfc(1.0)',
  '0.157299...',

  'erfc(-1.0)',
  '1.842701...',

  'erfc(2.0)',
  '0.004678...',

  'erfc(0.5)',
  '0.479500...',

  'd(erfc(x),x)',
  '-2*exp(-x^2)/(pi^(1/2))',

  // wrong number of arguments
  'erfc()',
  'Stop: erfc: expected 1 argument, got 0',
]);

// values from mpmath, the approximation before had 7 digits
run_value_test(
  [
    ['erf(1)', 0.842700792949714869],
    ['erf(-3/10)', -0.328626759459127427],
    ['erf(5/2)', 0.999593047982555041],
    ['erfc(1/2)', 0.479500122186953462],
    ['erfc(3/2)', 0.0338948535246892729],
    ['erfc(-1)', 1.84270079294971487],
    // relative accuracy where the value is tiny; erf(x) is 2*x/sqrt(pi) at 0
    ['erfc(5)/(153745979442803485*10^(-29))', 1],
    ['erfc(20)/(539586561160790093*10^(-193))', 1],
    ['erf(10^(-20))/(112837916709551257*10^(-37))', 1],
  ],
  /NaN/, // erf itself is the exact result
  1e-13
);
