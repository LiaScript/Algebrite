import { car, Cons, U } from '../runtime/defs';
import { stop } from '../runtime/run';
import { symbol } from '../runtime/symbol';
import { Eval_arccot } from './arctan';
import { Eval_besseli } from './besseli';
import { Eval_besselk } from './besselk';
import { Eval } from './eval';
import { Eval_fourier, Eval_fouriercoeff, Eval_fourierseries, Eval_invfourier } from './fourier';
import { Eval_gamma } from './gamma';
import {
  Eval_cholesky,
  Eval_diag,
  Eval_hessian,
  Eval_jacobian,
  Eval_laplacian,
  Eval_lu,
  Eval_norm,
  Eval_qr
} from './linalg';
import { makeList } from './list';
import { Eval_append, Eval_length, Eval_map, Eval_range, Eval_sort, Eval_table } from './lists';
import {
  Eval_fibonacci,
  Eval_harmonic,
  Eval_nextprime,
  Eval_powermod,
  Eval_primes,
  Eval_totient
} from './numbers';
import { Eval_aspiecewise, Eval_piecewise } from './piecewise';
import {
  Eval_beta,
  Eval_cfrac,
  Eval_lambertw,
  evalChebyshev,
  evalSpecial,
  SPECIAL,
  Eval_polygamma
} from './special';
import { Eval_test } from './test';
import { Eval_bernoulli, Eval_zeta } from './zeta';

// Names of other systems for the same function. Without them asin(1/2) comes
// back as it is, like any unknown f(1/2).
const ALIASES: { [name: string]: string } = {
  acos: 'arccos',
  acosh: 'arccosh',
  arcosh: 'arccosh',
  arsinh: 'arcsinh',
  artanh: 'arctanh',
  asin: 'arcsin',
  asinh: 'arcsinh',
  atan: 'arctan',
  atanh: 'arctanh',
  average: 'mean',
  ceil: 'ceiling',
  conjugate: 'conj',
  degree: 'deg',
  determinant: 'det',
  expm: 'exp',
  fact: 'factorial',
  integrate: 'integral',
  inverse: 'inv',
  matrixexp: 'exp',
  nCr: 'binomial',
  sign: 'sgn'
};

// Excel and numpy disagree about what it is
function stopStdev(p1: U): never {
  return stop(`${car(p1)}: use ssd (sample, n-1) or sd (population, n)`);
}

// Builtins that a user definition overrides. They are not keywords: the
// names stay free for variables (gamma, beta) and for functions of the
// user's own (the laplacian in spherical coordinates of the hydrogen
// example). Eval_user_function looks a name up here when it has no binding.
let table: { [name: string]: (p1: U) => U } | undefined;

export function softBuiltin(name: string): ((p1: U) => U) | undefined {
  if (!table) {
    // built on first use: the modules import each other in a cycle
    table = {
      arccot: Eval_arccot,
      gamma: Eval_gamma,
      zeta: Eval_zeta,
      bernoulli: Eval_bernoulli,
      besseli: Eval_besseli,
      besselk: Eval_besselk,
      beta: Eval_beta,
      chebyshevt: evalChebyshev('chebyshevt'),
      chebyshevu: evalChebyshev('chebyshevu'),
      cfrac: Eval_cfrac,
      fourier: Eval_fourier,
      invfourier: Eval_invfourier,
      fouriercoeff: Eval_fouriercoeff,
      fourierseries: Eval_fourierseries,
      fibonacci: Eval_fibonacci,
      harmonic: Eval_harmonic,
      polygamma: Eval_polygamma,
      totient: Eval_totient,
      powermod: Eval_powermod,
      nextprime: Eval_nextprime,
      primes: Eval_primes,
      norm: Eval_norm,
      jacobian: Eval_jacobian,
      gradient: Eval_jacobian,
      hessian: Eval_hessian,
      laplacian: Eval_laplacian,
      lu: Eval_lu,
      qr: Eval_qr,
      cholesky: Eval_cholesky,
      diag: Eval_diag,
      std: stopStdev,
      stddev: stopStdev,
      stdev: stopStdev,
      length: Eval_length,
      append: Eval_append,
      sort: Eval_sort,
      range: Eval_range,
      table: Eval_table,
      map: Eval_map,
      // if(c1, v1, c2, v2, ..., default) is test under the name other CAS use
      if: Eval_test,
      piecewise: Eval_piecewise,
      aspiecewise: Eval_aspiecewise
    };
    Object.keys(SPECIAL).forEach((name) => (table[name] = evalSpecial(name)));
    Object.keys(ALIASES).forEach((name) => {
      table[name] = (p1) => Eval(makeList(symbol(ALIASES[name]), ...(p1 as Cons).tail()));
    });
    table.lambertw = Eval_lambertw; // takes a branch as 2nd argument
  }
  return Object.prototype.hasOwnProperty.call(table, name) ? table[name] : undefined;
}
