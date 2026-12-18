"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mgcd = void 0;
const run_1 = require("../runtime/run");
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
function mgcd(u, v) {
    u = u.abs();
    v = v.abs();
    while (!v.isZero()) {
        run_1.check_esc_flag();
        [u, v] = [v, u.mod(v)];
    }
    return u;
}
exports.mgcd = mgcd;
//if SELFTEST
