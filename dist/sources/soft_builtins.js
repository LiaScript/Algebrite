"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.softBuiltin = void 0;
const defs_1 = require("../runtime/defs");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const arctan_1 = require("./arctan");
const besseli_1 = require("./besseli");
const besselk_1 = require("./besselk");
const eval_1 = require("./eval");
const fourier_1 = require("./fourier");
const gamma_1 = require("./gamma");
const linalg_1 = require("./linalg");
const list_1 = require("./list");
const lists_1 = require("./lists");
const numbers_1 = require("./numbers");
const piecewise_1 = require("./piecewise");
const special_1 = require("./special");
const test_1 = require("./test");
const zeta_1 = require("./zeta");
// Names of other systems for the same function. Without them asin(1/2) comes
// back as it is, like any unknown f(1/2).
const ALIASES = {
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
function stopStdev(p1) {
    return run_1.stop(`${defs_1.car(p1)}: use ssd (sample, n-1) or sd (population, n)`);
}
// Builtins that a user definition overrides. They are not keywords: the
// names stay free for variables (gamma, beta) and for functions of the
// user's own (the laplacian in spherical coordinates of the hydrogen
// example). Eval_user_function looks a name up here when it has no binding.
let table;
function softBuiltin(name) {
    if (!table) {
        // built on first use: the modules import each other in a cycle
        table = {
            arccot: arctan_1.Eval_arccot,
            gamma: gamma_1.Eval_gamma,
            zeta: zeta_1.Eval_zeta,
            bernoulli: zeta_1.Eval_bernoulli,
            besseli: besseli_1.Eval_besseli,
            besselk: besselk_1.Eval_besselk,
            beta: special_1.Eval_beta,
            chebyshevt: special_1.evalChebyshev('chebyshevt'),
            chebyshevu: special_1.evalChebyshev('chebyshevu'),
            cfrac: special_1.Eval_cfrac,
            fourier: fourier_1.Eval_fourier,
            invfourier: fourier_1.Eval_invfourier,
            fouriercoeff: fourier_1.Eval_fouriercoeff,
            fourierseries: fourier_1.Eval_fourierseries,
            fibonacci: numbers_1.Eval_fibonacci,
            harmonic: numbers_1.Eval_harmonic,
            polygamma: special_1.Eval_polygamma,
            totient: numbers_1.Eval_totient,
            powermod: numbers_1.Eval_powermod,
            nextprime: numbers_1.Eval_nextprime,
            primes: numbers_1.Eval_primes,
            norm: linalg_1.Eval_norm,
            jacobian: linalg_1.Eval_jacobian,
            gradient: linalg_1.Eval_jacobian,
            hessian: linalg_1.Eval_hessian,
            laplacian: linalg_1.Eval_laplacian,
            lu: linalg_1.Eval_lu,
            qr: linalg_1.Eval_qr,
            cholesky: linalg_1.Eval_cholesky,
            diag: linalg_1.Eval_diag,
            std: stopStdev,
            stddev: stopStdev,
            stdev: stopStdev,
            length: lists_1.Eval_length,
            append: lists_1.Eval_append,
            sort: lists_1.Eval_sort,
            range: lists_1.Eval_range,
            table: lists_1.Eval_table,
            map: lists_1.Eval_map,
            // if(c1, v1, c2, v2, ..., default) is test under the name other CAS use
            if: test_1.Eval_test,
            piecewise: piecewise_1.Eval_piecewise,
            aspiecewise: piecewise_1.Eval_aspiecewise
        };
        Object.keys(special_1.SPECIAL).forEach((name) => (table[name] = special_1.evalSpecial(name)));
        Object.keys(ALIASES).forEach((name) => {
            table[name] = (p1) => eval_1.Eval(list_1.makeList(symbol_1.symbol(ALIASES[name]), ...p1.tail()));
        });
        table.lambertw = special_1.Eval_lambertw; // takes a branch as 2nd argument
    }
    return Object.prototype.hasOwnProperty.call(table, name) ? table[name] : undefined;
}
exports.softBuiltin = softBuiltin;
