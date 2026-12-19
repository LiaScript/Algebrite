"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.besselK = exports.besselI = exports.yn = exports.jn = exports.append = exports.isalnumorunderscore = exports.isalpha = exports.isdigit = exports.isspace = exports.clear_term = exports.doubleToReasonableString = exports.strcmp = void 0;
const bignum_1 = require("../sources/bignum");
const gamma_1 = require("../sources/gamma");
const is_1 = require("../sources/is");
const list_1 = require("../sources/list");
const defs_1 = require("./defs");
const run_1 = require("./run");
const symbol_1 = require("./symbol");
function strcmp(str1, str2) {
    if (str1 === str2) {
        return 0;
    }
    else if (str1 > str2) {
        return 1;
    }
    else {
        return -1;
    }
}
exports.strcmp = strcmp;
function doubleToReasonableString(d, bigRepr) {
    // when generating code, print out
    // the standard JS Number printout
    let stringRepresentation;
    if (defs_1.defs.codeGen || defs_1.defs.fullDoubleOutput) {
        return '' + d;
    }
    // the digits of float(x, n), already rounded to length
    if (bigRepr !== undefined) {
        return defs_1.defs.printMode === defs_1.PRINTMODE_LATEX
            ? bigRepr.replace(/\*10\^\(?(-?\d+)\)?/, ' \\cdot 10^{$1}')
            : bigRepr;
    }
    // float overflow: print like the inf symbol, not as JS "Infinity.0"
    if (d === Infinity || d === -Infinity) {
        const name = defs_1.defs.printMode === defs_1.PRINTMODE_LATEX ? '\\infty' : 'inf';
        return d < 0 ? '-' + name : name;
    }
    if (is_1.isZeroAtomOrTensor(symbol_1.get_binding(symbol_1.symbol(defs_1.FORCE_FIXED_PRINTOUT)))) {
        stringRepresentation = '' + d;
        // manipulate the string so that it can be parsed by
        // Algebrite (something like 1.23e-123 wouldn't cut it because
        // that would be parsed as 1.23*e - 123)
        if (defs_1.defs.printMode === defs_1.PRINTMODE_LATEX) {
            // 1.0\mathrm{e}{-10} looks much better than the plain 1.0e-10
            if (/\d*\.\d*e.*/gm.test(stringRepresentation)) {
                stringRepresentation = stringRepresentation.replace(/e(.*)/gm, '\\mathrm{e}{$1}');
            }
            else {
                // if there is no dot in the mantissa, add it so we see it's
                // a double and not a perfect number
                // e.g. 1e-10 becomes 1.0\mathrm{e}{-10}
                stringRepresentation = stringRepresentation.replace(/(\d+)e(.*)/gm, '$1.0\\mathrm{e}{$2}');
            }
        }
        else {
            if (/\d*\.\d*e.*/gm.test(stringRepresentation)) {
                stringRepresentation = stringRepresentation.replace(/e(.*)/gm, '*10^($1)');
            }
            else {
                // if there is no dot in the mantissa, add it so we see it's
                // a double and not a perfect number
                // e.g. 1e-10 becomes 1.0e-10
                stringRepresentation = stringRepresentation.replace(/(\d+)e(.*)/gm, '$1.0*10^($2)');
            }
        }
    }
    else {
        const maxFixedPrintoutDigits = bignum_1.nativeInt(symbol_1.get_binding(symbol_1.symbol(defs_1.MAX_FIXED_PRINTOUT_DIGITS)));
        // Fixed notation would show fewer than 3 significant digits below
        // 10^(3-digits) (1e-7 printed as 0.000000..., which reads as zero),
        // and doubles no longer hold every integer digit from 10^15 on.
        const abs = Math.abs(d);
        if (abs !== 0 &&
            (abs < Math.pow(10, Math.min(3 - maxFixedPrintoutDigits, -1)) || abs >= 1e15)) {
            return scientificString(d, maxFixedPrintoutDigits);
        }
        stringRepresentation = '' + d.toFixed(maxFixedPrintoutDigits);
        // remove any trailing zeroes after the dot
        // see https://stackoverflow.com/questions/26299160/using-regex-how-do-i-remove-the-trailing-zeros-from-a-decimal-number
        stringRepresentation = stringRepresentation.replace(/(\.\d*?[1-9])0+$/gm, '$1');
        // in case there are only zeroes after the dot, removes the dot too
        stringRepresentation = stringRepresentation.replace(/\.0+$/gm, '');
        // we actually want to give a hint to user that
        // it's a double, so add a trailing ".0" if there
        // is no decimal point
        if (stringRepresentation.indexOf('.') === -1) {
            stringRepresentation += '.0';
        }
        if (parseFloat(stringRepresentation) !== d) {
            stringRepresentation = d.toFixed(maxFixedPrintoutDigits) + '...';
        }
    }
    return stringRepresentation;
}
exports.doubleToReasonableString = doubleToReasonableString;
// 1.5*10^(-7) (1.5 \cdot 10^{-7} in LaTeX), with the same number of
// mantissa decimals and the same "..." marker for rounding as fixed output
function scientificString(d, digits) {
    const [rounded, exp] = d.toExponential(digits).split('e');
    let mantissa = rounded
        .replace(/(\.\d*?[1-9])0+$/, '$1')
        .replace(/\.0+$/, '.0');
    if (parseFloat(`${mantissa}e${exp}`) !== d) {
        mantissa = rounded + '...';
    }
    const e = parseInt(exp, 10);
    if (defs_1.defs.printMode === defs_1.PRINTMODE_LATEX) {
        return `${mantissa} \\cdot 10^{${e}}`;
    }
    return `${mantissa}*10^${e < 0 ? `(${e})` : e}`;
}
// does nothing
function clear_term() { }
exports.clear_term = clear_term;
// s is a string here anyways
function isspace(s) {
    if (s == null) {
        return false;
    }
    return (s === ' ' ||
        s === '\t' ||
        s === '\n' ||
        s === '\v' ||
        s === '\f' ||
        s === '\r');
}
exports.isspace = isspace;
function isdigit(str) {
    if (str == null) {
        return false;
    }
    return /^\d+$/.test(str);
}
exports.isdigit = isdigit;
function isalpha(str) {
    if (str == null) {
        return false;
    }
    //Check for non-alphabetic characters and space
    return str.search(/[^A-Za-z]/) === -1;
}
exports.isalpha = isalpha;
function isalphaOrUnderscore(str) {
    if (str == null) {
        return false;
    }
    //Check for non-alphabetic characters and space
    return str.search(/[^A-Za-z_]/) === -1;
}
function isunderscore(str) {
    if (str == null) {
        return false;
    }
    return str.search(/_/) === -1;
}
function isalnumorunderscore(str) {
    if (str == null) {
        return false;
    }
    return isalphaOrUnderscore(str) || isdigit(str);
}
exports.isalnumorunderscore = isalnumorunderscore;
// Append one list to another.
function append(p1, p2) {
    // from https://github.com/gbl08ma/eigenmath/blob/8be989f00f2f6f37989bb7fd2e75a83f882fdc49/src/append.cpp
    const arr = [];
    if (defs_1.iscons(p1)) {
        arr.push(...p1);
    }
    if (defs_1.iscons(p2)) {
        arr.push(...p2);
    }
    return list_1.makeList(...arr);
}
exports.append = append;
// Integer-order Bessel functions.
// J for abs(x) >= 25 by Hankel's expansion when it converges (see hankel).
// Else for abs(n) <= abs(x): (1/2pi) int_0^2pi cos(n t - x sin t) dt, the
// trapezoidal rule is exponentially accurate for this periodic integrand.
// For abs(n) > abs(x) J is small (J_20(0.01) ~ 1e-66) and the integral
// only gives rounding noise: Miller's backward recurrence instead.
function jn(n, x) {
    if (!Number.isInteger(n) && Number.isFinite(n)) {
        return fractionalJY(n, x)[0];
    }
    if (x === 0) {
        return n === 0 ? 1 : 0;
    }
    if (!Number.isFinite(x) || !Number.isFinite(n)) {
        return 0; // the limit for either; the loops below would not end
    }
    // J_(-n) = (-1)^n J_n, J_n(-x) = (-1)^n J_n(x)
    const sign = n % 2 !== 0 && n < 0 !== x < 0 ? -1 : 1;
    const [order, a] = [Math.abs(n), Math.abs(x)];
    const big = a >= 25 ? hankel(order, a) : undefined;
    if (big) {
        return sign * big[0];
    }
    if (order > a) {
        return sign * millerJ(order, a);
    }
    const m = 2 * Math.ceil(Math.abs(x) + Math.abs(n)) + 64;
    let sum = 0;
    for (let k = 0; k < m; k++) {
        run_1.check_esc_flag();
        const t = (2 * Math.PI * k) / m;
        sum += Math.cos(n * t - x * Math.sin(t));
    }
    return sum / m;
}
exports.jn = jn;
// J_n(x) for n > x > 0: J_(k-1) = 2k/x J_k - J_(k+1) downwards from an
// even start m far above n with arbitrary values, normalised by
// J_0 + 2 (J_2 + J_4 + ...) = 1 (Numerical Recipes' bessj); rescaled
// against overflow, so tiny values keep their relative accuracy.
function millerJ(n, x) {
    const m = 2 * Math.floor((n + Math.floor(Math.sqrt(160 * n)) + Math.ceil(x)) / 2) + 2;
    let above = 0;
    let here = 1;
    let sum = 0;
    let answer = 0;
    for (let j = m; j > 0; j--) {
        run_1.check_esc_flag();
        const below = ((2 * j) / x) * here - above;
        above = here;
        here = below;
        if (Math.abs(here) > 1e250) {
            here *= 1e-250;
            above *= 1e-250;
            answer *= 1e-250;
            sum *= 1e-250;
        }
        // here is J_(j-1) now
        if ((j - 1) % 2 === 0 && j > 1) {
            sum += here;
        }
        if (j - 1 === n) {
            answer = here;
        }
    }
    return answer / (2 * sum + here);
}
// Y (x > 0), with Y_(-n) = (-1)^n Y_n. For x >= 25 Hankel's asymptotic
// expansion when it converges (see hankel); else the integral representation
//   (1/pi) int_0^pi sin(x sin t - n t) dt
//   - (1/pi) int_0^inf (e^(n t) + (-1)^n e^(-n t)) e^(-x sinh t) dt
// by tanh-sinh quadrature, the second integral cut off where its integrand
// is below e^-50 of its scale. About 15 digits away from the zeros of Y.
function yn(n, x) {
    if (!(x > 0)) {
        run_1.stop('bessely: x must be positive');
    }
    if (!Number.isInteger(n) && Number.isFinite(n)) {
        return fractionalJY(n, x)[1];
    }
    if (x === Infinity) {
        return 0;
    }
    const sign = n < 0 && n % 2 !== 0 ? -1 : 1;
    n = Math.abs(n);
    const big = x >= 25 ? hankel(n, x) : undefined;
    if (big) {
        return sign * big[1];
    }
    const first = tanhSinh((t) => Math.sin(x * Math.sin(t) - n * t), 0, Math.PI);
    let T = 1;
    while (x * Math.sinh(T) - n * T < 50) {
        T += 1;
    }
    const parity = n % 2 ? -1 : 1;
    const second = tanhSinh((t) => (Math.exp(n * t) + parity * Math.exp(-n * t)) * Math.exp(-x * Math.sinh(t)), 0, T);
    return (sign * (first - second)) / Math.PI;
}
exports.yn = yn;
// sin(pi n) and cos(pi n) from the distance to the next integer: exactly 0
// where they are, and right beside an integer
function sinPi(n) {
    const whole = Math.round(n);
    return (whole % 2 ? -1 : 1) * Math.sin(Math.PI * (n - whole));
}
const cosPi = (n) => sinPi(n + 0.5);
// [J_n(x), Y_n(x)] for x > 0 and an n that is no integer: both at m = n mod 1
// and m+1, then f_(k+1) = 2k/x f_k - f_(k-1), upwards for Y and up to k = x
// for J. Above that J is small: downwards as in millerJ, or its power series,
// which has no large terms for x^2/4 <= n+1. Orders below 0 by reflection.
function fractionalJY(n, x) {
    if (x === Infinity) {
        return [0, 0];
    }
    if (n < 0) {
        const [J, Y] = fractionalJY(-n, x);
        const [c, s] = [cosPi(n), sinPi(-n)];
        return [(c && c * J) - s * Y, s * J + (c && c * Y)]; // c = 0 beside Y = -inf
    }
    const m = n % 1;
    const start = [m, m + 1].map((k) => hankelOrIntegral(k, x));
    const up = (f) => {
        let [a, b] = f;
        for (let k = m + 1; k < n + 0.5; k++) {
            run_1.check_esc_flag();
            [a, b] = [b, b === -Infinity ? b : ((2 * k) / x) * b - a];
        }
        return a;
    };
    const Y = up(start.map((f) => f[1]));
    if ((x * x) / 4 <= n + 1) {
        return [besselSeries(n, x, -1), Y];
    }
    if (n <= x) {
        return [up(start.map((f) => f[0])), Y];
    }
    let [above, here, answer] = [0, 1, 0];
    for (let k = n + Math.floor(Math.sqrt(160 * n)) + 10; k > m + 0.5; k--) {
        run_1.check_esc_flag();
        // k runs over n plus integers
        [above, here] = [here, ((2 * k) / x) * here - above]; // J_(k-1)
        if (Math.abs(here) > 1e250) {
            [above, here, answer] = [above, here, answer].map((v) => v * 1e-250);
        }
        if (Math.abs(k - 1 - n) < 0.5) {
            answer = here;
        }
    }
    const [J0, J1] = start.map((f) => f[0]);
    return [Math.abs(J0) > Math.abs(J1) ? answer * (J0 / here) : answer * (J1 / above), Y];
}
// Schlaefli's integrals for 0 < n < 2, see yn
function hankelOrIntegral(n, x) {
    const big = x >= 25 ? hankel(n, x) : undefined;
    if (big) {
        return big;
    }
    let T = 1;
    while (x * Math.sinh(T) - n * T < 50) {
        T += 1;
    }
    const wave = (f) => tanhSinh((t) => f(n * t - x * Math.sin(t)), 0, Math.PI);
    const tail = (sign) => tanhSinh((t) => Math.exp(sign * n * t - x * Math.sinh(t)), 0, T);
    const down = tail(-1);
    return [
        (wave(Math.cos) - sinPi(n) * down) / Math.PI,
        (-wave(Math.sin) - tail(1) - cosPi(n) * down) / Math.PI
    ];
}
// [J_n(x), Y_n(x)] for large x > 0: sqrt(2/(pi x)) times P cos(c) - Q sin(c)
// and P sin(c) + Q cos(c), c = x - n pi/2 - pi/4, with
// a_k = prod_(j<=k) (4n^2 - (2j-1)^2) / (k! (8x)^k) in P (even k, signs
// alternating) and Q (odd k), summed while the terms decrease. The series
// diverges; the error is about the smallest term, e^(-2x) for x >> n^2.
// undefined when that term stays above 1e-16 (x not large enough for n).
function hankel(n, x) {
    const mu = 4 * n * n;
    let P = 1;
    let Q = 0;
    let a = 1;
    for (let k = 1; k < 1000; k++) {
        const next = (a * (mu - (2 * k - 1) * (2 * k - 1))) / (k * 8 * x);
        if (next === 0) {
            a = 0; // n = 3/2, ...: the sum is finite
            break;
        }
        if (Math.abs(next) >= Math.abs(a)) {
            break;
        }
        a = next;
        // P = 1 - a2 + a4 - ..., Q = a1 - a3 + ...
        const term = k % 4 === 1 || k % 4 === 0 ? a : -a;
        if (k % 2) {
            Q += term;
        }
        else {
            P += term;
        }
    }
    if (Math.abs(a) > 1e-16) {
        return undefined;
    }
    // sin(x - phi) from sin(x) and cos(x): x - phi would round for large x
    const phi = (n % 4) * (Math.PI / 2) + Math.PI / 4;
    const [sx, cx] = [Math.sin(x), Math.cos(x)];
    const sinC = sx * Math.cos(phi) - cx * Math.sin(phi);
    const cosC = cx * Math.cos(phi) + sx * Math.sin(phi);
    const scale = Math.sqrt(2 / (Math.PI * x));
    return [scale * (P * cosC - Q * sinC), scale * (P * sinC + Q * cosC)];
}
// I_n(x), n an integer or x > 0: Hankel's expansion for large x, exp(x)/sqrt(2 pi x)
// times sum (-1)^k a_k, else the power series. All its terms are positive, so
// it loses no digits, also for large x; scaled against over- and underflow.
function besselI(n, x) {
    if (n < 0 && n % 1) {
        return besselI(-n, x) + (2 / Math.PI) * sinPi(-n) * besselK(n, x);
    }
    n = Math.abs(n);
    const a = Math.abs(x);
    const sign = x < 0 && n % 2 ? -1 : 1;
    if (a === 0) {
        return n === 0 ? 1 : 0;
    }
    if (a === Infinity || n === Infinity) {
        return n === Infinity ? 0 : sign * Infinity;
    }
    // the size exp(r+n*log(x/(n+r)))/sqrt(2 pi r), r = sqrt(n^2+x^2)
    const r = Math.hypot(n, a);
    const size = r + n * Math.log(a / (n + r)) - Math.log(2 * Math.PI * r) / 2;
    if (size > 712) {
        return sign * Infinity;
    }
    if (size < -760) {
        return 0;
    }
    if (a >= 25) {
        let term = 1;
        let sum = 1;
        for (let k = 1; Math.abs(term) > 1e-17; k++) {
            const next = (term * (Math.pow((2 * k - 1), 2) - 4 * n * n)) / (k * 8 * a);
            if (Math.abs(next) >= Math.abs(term)) {
                sum = NaN;
                break;
            }
            term = next;
            sum += term;
        }
        if (!Number.isNaN(sum)) {
            return sign * Math.exp(a / 2) * (sum / Math.sqrt(2 * Math.PI * a)) * Math.exp(a / 2);
        }
    }
    return sign * besselSeries(n, a, 1);
}
exports.besselI = besselI;
// sum s^k (x/2)^(2k+n)/(k! Gamma(n+k+1)) for n >= 0, x > 0
function besselSeries(n, a, s) {
    const [BIG, LOG_BIG] = [Math.pow(2, 800), 800];
    let scale = 0; // the value is sum*2^scale
    const m = n % 1;
    let term = m ? Math.pow((a / 2), m) / gamma_1.lanczos(m + 1) : 1;
    for (let k = m + 1; k < n + 0.5; k++) {
        run_1.check_esc_flag();
        term *= a / 2 / k;
        if (term < 1 / BIG) {
            term *= BIG;
            scale -= LOG_BIG;
        }
        else if (term > BIG) {
            term /= BIG;
            scale += LOG_BIG;
        }
    }
    let sum = term;
    for (let k = 1; Math.abs(term) > 1e-17 * sum; k++) {
        run_1.check_esc_flag();
        term *= s * (a / 2 / k) * (a / 2 / (n + k));
        sum += term;
        if (sum > BIG) {
            sum /= BIG;
            term /= BIG;
            scale += LOG_BIG;
        }
    }
    return sum * Math.pow(2, (scale / 2)) * Math.pow(2, (scale / 2));
}
// K_n(x) = int_0^inf exp(-x cosh t) cosh(n t) dt for x > 0, any real n. The
// exponent n t - x cosh t has its maximum at T = arsinh(n/x); it is taken out,
// and the integral is cut there, where the quadrature is densest.
function besselK(n, x) {
    if (!(x > 0)) {
        run_1.stop('besselk: x must be positive');
    }
    n = Math.abs(n);
    if (x === Infinity) {
        return 0;
    }
    if (n === Infinity) {
        return Infinity;
    }
    const T = Math.asinh(n / x);
    const size = n * T - Math.hypot(n, x);
    if (size < -760) {
        return 0;
    }
    if (size > 720) {
        return Infinity;
    }
    const below = (t) => n * (t - T) - 2 * x * Math.sinh((t + T) / 2) * Math.sinh((t - T) / 2);
    const f = (t) => Math.exp(below(t)) * (1 + Math.exp(-2 * n * t));
    let end = T + 1;
    while (below(end) > -50) {
        end += 1;
    }
    let begin = T;
    while (begin > 0 && below(begin) > -50) {
        begin -= 1;
    }
    const sum = (T ? tanhSinh(f, Math.max(begin, 0), T) : 0) + tanhSinh(f, T, end);
    return Math.exp(size / 2) * (sum / 2) * Math.exp(size / 2);
}
exports.besselK = besselK;
// int_a^b f by the tanh-sinh (double exponential) rule, the step halved
// until two levels agree to 1e-15 of int abs(f); exponentially accurate for
// an f analytic on [a,b], oscillating ones need the finer levels.
function tanhSinh(f, a, b) {
    const c = (a + b) / 2;
    const d = (b - a) / 2;
    const TMAX = 4;
    let h = 0.5;
    let sum = 0;
    let abs = 0;
    const add = (t) => {
        const u = (Math.PI / 2) * Math.sinh(t);
        const ch = Math.cosh(u);
        const w = (d * (Math.PI / 2) * Math.cosh(t)) / (ch * ch);
        const v = w * f(c + d * Math.tanh(u));
        sum += v;
        abs += Math.abs(v);
    };
    add(0);
    for (let k = 1; k * h <= TMAX; k++) {
        add(k * h);
        add(-k * h);
    }
    let I = h * sum;
    let last = Infinity;
    for (let level = 1; level <= 16; level++) {
        h /= 2;
        for (let k = 1; k * h <= TMAX; k += 2) {
            add(k * h);
            add(-k * h);
        }
        const next = h * sum;
        const change = Math.abs(next - I) / (h * abs);
        // what does not shrink any more is rounding
        if (level >= 3 && (change <= 1e-15 || (change <= 1e-14 && change >= last))) {
            return next;
        }
        [I, last] = [next, change];
    }
    return I;
}
