import { run } from '../runtime/run';
import { setup_test, test } from '../test-harness';

// laplace, fourier, their inverses and Fourier series against their
// integrals, computed outside of Algebrite with complex numbers of its own.

type Complex = [number, number];
type Env = { [name: string]: number };
type Node = (env: Env) => Complex;

const add = ([a, b]: Complex, [c, d]: Complex): Complex => [a + c, b + d];
const mul = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c];
const scale = (k: number, [a, b]: Complex): Complex => [k * a, k * b];
const inverse = ([a, b]: Complex): Complex => [a / (a * a + b * b), -b / (a * a + b * b)];
const exp = ([a, b]: Complex): Complex => [Math.exp(a) * Math.cos(b), Math.exp(a) * Math.sin(b)];
const size = ([a, b]: Complex) => Math.hypot(a, b);

function pow(z: Complex, [p, q]: Complex): Complex {
  if (q === 0 && Number.isInteger(p) && Math.abs(p) < 20) {
    let r: Complex = [1, 0];
    for (let k = 0; k < Math.abs(p); k++) {
      r = mul(r, z);
    }
    return p < 0 ? inverse(r) : r;
  }
  return size(z) === 0 ? [0, 0] : exp(mul([p, q], [Math.log(size(z)), Math.atan2(z[1], z[0])]));
}

// an impulse is a narrow bell curve here
const WIDTH = 0.01;
const bell = (u: number) => Math.exp((-u * u) / (2 * WIDTH * WIDTH)) / (WIDTH * Math.sqrt(2 * Math.PI));
const real = (f: (u: number) => number) => ([a, b]: Complex): Complex => [Math.abs(b) < 1e-12 ? f(a) : NaN, 0];
function area(f: (x: number) => number, b: number, n: number): number {
  let total = 0;
  for (let k = 0; k < n; k++) {
    total += f(((k + 0.5) * b) / n);
  }
  return (total * b) / n;
}
function erf(u: number): number {
  return (2 / Math.sqrt(Math.PI)) * area((x) => Math.exp(-x * x), Math.min(u, 6), 300);
}
const half = (z: Complex, s: 1 | -1) => scale(0.5, add(exp(z), scale(s, exp(scale(-1, z)))));
const I: Complex = [0, 1];
const FUNCTIONS: { [name: string]: (z: Complex, y?: Complex) => Complex } = {
  exp,
  sqrt: (z) => pow(z, [0.5, 0]),
  cosh: (z) => half(z, 1),
  sinh: (z) => half(z, -1),
  tanh: (z) => mul(half(z, -1), inverse(half(z, 1))),
  cos: (z) => half(mul(I, z), 1),
  sin: (z) => mul([0, -1], half(mul(I, z), -1)),
  tan: real(Math.tan),
  arctan: real(Math.atan),
  log: real(Math.log),
  abs: (z) => [size(z), 0],
  sgn: real(Math.sign),
  heaviside: real((u) => (u > 0 ? 1 : 0)),
  dirac: real(bell),
  erf: real(erf),
  erfc: real((u) => 1 - erf(u)),
  // Gamma(p) = Gamma(p+1)/p, the integrand of Gamma(p+1) is 0 at 0
  Gamma: real((p) => area((x) => x ** p * Math.exp(-x), 40, 4000) / p),
  Si: real((u) => area((x) => Math.sin(x) / x, u, 2000)),
  Ci: real((u) => 0.5772156649015329 + Math.log(u) + area((x) => (Math.cos(x) - 1) / x, u, 2000)),
  Ei: real((u) => 0.5772156649015329 + Math.log(Math.abs(u)) + area((x) => Math.expm1(x) / x, u, 2000)),
  digamma: real((u) => (u === 1 ? -0.5772156649015329 : NaN)),
  besselj: ([n], [x]) => [area((u) => Math.cos(n * u - x * Math.sin(u)), Math.PI, 60) / Math.PI, 0],
};

