"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cancelMultivariate = exports.gcdMultivariate = void 0;
const big_integer_1 = __importDefault(require("big-integer"));
const defs_1 = require("../runtime/defs");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const bignum_1 = require("./bignum");
const mpoly_1 = require("./mpoly");
const multiply_1 = require("./multiply");
const qdiv_1 = require("./qdiv");
const qmul_1 = require("./qmul");
/* gcd of polynomials in several variables with rational coefficients =========

Comparing the factors found in one main variable misses every common factor
that the factorization does not split off, e.g. the 2*y^2+4*z of
(2*y^2+4*z)*(x+1) and (2*y^2+4*z)*(x^2*y-3). Here the polynomials are taken as
polynomials in the first variable whose coefficients are polynomials in the
other ones: gcd = gcd of the contents (recursively, one variable less) times
the gcd of the primitive parts, which the primitive remainder sequence gives
(Euclid with pseudo-division, every remainder divided by its content).

With lex order and the variables before k absent, the terms of a polynomial
are grouped by the exponent of variable k, largest first.

The remainders of coprime polynomials grow quickly, and coprime is what most
internal callers (rationalize, simplify) ask about. So both polynomials are
first evaluated at integers in all variables but one: when the leading
coefficients survive and the images are coprime, so are the primitive parts.
Whatever still gets too big gives up after WORK_LIMIT term products, and gcd()
falls back to comparing terms and factors.
*/
const ord = mpoly_1.ORDERS.lex;
// The heuristic gcd below goes first; this budget is for the remainder
// sequence when it fails.
const WORK_LIMIT = 5e4;
const MAX_EXPANDED = 10;
const POINTS = [
    [3, 7, 11, 13, 17, 19, 23],
    [-5, 2, 29, -3, 31, 37, 41],
];
let work = 0;
function spend(n) {
    work -= n;
    if (work < 0) {
        throw new Error('gcd: too big');
    }
}
const degree = (p, k) => (p.length ? p[0].e[k] : -1);
function mpMul(p, q) {
    spend(p.length * q.length);
    return mpoly_1.mpNormalize(q.reduce((acc, t) => acc.concat(mpoly_1.mpMulTerm(p, t.c, t.e)), []), ord);
}
// f/g, g divides f
function mpDivExact(f, g) {
    const q = [];
    let p = f;
    while (p.length) {
        run_1.check_esc_flag();
        spend(g.length);
        const t = p[0];
        if (!mpoly_1.divides(g[0].e, t.e)) {
            throw new Error('gcd: inexact division');
        }
        const c = qdiv_1.qdiv(t.c, g[0].c);
        const e = t.e.map((x, i) => x - g[0].e[i]);
        q.push({ e, c });
        p = mpoly_1.mpSub(p, mpoly_1.mpMulTerm(g, c, e), ord);
    }
    return q;
}
// The coefficients of p as a polynomial in variable k, highest power first.
function coefficients(p, k) {
    const out = [];
    let d = -1;
    for (const t of p) {
        if (t.e[k] !== d) {
            d = t.e[k];
            out.push([]);
        }
        out[out.length - 1].push({ e: t.e.map((x, i) => (i === k ? 0 : x)), c: t.c });
    }
    return out;
}
const isConstant = (p) => p.length === 1 && p[0].e.every((x) => x === 0);
function content(p, k) {
    const cs = coefficients(p, k);
    let g = cs[0];
    for (const c of cs.slice(1)) {
        if (isConstant(g)) {
            break;
        }
        g = mpGcd(g, c, k + 1);
    }
    return g;
}
const primitivePart = (p, k) => mpoly_1.mpPrimitive(mpDivExact(p, content(p, k)));
// Pseudo-remainder of a by b in variable k, up to a rational factor
function pseudoRemainder(a, b, k) {
    const lb = coefficients(b, k)[0];
    while (degree(a, k) >= degree(b, k)) {
        run_1.check_esc_flag();
        const shift = a[0].e.map((_, i) => (i === k ? degree(a, k) - degree(b, k) : 0));
        const la = coefficients(a, k)[0];
        a = mpoly_1.mpSub(mpMul(a, lb), mpoly_1.mpMulTerm(mpMul(b, la), defs_1.Constants.one, shift), ord);
        // any rational multiple will do, and the numbers stay small
        a = a.length ? mpoly_1.mpPrimitive(a) : a;
    }
    return a;
}
// p as a polynomial in variable k alone, the variables after it set to the
// integers of point; undefined when that lowers the degree
function image(p, k, point) {
    const at = (t) => ({
        e: t.e.map((x, i) => (i === k ? x : 0)),
        c: t.e.reduce((c, x, i) => (i > k ? qmul_1.qmul(c, new defs_1.Num(big_integer_1.default(point[i % point.length]).pow(x))) : c), t.c),
    });
    const q = mpoly_1.mpNormalize(p.map(at), ord);
    return degree(q, k) === degree(p, k) ? q : undefined;
}
function coprimeImages(a, b, k) {
    if (![...a, ...b].some((t) => t.e.some((x, i) => i > k && x > 0))) {
        return false; // one variable: the remainder sequence is the test
    }
    return POINTS.some((point) => {
        const [ia, ib] = [image(a, k, point), image(b, k, point)];
        return ia && ib && degree(mpGcd(ia, ib, k), k) === 0;
    });
}
// gcd of f and g, polynomials in the variables k, k+1, ...; up to a rational
// factor, which the caller fixes
function mpGcd(f, g, k) {
    if (!f.length || !g.length) {
        return f.length ? f : g;
    }
    if (k === f[0].e.length || isConstant(f) || isConstant(g)) {
        return [{ e: f[0].e.map(() => 0), c: defs_1.Constants.one }];
    }
    const c = mpGcd(content(f, k), content(g, k), k + 1);
    let a = primitivePart(f, k);
    let b = primitivePart(g, k);
    if (degree(a, k) < degree(b, k)) {
        [a, b] = [b, a];
    }
    if (coprimeImages(a, b, k)) {
        return c;
    }
    while (b.length && degree(b, k) > 0) {
        const r = pseudoRemainder(a, b, k);
        a = b;
        b = r.length ? primitivePart(r, k) : r;
    }
    // a remainder free of variable k that is not zero: coprime primitive parts
    return b.length ? c : mpMul(c, a);
}
// ---------------------------------------------------------- heuristic gcd
// Heuristic gcd (Char, Geddes, Gonnet; SymPy's default): the last variable is
// set to an integer xi, the gcd of the images (recursively, down to integers)
// is read back as a polynomial in that variable by its symmetric xi-adic
// digits, and with xi > 2 min(|f|,|g|) + 2 a primitive candidate dividing
// both is the gcd. Six values of xi, then undefined and the remainder
// sequence below. Fast for dense polynomials, whose remainders swell.
// f, g: integer coefficients, the variables from n on absent.
function heuGcd(f, g, n) {
    if (!f.length || !g.length) {
        return f.length ? f : g;
    }
    const zeros = f[0].e.map(() => 0);
    const c = igcd(intContent(f), intContent(g));
    if (n === 0) {
        return [{ e: zeros, c: new defs_1.Num(c) }];
    }
    [f, g] = [f, g].map((p) => p.map((t) => ({ e: t.e, c: new defs_1.Num(t.c.a.divide(c)) })));
    const norm = (p) => p.reduce((m, t) => big_integer_1.default.max(m, t.c.a.abs()), big_integer_1.default.zero);
    const [fn, gn] = [norm(f), norm(g)];
    const B = big_integer_1.default.min(fn, gn).multiply(2).add(29);
    let xi = big_integer_1.default.max(big_integer_1.default.min(B, isqrt(B).multiply(99)), big_integer_1.default.min(fn.divide(f[0].c.a.abs()), gn.divide(g[0].c.a.abs())).multiply(2).add(2));
    const k = n - 1;
    for (let attempt = 0; attempt < 6; attempt++) {
        run_1.check_esc_flag();
        const [ff, gg] = [evalAt(f, k, xi), evalAt(g, k, xi)];
        const h = ff.length && gg.length ? heuGcd(ff, gg, k) : undefined;
        if (h) {
            const H = intPrimitive(interpolate(h, k, xi));
            if (H.every((t) => t.e.every((x) => x === 0))) {
                return [{ e: zeros, c: new defs_1.Num(c) }];
            }
            if (divides0(H, f) && divides0(H, g)) {
                return H.map((t) => ({ e: t.e, c: new defs_1.Num(t.c.a.multiply(c)) }));
            }
        }
        xi = xi.multiply(isqrt(isqrt(xi))).multiply(73794).divide(27011);
    }
    return undefined;
}
function igcd(a, b) {
    a = a.abs();
    b = b.abs();
    while (!b.isZero()) {
        [a, b] = [b, a.mod(b)];
    }
    return a;
}
const intContent = (p) => p.reduce((g, t) => (g.isUnit() ? g : igcd(g, t.c.a)), big_integer_1.default.zero);
function intPrimitive(p) {
    const c = intContent(p);
    const s = p[0].c.a.isNegative() ? c.negate() : c;
    return p.map((t) => ({ e: t.e, c: new defs_1.Num(t.c.a.divide(s)) }));
}
function isqrt(n) {
    if (n.lesser(2)) {
        return n;
    }
    let x = n;
    let y = x.add(1).divide(2);
    while (y.lesser(x)) {
        x = y;
        y = x.add(n.divide(x)).divide(2);
    }
    return x;
}
// integer polynomials sorted in lex, equal monomials summed
function intNormalize(p) {
    const out = [];
    for (const t of [...p].sort((s, t) => ord(t.e, s.e))) {
        const last = out[out.length - 1];
        if (last && ord(last.e, t.e) === 0) {
            out[out.length - 1] = { e: last.e, c: new defs_1.Num(last.c.a.add(t.c.a)) };
        }
        else {
            out.push(t);
        }
    }
    return out.filter((t) => !t.c.a.isZero());
}
// p with variable k set to xi
const evalAt = (p, k, xi) => intNormalize(p.map((t) => ({ e: t.e.map((x, i) => (i === k ? 0 : x)), c: new defs_1.Num(t.c.a.multiply(xi.pow(t.e[k]))) })));
// the polynomial in variable k whose value at xi is h, by the symmetric
// remainders of the coefficients of h
function interpolate(h, k, xi) {
    const out = [];
    const half = xi.divide(2);
    for (let i = 0; h.length; i++) {
        run_1.check_esc_flag();
        const next = [];
        for (const t of h) {
            let r = t.c.a.mod(xi);
            if (r.isNegative()) {
                r = r.add(xi);
            }
            if (r.greater(half)) {
                r = r.subtract(xi);
            }
            if (!r.isZero()) {
                out.push({ e: t.e.map((x, j) => (j === k ? i : x)), c: new defs_1.Num(r) });
            }
            const q = t.c.a.subtract(r).divide(xi);
            if (!q.isZero()) {
                next.push({ e: t.e, c: new defs_1.Num(q) });
            }
        }
        h = next;
    }
    return intNormalize(out);
}
// d divides p (exact division over Q, d primitive so over Z as well)
function divides0(d, p) {
    if (d[0].e.some((x, i) => x > Math.max(...p.map((t) => t.e[i])))) {
        return false;
    }
    try {
        mpDivExact(p, d);
        return true;
    }
    catch (error) {
        run_1.check_esc_flag();
        return false;
    }
}
// Symbols in the order x, y, z, t, s, then by name, so that the result does
// not depend on the order of the arguments and gcd(a^2-x^2,x-a) is x-a.
function sortKey(v) {
    const i = ['x', 'y', 'z', 't', 's'].indexOf(v.toString());
    return i < 0 ? '1' + v : '0' + i;
}
// The gcd of two polynomials with rational coefficients in two or more
// symbols, at least one of them a sum and the other one a sum or a monomial:
// primitive with a positive leading coefficient, times the gcd of the numeric
// contents. undefined for anything else (functions, symbolic or fractional
// exponents, floats, factored arguments, which keep their factors).
function gcdMultivariate(p1, p2) {
    // no sum inside a product or power: toMPoly would expand it
    const monomial = (p) => (defs_1.ismultiply(p) ? p.tail() : [p]).every((f) => !defs_1.iscons(f) || (defs_1.ispower(f) && !defs_1.iscons(defs_1.cadr(f))));
    if ((!defs_1.isadd(p1) && !defs_1.isadd(p2)) ||
        ![p1, p2].every((p) => defs_1.isadd(p) || monomial(p))) {
        return;
    }
    const vars = [];
    symbol_1.collectUserSymbols(p1, vars);
    symbol_1.collectUserSymbols(p2, vars);
    if (vars.length < 2) {
        return;
    }
    vars.sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
    let P;
    let G;
    try {
        P = [p1, p2].map((p) => mpoly_1.toMPoly(p, vars, ord));
        G = primitiveGcd(P[0], P[1], vars.length);
    }
    catch (error) {
        // not polynomials, or too big; a time limit that has passed stops again
        run_1.check_esc_flag();
        return;
    }
    const numeric = P.map((p) => p.map((t) => t.c).reduce(bignum_1.gcd_numbers));
    return multiply_1.multiply(bignum_1.gcd_numbers(numeric[0], numeric[1]), mpoly_1.fromMPoly(G, vars));
}
exports.gcdMultivariate = gcdMultivariate;
// primitive with a positive leading coefficient; throws when it gets too big
function primitiveGcd(p, q, n) {
    const [F0, F1] = [p, q].map(mpoly_1.mpPrimitive);
    work = Infinity; // the trial divisions of heuGcd
    const H = heuGcd(F0, F1, n);
    work = WORK_LIMIT;
    const G = mpoly_1.mpPrimitive(H !== null && H !== void 0 ? H : mpGcd(F0, F1, 0));
    return G[0].c.a.isNegative() ? mpoly_1.mpMulTerm(G, defs_1.Constants.negOne, G[0].e.map(() => 0)) : G;
}
// num/denom without its common factor, for polynomials in several symbols
// with rational coefficients (pi counts as a symbol); undefined when there is
// none. Factored arguments are expanded.
// shortcut: no power of a sum above MAX_EXPANDED is, cancel factor by factor
// if such quotients matter.
function cancelMultivariate(num, denom) {
    const hugePower = (p) => defs_1.iscons(p) &&
        ((defs_1.ispower(p) && defs_1.isadd(defs_1.cadr(p)) && !(bignum_1.nativeInt(defs_1.caddr(p)) <= MAX_EXPANDED)) ||
            p.tail().some(hugePower));
    if (hugePower(num) || hugePower(denom)) {
        return;
    }
    const vars = [];
    symbol_1.collectUserSymbols(num, vars);
    symbol_1.collectUserSymbols(denom, vars);
    vars.sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
    vars.push(symbol_1.symbol(defs_1.PI));
    try {
        const P = [num, denom].map((p) => mpoly_1.toMPoly(p, vars, ord));
        const G = primitiveGcd(P[0], P[1], vars.length);
        if (G[0].e.every((x) => x === 0)) {
            return;
        }
        work = Infinity; // G divides both
        const [n, d] = P.map((p) => mpoly_1.fromMPoly(mpDivExact(p, G), vars));
        // one fraction, not one per term of n
        return defs_1.isrational(d) ? multiply_1.divide(n, d) : defs_1.noexpand(multiply_1.divide, n, d);
    }
    catch (error) {
        run_1.check_esc_flag();
        return;
    }
}
exports.cancelMultivariate = cancelMultivariate;
