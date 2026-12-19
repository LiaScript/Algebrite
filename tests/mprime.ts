import { primetab } from '../runtime/defs';
import { mint } from '../sources/bignum';
import { mprime } from '../sources/mprime';
import { test } from '../test-harness';

let i = 0;
let k = 0;
const m = 0;
let t = 0;
k = 0;
for (i = 0; i < 10000; i++) {
  const n = mint(i);
  let expectPrime = i === primetab[k];
  if (expectPrime) {
    k++;
  }
  test(`mprime(${i}) = ${expectPrime}`, t => t.is(expectPrime, mprime(n)));
}

// no base taken by chance: 9^3 = 1 mod 91, and 0.085 makes it the base 9
test('mprime(91) = false with the base 9', (t) => {
  const random = Math.random;
  Math.random = () => 0.085;
  try {
    t.is(false, mprime(mint(91)));
  } finally {
    Math.random = random;
  }
});

// 2^89-1 is prime, 2^67-1 = 193707721*761838257287
test('beyond 64 bits', (t) => {
  t.is(true, mprime(mint(2).pow(89).minus(1)));
  t.is(false, mprime(mint(2).pow(67).minus(1)));
});

//endif
