// Bignum prime test (returns 1 if prime, 0 if not)

// Uses Algorithm P (probabilistic primality test) from p. 395 of
// "The Art of Computer Programming, Volume 2" by Donald E. Knuth.
export function mprime(n: bigInt.BigInteger): boolean {
  // fixed bases, proven up to 2^64; with the 5 random ones isProbablePrime
  // takes by default 91 was a prime once in 5000 calls
  return n.bitLength().lesserOrEquals(64) ? n.isPrime() : n.isProbablePrime(20);
}

//if SELFTEST
