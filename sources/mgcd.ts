import bigInt from 'big-integer';
import { check_esc_flag } from '../runtime/run';

//-----------------------------------------------------------------------------
//
//  Bignum GCD
//
//  Euclid with the native remainder: bigInt.gcd is binary and took minutes
//  for (10^5)!/(10^5)!
//
//  mgcd always returns a positive value
//
//  mgcd(0, 0) = 0
//
//  mgcd(u, 0) = |u|
//
//  mgcd(0, v) = |v|
//
//-----------------------------------------------------------------------------
export function mgcd(u: bigInt.BigInteger, v: bigInt.BigInteger): bigInt.BigInteger {
  u = u.abs();
  v = v.abs();
  while (!v.isZero()) {
    check_esc_flag();
    [u, v] = [v, u.mod(v)];
  }
  return u;
}

//if SELFTEST
