// Bignum multiplication and division
export function mmul(
  a: bigInt.BigInteger,
  b: bigInt.BigInteger
): bigInt.BigInteger {
  return a.multiply(b);
}

export function mdiv(
  a: bigInt.BigInteger,
  b: bigInt.BigInteger
): bigInt.BigInteger {
  return a.divide(b);
}

export function mmod(
  a: bigInt.BigInteger,
  b: bigInt.BigInteger
): bigInt.BigInteger {
  return a.mod(b);
}

// return both quotient and remainder of a/b
// we'd have this method as divmod(number)
// but obviously doesn't change the passed parameters
export function mdivrem(
  a: bigInt.BigInteger,
  b: bigInt.BigInteger
): [bigInt.BigInteger, bigInt.BigInteger] {
  const toReturn = a.divmod(b);
  return [toReturn.quotient, toReturn.remainder];
}

//if SELFTEST
// small integer tests