// what Algebrite prints, as a function of its variables
function compile(s: string): Node {
  const tokens = s.match(/\d+(?:\.\d+)?|\w+|[-+*/^(),']/g);
  const next = (t: string) => tokens[0] === t && !!tokens.shift();
  const sum = (): Node => {
    let l = product();
    for (;;) {
      const [a, sign] = [l, next('+') ? 1 : next('-') ? -1 : 0];
      if (!sign) {
        return l;
      }
      const b = product();
      l = (env) => add(a(env), scale(sign, b(env)));
    }
  };
  const product = (): Node => {
    let l = unary();
    for (;;) {
      const a = l;
      if (next('*')) {
        const b = unary();
        l = (env) => mul(a(env), b(env));
      } else if (next('/')) {
        const b = unary();
        l = (env) => mul(a(env), inverse(b(env)));
      } else {
        return l;
      }
    }
  };
  const unary = (): Node => {
    if (next('-')) {
      const a = unary();
      return (env) => scale(-1, a(env));
    }
    const b = atom();
    if (!next('^')) {
      return b;
    }
    const e = unary();
    return (env) => pow(b(env), e(env));
  };
  const atom = (): Node => {
    if (next('(')) {
      const a = sum();
      next(')');
      return a;
    }
    const name = tokens.shift();
    if (/^\d/.test(name)) {
      const value = Number(name);
      return () => [value, 0];
    }
    let primes = 0; // dirac'(x-1)
    while (next("'")) {
      primes++;
    }
    if (next('(')) {
      const args = [sum()];
      const first = tokens[1];
      while (next(',')) {
        args.push(sum());
      }
      next(')');
      if (name === 'd') {
        const order = args[2] ? args[2]({})[0] : 1;
        return (env) => difference(args[0], env, first, order);
      }
      if (!FUNCTIONS[name]) {
        throw new Error(`${name} is unknown here`);
      }
      const f: Node = ({ u, v }) => FUNCTIONS[name]([u, v]);
      return (env) => {
        const [u, v] = args[0](env);
        return primes ? difference(f, { u, v }, 'u', primes) : FUNCTIONS[name]([u, v], args[1] && args[1](env));
      };
    }
    const constant: Complex = name === 'i' ? I : name === 'pi' ? [Math.PI, 0] : name === 'e' ? [Math.E, 0] : null;
    return constant ? () => constant : (env) => [env[name] ?? NaN, 0];
  };
  return sum();
}

function difference(f: Node, env: Env, x: string, order: number): Complex {
  const g = order > 1 ? (e: Env) => difference(f, e, x, order - 1) : f;
  const at = (h: number) => g({ ...env, [x]: env[x] + h });
  return scale(1 / 2e-4, add(at(1e-4), scale(-1, at(-1e-4))));
}

// midpoint rule: a kink or jump at a multiple of h does no harm, and a pole
// 1/x there gives the principal value. Also the integral of |f|.
function integrate(f: (x: number) => Complex, a: number, b: number, h: number): [Complex, number] {
  let [total, absolute]: [Complex, number] = [[0, 0], 0];
  for (let k = Math.round((b - a) / h) - 1; k >= 0; k--) {
    const y = f(a + (k + 0.5) * h);
    total = add(total, y);
    absolute += size(y);
  }
  return [scale(h, total), h * absolute];
}

// the parameters, each with the sign it was given
const VALUES: Env[] = [{ a: 1.5, b: 0.6 }];
const BOTH_SIGNS: Env[] = [...VALUES, { a: -1.5, b: 0.6 }, { a: 1.5, b: -0.6 }];
const valuesFor = (input: string, positive: boolean) =>
  positive || !/\b[ab]\b/.test(input) ? VALUES : BOTH_SIGNS;

// The calls that still come back unevaluated. A line here fails as soon as
// the call has a result: take it out then, the result is checked from there on.
const UNSOLVED = [
  'laplace(abs(sin(t)),t,s)',
  'invlaplace(1/(s^4+s+1),s,t)', 'invlaplace(1/(s^4+1)^2,s,t)', 'invlaplace(1/(s*sqrt(s^2+1)),s,t)',
  'fourier(exp(-x^2)*heaviside(x),x,w)',
  'fouriercoeff(sgn(sin(x)-1/2),x,0)', 'fouriercoeff(cosh(x),x,k)',
  'fourierseries(sgn(sin(x)-1/2),x,4)',
];

// null for a call of UNSOLVED
function evaluate(t: any, input: string, positive = false): string | null {
  run('clearall');
  run('assume(k,integer)');
  if (positive) {
    ['a', 'b'].forEach((p) => run(`assume(${p},positive)`));
  }
  const result = run(input) as string;
  t.is(false, /Stop|nil/.test(result), result);
  const open = /laplace|fourier|integral|defint/.test(result);
  t.is(UNSOLVED.includes(input), open, `${open ? 'unevaluated' : 'solved now'}: ${result}`);
  return open ? null : result;
}

// F(s) is the integral of f(t)*exp(-s*t) from 0 on
function checkLaplace(t: any, f: string, F: string, values: Env[], result: string) {
  // an impulse at 0 counts in full, as a factor of its own
  const [original, transform] = [f.replace(/dirac\(t\)/g, 'impulse'), F].map(compile);
  // through t = u^2 where f has a singularity at 0, like sqrt(t) and log(t)
  const rough = /sqrt|log\(|t\^\(/.test(f);
  values.forEach((v) =>
    [3.5, 5, 6.3].forEach((s) => {
      const at = (impulse: number, x: number) => original({ ...v, t: x, impulse });
      const g = (x: number) => scale(Math.exp(-s * x), at(0, x));
      const [smooth, absolute] = rough
        ? integrate((u) => scale(2 * u, g(u * u)), 0, 3, 1 / 600)
        : integrate(g, 0, 10, 1 / 600);
      const expected = add(smooth, add(at(1, 1e-9), scale(-1, at(0, 1e-9))));
      const value = transform({ ...v, s });
      const error = size(add(value, scale(-1, expected)));
      t.is(true, error <= 5e-3 * absolute + 1e-9, `s=${s}, a=${v.a}, b=${v.b}: ${value} is not ${expected} with ${result}`);
    })
  );
}

// The integrals of F(w)*g(w) and f(x)*G(x) agree, G the transform of g. That
// holds for impulses and principal values, too. The g are w^n*exp(-(w-m)^2/2),
// n > 0 for an F with a pole of order n at 0.
// shortcut: w^2 and w^3 do not see the impulse dirac'(w) beside such a pole,
// as in fourier(x*heaviside(x)); tests/fourier.ts has to.
function checkFourier(t: any, f: string, F: string, values: Env[], pole: number, result: string) {
  const [original, transform] = [f, F].map(compile);
  const tests: [(w: number) => number, (x: number) => Complex][] = [0, 1.1, -0.6].map((m) => [
    (w) => Math.exp(-((w - m) ** 2) / 2),
    (x) => scale(Math.sqrt(2 * Math.PI) * Math.exp((-x * x) / 2), exp([0, -m * x])),
  ]);
  const weighted: typeof tests = [
    [
      (w) => w ** 2 * Math.exp((-w * w) / 2),
      (x) => [Math.sqrt(2 * Math.PI) * (1 - x * x) * Math.exp((-x * x) / 2), 0],
    ],
    [
      (w) => w ** 3 * Math.exp((-w * w) / 2),
      (x) => [0, Math.sqrt(2 * Math.PI) * (x ** 3 - 3 * x) * Math.exp((-x * x) / 2)],
    ],
  ];
  // through x = u^3 where abs(x)^(-1/2) has no finite value
  const rough = /sqrt\(abs|abs\(x\)\^\(/.test(f);
  const over = (h: (x: number) => Complex) =>
    rough ? integrate((u) => scale(3 * u * u, h(u ** 3)), -2.2, 2.2, 0.0005) : integrate(h, -10, 10, 0.005);
  values.forEach((v) =>
    (pole > 1 ? weighted : tests).forEach(([g, G], k) => {
      const [left, a] = over((w) => scale(g(w), transform({ ...v, w })));
      const [right, b] = over((x) => mul(G(x), original({ ...v, x })));
      const error = size(add(left, scale(-1, right)));
      t.is(true, error <= 2e-3 * Math.min(a, b) + 1e-4, `test function ${k}, a=${v.a}: ${left} is not ${right} with ${result}`);
    })
  );
}

function laplace(f: string, positive = false) {
  test(`laplace(${f}) ${positive ? 'positive' : ''}`, (t) => {
    const F = evaluate(t, `laplace(${f},t,s)`, positive);
    if (F) {
      checkLaplace(t, f, F, valuesFor(f, positive), F);
    }
  });
}

function invlaplace(F: string, positive = false) {
  test(`invlaplace(${F}) ${positive ? 'positive' : ''}`, (t) => {
    const f = evaluate(t, `invlaplace(${F},s,t)`, positive);
    if (f) {
      checkLaplace(t, f, F, valuesFor(F, positive), f);
    }
  });
}

function fourier(f: string, positive = false, pole = 0) {
  test(`fourier(${f}) ${positive ? 'positive' : ''}`, (t) => {
    const F = evaluate(t, `fourier(${f},x,w)`, positive);
    if (F) {
      checkFourier(t, f, F, valuesFor(f, positive), pole, F);
    }
  });
}

function invfourier(F: string, positive = false, pole = 0) {
  test(`invfourier(${F}) ${positive ? 'positive' : ''}`, (t) => {
    const f = evaluate(t, `invfourier(${F},w,x)`, positive);
    if (f) {
      checkFourier(t, f, F, valuesFor(F, positive), pole, f);
    }
  });
}

// the coefficients one by one and with a symbol k, and the sum of the series
function series(f: string, from = -Math.PI, to = Math.PI, period = '') {
  const L = (to - from) / 2;
  const h = (to - from) / 20000;
  const integrals = (k: number) => {
    const g = compile(f);
    return [Math.cos, Math.sin].map(
      (trig) => integrate((x) => scale(trig((k * Math.PI * x) / L) / L, g({ x })), from, to, h)[0][0]
    );
  };
  const same = (t: any, p: number, q: number, message: string) =>
    t.is(true, Math.abs(p - q) < 1e-3 * (1 + Math.abs(q)), `${message}: ${p} is not ${q}`);
  test(`fouriercoeff(${f}${period})`, (t) => {
    for (const k of [0, 1, 2, 3, 6]) {
      const result = evaluate(t, `fouriercoeff(${f},x,${k}${period})`);
      if (!result) {
        return;
      }
      const [a, b] = compileList(result).map((c) => c({})[0]);
      const [p, q] = integrals(k);
      same(t, a, p, `a${k} of ${result}`);
      same(t, b, q, `b${k} of ${result}`);
    }
  });
  test(`fourierseries(${f}${period})`, (t) => {
    const result = evaluate(t, `fourierseries(${f},x,4${period})`);
    if (!result) {
      return;
    }
    const sum = compile(result);
    const cs = [0, 1, 2, 3, 4].map(integrals);
    for (const x of [0.3, 1.1, -0.8, 2.7]) {
      const expected = cs.reduce((acc, [a, b], k) => {
        const u = (k * Math.PI * x) / L;
        return acc + (k ? a * Math.cos(u) + b * Math.sin(u) : a / 2);
      }, 0);
      same(t, sum({ x })[0], expected, `x=${x} of ${result}`);
    }
  });
}

// The coefficients for an integer symbol k, also at the k that are a case of
// their own. Only at k = 0 the formula may have a pole.
function symbolic(f: string, ks = [0, 1, 2, 3, 4, 5, 8]) {
  test(`fouriercoeff(${f},x,k)`, (t) => {
    const result = evaluate(t, `fouriercoeff(${f},x,k)`);
    if (!result) {
      return;
    }
    const g = compile(f);
    ks.forEach((k) => {
      const at = run(`subst(${k},k,${result})`) as string;
      if (k === 0 && /divide by zero/.test(at)) {
        return;
      }
      t.is(false, /Stop|nil|piecewise/.test(at), `k=${k}: ${at} with ${result}`);
      const parts = compileList(at);
      [Math.cos, Math.sin].forEach((trig, j) => {
        const h = Math.PI / 10000;
        const expected = integrate((x) => scale(trig(k * x) / Math.PI, g({ x })), -Math.PI, Math.PI, h)[0][0];
        const value = parts[j]({})[0];
        t.is(true, Math.abs(value - expected) < 1e-3, `k=${k}: ${value} is not ${expected} with ${result}`);
      });
    });
  });
}

const compileList = (s: string) => s.slice(1, -1).split(/,(?![^(]*\))/).map(compile);

setup_test(() => {
  [
    '5', 't^4-2*t+1', 'exp(2*t)', 'exp(-a*t)', 'exp(2*t+1)', 't^3*exp(-t)', '(t+1)^2*exp(t)',
    'sin(3*t)', 'cos(a*t)', 'sin(a*t+b)', 'cos(2*t-1)', 'sinh(2*t)', 'cosh(a*t)', 'cosh(t+2)', 'sinh(a*t+b)',
    'exp(-t)*cos(3*t)', 'exp(a*t)*sin(b*t)', 'exp(-a*t)*cosh(b*t)', 't*sin(t)', 't^2*cos(a*t)', 't^2*sinh(t)',
    't*exp(-2*t)*sin(3*t+1)', 't^3*exp(a*t)*cos(2*t)',
    'sin(t)^2', 'cos(t)^3', 'sin(t)*cos(2*t)', 'sin(2*t)*sin(3*t)', 'cos(a*t)*cos(b*t)', 'sinh(t)*sin(t)', 'cosh(t)*cos(t)',
    'cosh(t)^2', 'sin(t)^2*exp(-t)', 't*sin(t)*cos(t)', 'exp(t)*(1+exp(-t))^2', '2^t', '2^(-t)*t', 't*3^(-t)*sin(t)',
    'sqrt(t)', '1/sqrt(t)', 't^(3/2)', 'sqrt(t)*exp(-t)', 't^(1/3)',
    'abs(t-1)', 'abs(2*t-3)', 'abs(t)', 'abs(t+1)', 'sgn(t-2)', 'sgn(2-t)', 'sgn(t+1)', 't*sgn(t-1)',
    'heaviside(t-2)', 'heaviside(2-t)', 'heaviside(t+2)', 'heaviside(t)', 'heaviside(-t)', 'heaviside(3*t-1)',
    'heaviside(t-1)-heaviside(t-2)', 't*(heaviside(t)-heaviside(t-1))+heaviside(t-1)', 't^2*heaviside(t-1)',
    'exp(-t)*heaviside(t-1)', 'sin(t)*heaviside(t-1)', 'cos(2*t)*heaviside(t-1/2)', 'sin(t-1)*heaviside(t-1)',
    'exp(2*t)*sin(t)*heaviside(t-1)', '(t-1)^2*heaviside(t-1)', 'heaviside(t-1)*heaviside(t-2)', 'heaviside(t-1)^2',
    'dirac(t-2)', 'dirac(2*t-3)', 'dirac(3-t)', 't*dirac(t-2)', 'exp(-t)*dirac(t-1)', 'sin(t)*dirac(t-1)', 't^2*dirac(t-2)+dirac(t-3)',
    'sin(t)/t', '(1-exp(-t))/t', '(1-cos(t))/t', 'erf(t)', 'log(t)', 'besselj(0,t)', 'exp(-t^2)', '(exp(-t)-exp(-2*t))/t', 'abs(sin(t))',
    't^2*sin(t)^2', 'sin(t)^2*cos(3*t+1)', 'sin(t)^4', 'cosh(t)*sinh(t)*cos(t)', 'sinh(t)^3*exp(-t)', '(1+sin(t))^2*exp(-t)',
    'sqrt(2*t)', 't^2*sqrt(t)', '2^(t+1)*cos(t)', '4^(-t)*sqrt(t)', 'sqrt(t)+log(3*t)', 't*log(t)', 'exp(-t)*log(t)',
    'sin(t)^2/t', 'sin(t)*exp(-t)/t', 'sin(t)*cos(2*t)/t', 'sinh(t)/t', '(1-cos(t))/t^2', 'sin(t)^2/t^2', 'sinh(t)^2/t', 't*(1-exp(-t))/t^2', '(cos(t)-cos(2*t))/t',
    'erf(2*t)', 'erfc(t)', 'exp(t)*erf(t)', 'besselj(0,2*t)', 'besselj(2,3*t)', 't*besselj(1,t)', 'exp(-2*t^2+t)', 't*exp(-t^2)', 'exp(-t^2-t+1)',
    'abs(t-1)*sin(t)', 't*abs(1-t)*exp(-t)', 'abs(1-t)^3', 'sgn(t-1)*sgn(2-t)*t', 'abs(t-1)*abs(t-2)', 'abs(t-1)-abs(t-2)', 'sin(t)*(heaviside(t)-heaviside(t-pi))',
    'cos(t)*dirac(t-2)*exp(t)', 'cos(t)*dirac(t)', 'dirac(t+1)', 'sin(t)*dirac(t+1)', 't*heaviside(t+1)', 'heaviside(1-t)*exp(t)',
  ].forEach((f) => laplace(f));
  ['exp(-a*t)*t', 'heaviside(t-a)', 'dirac(t-a)', 'heaviside(a*t-b)', 'dirac(a*t-b)', 't*heaviside(t-a)', 'sin(b*t)*heaviside(t-a)', 'abs(t-a)', 'a^t', 't^a', 't^(b-1/2)', 'abs(a-t)*t', 'heaviside(t+a)', 'erf(a*t)', 'exp(-a*t^2)', 'besselj(0,a*t)', 'sin(a*t)/t', '(exp(-a*t)-exp(-b*t))/t', 'cos(b*t)*dirac(t-a)'].forEach((f) => laplace(f, true));

  [
    '1/s', '1/s^3', '2/(3*s-1)', '1/(s+a)', '1/(s-a)^3', '(s+1)/s^2', '1/(s^2+4)', '(2*s+1)/(s^2+2*s+5)', '1/(s^2-3)', 's/(s^2-a^2)',
    '1/(s^2+a^2)', 's/(s^2+a^2)', '1/((s-a)^2+b^2)', '1/(s^2+s+1)', '1/(s^2+3*s+1)', '1/(s*(s^2+1))', 's^2/(s^2+1)^2',
    '1/(s^2+1)^2', 's/(s^2+4)^2', '1/(s^2+2*s+5)^2', '1/(s^2+1)^3', '1/(s^2-1)^2', 's/(s^2-4)^2', '1/(s^3+1)', '1/(s^3-2)', '1/(s^4+1)', '1/(s^4-1)',
    '1/(s^4+4)', 's/(s^4+s^2+1)', '1/(s^3+s+1)', '1/(s^5+1)', '1/(s^4+s+1)', 's^2/((s-1)^2*(s^2+1))', '(s^3+1)/(s^2*(s+1)^2*(s-2))',
    '1/((s+a)*(s+b))', 'a/(s*(s+a))', '1/(s^2+a*s+b)', '1/((s^2+a^2)*(s^2+b^2))', '1/(s^2+a^2)^2',
    'exp(-s)/s', 'exp(-2*s)/s^2', 'exp(-s)/(s^2+1)', 'exp(-s)*s/(s+1)^2', '(1-exp(-s))/s', '(1-exp(-s))^2/s^2', 'exp(-s)/(s^2+2*s+5)',
    'exp(-s-1)/(s+1)', 'exp(-2*s)', '(exp(-s)+exp(-2*s))/(s^2+1)', 'exp(1-s)/(s-1)', 'exp(-s)*(1+exp(-s))/(s+1)',
    '1/sqrt(s)', 's^(-3/2)', '1/sqrt(s+1)', '1/(s*sqrt(s))', 'log(1+1/s)', 'arctan(1/s)', '1/sqrt(s^2+1)', 'log((s+1)/(s+2))', '1/(2*s+1)^(3/2)', 's^(-5/3)', '(s+1)/sqrt(s)^3',
    'exp(-1/s)/s', 's/(s+1)', 's^2/(s^2+1)',
    's/(s^4+1)', 's^3/(s^4+1)', '(s^2-s+3)/(s^4+1)', '1/(s^4-2)', '1/(2*s^4+3)', '1/(s^3+2)', '(s^2+1)/(s^3-3)', '1/(s^3-3*s+1)', 's/(s^3+2*s+2)', '(2*s-1)/(2*s^3+s^2+1)',
    '1/(s^4+3*s^2+1)', '(s^3+2*s^2-s+1)/(s^4+3*s^2+1)', '(s^3+2*s^2-s+1)/(s^4-s^2+3)', 's/(s^4-4*s^2+1)', '(s+1)/(2*s^4+s^2-5)', '1/(s^6+1)', 's^2/(s^5-1)', '1/(s^4-s^3+s^2-s+1)',
    '1/((s-1)*(s^4+1))', 's/((s+1)^2*(s^3+s+1))', 'exp(-s)/(s^4+1)', '1/(s^4+1)+log(s+2)-log(s)',
    'log(s)/s', 'log(2*s)/s^2', 'log(s+1)/(s+1)^3', 'log(s+1)/s', 'log(2*s+3)/(s-1)', 'log(1+1/s)/s', 'log(1+1/s^2)', 'log((s^2+4)/(s^2+1))', 's*log(1+1/s^2)', 'log(1+1/s^2)/s', 'exp(-2*s)*log(1+1/s)',
    'arctan(2/(s+1))', 'pi/2-arctan(s)', 'arctan(s)', 'arctan(1/s)/s', 's*arctan(1/s)', '1/(s*sqrt(s+1))', '1/(sqrt(s)*(s-1))', 'sqrt(s)/(s-1)', '1/(s^2*sqrt(s+1))',
    's/sqrt(s^2+1)', '3/sqrt(2*s^2+4*s+10)', 'exp(-2/s)/s', 'exp(-1/s)/s^2', 'exp(-1/(2*s))/s^3', 'exp(-sqrt(s))', 'exp(-2*sqrt(s))/s', 'exp(-sqrt(s))/sqrt(s)',
    'exp(s^2/16)*erfc(s/4)', 'exp(s^2/4+s)*erfc(s/2+1)', 'exp(s^2/16)*erfc(s/4)/s',
  ].forEach((F) => invlaplace(F));
  ['exp(-a*s)/s', 'exp(-a*s)/(s^2+b^2)', 'exp(-a*s)', '1/(s^2+a^2)^2', '1/(s^2-a)', '1/(s^4+a^4)', '1/((s^4+3*s^2+1)*(s+a))', 's/(s^4-a)', 's/(s^4+a^2*s^2+a^4)', 'log((s+a)/(s+b))', 'log(s+a)/s', 'arctan(a/s)', '1/sqrt(s^2+a^2)', 'exp(-a/s)/s', 'exp(-a*sqrt(s))/s', 'exp(-a*sqrt(s))/sqrt(s)', '1/(s*sqrt(s+a))'].forEach((F) => invlaplace(F, true));

  [
    '1', 'x', 'x^2', 'x^3-x', 'dirac(x)', 'dirac(x-1)', 'dirac(2*x+1)', 'x*dirac(x-1)', 'cos(x)*dirac(x-1)',
    'exp(-x^2)', 'exp(-2*x^2+x)', 'exp(-(x-1)^2)', 'x*exp(-x^2)', 'x^2*exp(-x^2/2)', '(1+x)^2*exp(-x^2)', 'cos(x)*exp(-x^2)', 'sin(2*x)*exp(-x^2)', 'exp(-x^2)*sin(x)^2', 'x*sin(x)*exp(-x^2)',
    'exp(-abs(x))', 'exp(-2*abs(x-1))', 'x*exp(-abs(x))', 'abs(x)*exp(-abs(x))', 'x^2*exp(-abs(x))', 'cos(3*x)*exp(-abs(x))', 'sin(x)*exp(-2*abs(x))', 'sgn(x)*exp(-abs(x))', 'exp(-abs(x))*cos(x)^2',
    'cos(2*x)', 'sin(x)', 'sin(2*x+1)', 'cos(x)^2', 'sin(x)*cos(x)', 'sin(x)^3', 'cos(a*x)', 'sin(a*x+b)', 'x*cos(x)', 'x^2*sin(x)', 'exp(2*i*x)', 'cos(x)*cos(2*x)',
    'heaviside(x)*exp(-x)', 'heaviside(x)*exp(-x)*sin(2*x)', 'heaviside(x)*x^2*exp(-x)', 'heaviside(x-1)*exp(-x)', 'heaviside(-x)*exp(x)', 'heaviside(1-x)*exp(2*x)',
    'heaviside(x+1)-heaviside(x-1)', 'heaviside(x)-heaviside(x-1)', 'heaviside(1-abs(x))', '(1-abs(x))*heaviside(1-abs(x))', '(1-x^2)*(heaviside(x+1)-heaviside(x-1))', 'cos(x)*(heaviside(x+1)-heaviside(x-1))', 'x*(heaviside(x+1)-heaviside(x-1))',
    'exp(-x)*(heaviside(x)-heaviside(x-2))',
    '1/(x^2+1)', 'x/(x^2+1)', '1/(x^2+2*x+5)', '1/(x^2+1)^2', 'x/(x^2+1)^2', '1/(x^2+1)^3', 'x^2/(x^2+1)^2', '1/(x^4+1)', '1/((x^2+1)*(x^2+4))', 'x^2/(x^2+1)', 'cos(x)/(x^2+1)', 'sin(x)/(x^2+1)', '1/(x^4+4)', '1/(x^2+x+1)', '(x+1)/(x^2+2*x+2)',
    '1/x', '1/(x-1)', '1/(2*x+1)', 'sin(x)/x', 'sin(2*x)/(3*x)', '(1-cos(x))/x', 'sin(x)^2/x', 'sin(x)^2/x^2', '(1-cos(x))/x^2', '1/(x*(x^2+1))', 'cos(x)/x',
    'sgn(x)', 'sgn(x-1)', 'heaviside(x)', 'heaviside(x-1)', 'heaviside(1-2*x)',
    '1/cosh(x)', '1/cosh(x)^2', 'exp(-x^2)*heaviside(x)', 'arctan(x)', 'tanh(x)', '1/(x+i)', '1/(x-2*i)^2', 'exp(-abs(x))*heaviside(x)', 'exp(-abs(x)+x/2)', 'exp(-abs(x-1)-abs(x+1))', '1/sqrt(abs(x))',
    'sin(x)^2*cos(3*x)', 'exp(-abs(x)/2)*sin(2*x)^2*cos(a*x)', 'heaviside(x-1)*exp(-x)*sin(x)^3*cos(a*x)', 'exp(-abs(x-1))*cos(x+1)+heaviside(1-abs(x))', '(1-abs(x))*heaviside(1-abs(x))*x^2-2*heaviside(-x)*exp(2*x)', 'cos(x)^4', 'x*sin(x)^2', 'exp(-abs(x))*sin(2*x)^3', 'sin(x)^2*heaviside(x)*exp(-x)', 'cos(x)^2/(x^2+1)', 'sin(x)^3/x',
    '1/cosh(2*x-1)', 'x/cosh(x)', 'x/sinh(x)', '1/sinh(x)', '1/cosh(1-x)^2', 'tanh(2*x+1)', 'arctan(x/2-1)', 'erf(x)', 'erf(1-2*x)', 'abs(x)^(-1/3)', 'cos(x)/cosh(x)',
    '1/(x^2+2*x+5)^2', '1/(2*x^2+1)^3', 'x^3/(x^2+1)^3', 'cos(x)/(x^2+1)^2', '1/((x^2+1)^2*(x^2+4))', 'x/(x^4+1)', 'x^2/(x^4+1)', '1/(3*x^4+2*x^2+5)', '1/(x^4+3*x^2+1)', 'cos(x)*arctan(x)', 'cos(2*x)*tanh(x)', 'x^5/(x^2+1)^6', '1/(x^6+1)', '1/(x^3+1)', '1/(x^4+x^2+1)', '1/(x^4-1)', '(x+1)/(x^4+1)',
    '1/((x+i)*(x-2*i))', '1/((1+i*x)*(x^2+1))', '1/((x+i)^2*(x-i))', '1/((x-1)*(x+i))', 'x/((x+i)*(x+2*i))',
    'heaviside(2-abs(x))*x^2', '(2-abs(x))*heaviside(2-abs(x))', 'heaviside(1-abs(x-1))', 'heaviside(abs(x)-1)*exp(-abs(x))',
    // had coefficients up to 10^55, or took longer than the time limit
    'exp(-abs(x-2))*x^2*sin(3*x-1)', 'exp(-3/2*abs(x))*cos(a*x)*x-exp(-abs(x-1))', 'exp(-x^2)+exp(-abs(x))+sgn(x)',
    'heaviside(x-1)*exp(-x)*(1+x)*x+2*(heaviside(x)-heaviside(x-2))',
  ].forEach((f) => fourier(f));
  ['x*sgn(x)', 'abs(x)', 'abs(x-1)', 'x*heaviside(x)', 'x^2*heaviside(x)', 'abs(x)+x', 'abs(2*x+3)', 'abs(x)-abs(x-1)', 'abs(x+1)-2*abs(x)+abs(x-1)', 'heaviside(abs(x)-1)', 'sgn(x)*sgn(x-1)', 'abs(x)*sgn(x-1)', 'x*heaviside(x-1)+heaviside(x)'].forEach((f) => fourier(f, false, 3));
  ['exp(-a*x^2)', 'exp(-a*x^2+b*x)', 'x*exp(-a*x^2)', 'exp(-a*abs(x))', 'exp(-a*abs(x-b))', '1/(x^2+a^2)', 'x/(x^2+a^2)', '1/(x^2+a^2)^2', '1/(a*x^2+b)', 'heaviside(x)*exp(-a*x)', 'heaviside(x)*exp(-a*x)*cos(b*x)', 'heaviside(a-abs(x))', 'heaviside(x+a)-heaviside(x-a)', 'sgn(a*x-b)', 'dirac(a*x-b)', 'cos(a*x)*exp(-b*x^2)', 'cos(a*x)/(x^2+b^2)', 'sin(a*x)/x', 'sin(a*x)^2', '1/cosh(a*x)', 'tanh(a*x-b)', '1/(x^4+a^4)', '1/(a*x^2+b)^2', 'heaviside(b-abs(x-a))', 'heaviside(x+a)-2*heaviside(x)+heaviside(x-b)', '(a-abs(x))*(heaviside(x+a)-heaviside(x-a))', '1/(x-a)'].forEach((f) => fourier(f, true));

  [
    '1', 'dirac(w)', 'dirac(w-2)', 'dirac(w-1)+dirac(w+1)', 'w', 'w^2', 'exp(-w^2)', 'exp(-abs(w))', 'w*exp(-abs(w))', '1/(1+i*w)', '1/(1+i*w)^2', '1/(2-i*w)', '1/((1+i*w)*(2+i*w))', 'i*w/(1+i*w)', '1/(w^2+1)', 'w/(w^2+1)', '1/(w^2+1)^2', '1/(w^2+2*w+2)', 'w^2/(w^2+1)^2', '1/(w^4+1)',
    '2*sin(w)/w', 'sin(w)/w*exp(-i*w)', 'sin(w)^2/w^2', 'heaviside(w+1)-heaviside(w-1)', '(1-abs(w))*(heaviside(w+1)-heaviside(w-1))', 'exp(-i*w)/(1+i*w)', 'exp(-2*i*w)', 'cos(w)', 'sin(2*w)', 'cos(w)*exp(-w^2)', 'sgn(w)', '1/(i*w)', 'pi*dirac(w)+1/(i*w)', 'exp(-w^2+i*w)', '1/(1+i*w)+1/(1-i*w)', '(1+i*w)/((1+i*w)^2+4)', 'heaviside(w)*exp(-w)', '(exp(-i*w)-exp(-2*i*w))/(i*w)',
    '1/((1+i*w)^2*(2+i*w))', 'i*w/((1+i*w)*(2+i*w))', '1/((1+i*w)*(1+w^2))', 'exp(-i*w)/((1+i*w)*(3+i*w))', '1/cosh(w)', 'cos(w)^2', 'sin(w)^2/w^2*exp(-i*w)', '1/((1+i*w)*(1+(1+i*w)^2))', '1/(i*w*(1+i*w))',
  ].forEach((F) => invfourier(F));
  ['1/(a+i*w)', 'exp(-a*w^2)', '1/(w^2+a^2)', 'exp(-a*abs(w))', '1/((a+i*w)*(b+i*w))', 'sin(a*w)/w', 'exp(-a*i*w)', 'b/((a+i*w)^2+b^2)'].forEach((F) => invfourier(F, true));

  ['x', 'x^2', 'x^3-x', 'abs(x)', 'sgn(x)', 'heaviside(x)', 'exp(x)', 'exp(-2*x)', 'cos(x/2)', 'sin(x)^2', 'x*cos(x)', 'x*sin(2*x)', 'abs(x-1)', 'x*abs(x)', 'abs(sin(x))', 'abs(cos(x))', 'heaviside(x-1)', 'x*heaviside(x)', 'sin(x)*heaviside(x)', 'x^2*sgn(x)', 'cosh(x)', 'exp(abs(x))', 'cos(x)^3', 'x*exp(x)', 'sin(3*x/2)', 'abs(abs(x)-1)', 'sgn(sin(x)-1/2)', 'cos(x)*abs(x)', 'sinh(2*x)', 'x^4', 'heaviside(1-abs(x))',
  ].forEach((f) => series(f));
  [['x', -1, 1, ',1'], ['x^2', 0, 1, ',[0,1]'], ['exp(x)', 0, 2 * Math.PI, ',[0,2*pi]'], ['x', 1, 4, ',[1,4]'], ['abs(x)', -2, 2, ',2'], ['sin(x)', 0, Math.PI, ',[0,pi]'], ['heaviside(x-1)', 0, 3, ',[0,3]'], ['x*(2-x)', 0, 2, ',[0,2]'], ['cos(pi*x)', -1 / 2, 1 / 2, ',1/2'], ['abs(x-1)', 0, 2, ',[0,2]']].forEach(([f, from, to, p]) => series(f as string, from as number, to as number, p as string));
  ['x', 'x^2', 'x^3', 'abs(x)', 'sgn(x)', 'heaviside(x)', 'exp(x)', 'exp(abs(x))', 'cos(x/2)', 'sin(x/2)', 'x*cos(x)', 'x*sin(x)', 'x*sin(2*x)', 'sin(x)^2', 'cos(3*x)', 'abs(sin(x))', 'abs(cos(x))', 'sin(x)*heaviside(x)', 'x^2*sgn(x)', 'x*heaviside(x)', 'cosh(x)', 'heaviside(x-1)', 'abs(x-1)', 'x^4', 'x*exp(x)',
    '1', 'x+1', 'cos(3*x)', 'sin(2*x)+cos(x)', 'cos(2*x)^2', 'sin(x)+x', 'x*sin(3*x)+2', 'sin(x)*abs(x)', 'cos(2*x)*heaviside(x)', 'x^2*cos(2*x)', 'sin(x)^3', 'exp(x)*cos(2*x)', 'sin(x)*cos(x)+x^2', 'sin(5*x)*sgn(x)'].forEach((f) => symbolic(f));
});
