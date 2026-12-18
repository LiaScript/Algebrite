"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkBuiltinArgCounts = void 0;
const symbol_1 = require("../runtime/symbol");
const misc_1 = require("./misc");
// How many arguments a builtin takes: 'names' or 'names|min' or
// 'names|min|max'. The functions read the arguments they know and nothing
// else, so round(2.567,2) was round(2.567). Not listed: functions that take
// any number and those that check it themselves.
const ARITY = [
    `abs adj approxratio arccos arccosh arcsin arcsinh arctan arctanh arg atomize binding
   ceiling circexp condense conj cos cosh curl denominator det dimensionof div
   divisors eigen eigenval eigenvalues eigenvec eigenvectors exp expcos expsin
   factorial floor hilbert imag inv invg isinteger isnegative isnonzero
   ispositive isprime isreal lookup matrixrank not nullspace number numerator
   polar prime rank rationalize real rect rref sgn shape simplify sin sinh sqrt
   tan tanh trigexpand trigsimp|1`,
    'apart decomp deg dim expand factorpoly float leading log nroots partfrac roots round|1|2',
    'units|0|1',
    'binomial choose convert cross mod power quantity testeq testge testgt testle testlt|2',
    'coeff quotient resultant|2|3',
    'at cofactor subst|3',
    'contract nsolve solve transpose|1|3'
];
function checkBuiltinArgCounts() {
    ARITY.forEach((line) => {
        const [names, min, max = min] = line.split('|');
        names.split(/\s+/).forEach((name) => {
            const sym = symbol_1.symbol(name);
            const f = sym.keyword;
            sym.keyword = (p1) => {
                misc_1.checkArgCount(p1, Number(min), Number(max));
                return f(p1);
            };
        });
    });
}
exports.checkBuiltinArgCounts = checkBuiltinArgCounts;
