// What Algebrite prints as a function of complex numbers, for the checks that
// compare its results with values of their own.

export type Complex = [number, number];
export type Env = { [name: string]: number };
type Node = (env: Env) => Complex;

export const add = ([a, b]: Complex, [c, d]: Complex): Complex => [a + c, b + d];
export const mul = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c];
export const scale = (k: number, [a, b]: Complex): Complex => [k * a, k * b];
export const inverse = ([a, b]: Complex): Complex => [a / (a * a + b * b), -b / (a * a + b * b)];
export const exp = ([a, b]: Complex): Complex => [Math.exp(a) * Math.cos(b), Math.exp(a) * Math.sin(b)];
export const size = ([a, b]: Complex) => Math.hypot(a, b);

function pow(z: Complex, [p, q]: Complex): Complex {
  if (q === 0 && Number.isInteger(p) && Math.abs(p) < 20) {
    let r: Complex = [1, 0];
    for (let k = 0; k < Math.abs(p); k++) {
      r = mul(r, z);
    }
    return p < 0 ? inverse(r) : r;
  }
  // + 0: the angle of [-1, -0] is pi, too
  return size(z) === 0 ? [0, 0] : exp(mul([p, q], [Math.log(size(z)), Math.atan2(z[1] + 0, z[0])]));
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
export function erf(u: number): number {
  return (2 / Math.sqrt(Math.PI)) * area((x) => Math.exp(-x * x), Math.min(u, 6), 300);
}
// the integral along the line from 0 to z
function complexErf(z: Complex): Complex {
  if (Math.abs(z[1]) < 1e-12) {
    return [erf(z[0]), 0];
  }
  let total: Complex = [0, 0];
  const square = mul(z, z);
  for (let k = 0; k < 300; k++) {
    total = add(total, exp(scale(-(((k + 0.5) / 300) ** 2), square)));
  }
  return scale(2 / Math.sqrt(Math.PI) / 300, mul(z, total));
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
  arccos: real(Math.acos),
  arcsin: real(Math.asin),
  log: real(Math.log),
  abs: (z) => [size(z), 0],
  sgn: real(Math.sign),
  floor: real(Math.floor),
  ceiling: real(Math.ceil),
  round: real((t) => Math.floor(t + 0.5)),
  // of two real arguments
  max: ([u], [v]) => [Math.max(u, v), 0],
  min: ([u], [v]) => [Math.min(u, v), 0],
  heaviside: real((u) => (u > 0 ? 1 : 0)),
  dirac: real(bell),
  erf: complexErf,
  erfc: (z) => add([1, 0], scale(-1, complexErf(z))),
  // Gamma(p) = Gamma(p+1)/p, the integrand of Gamma(p+1) is 0 at 0
  Gamma: real((p) => area((x) => x ** p * Math.exp(-x), 40, 4000) / p),
  Si: real((u) => area((x) => Math.sin(x) / x, u, 2000)),
  Ci: real((u) => 0.5772156649015329 + Math.log(u) + area((x) => (Math.cos(x) - 1) / x, u, 2000)),
  Ei: real((u) => 0.5772156649015329 + Math.log(Math.abs(u)) + area((x) => Math.expm1(x) / x, u, 2000)),
  digamma: real((u) => (u === 1 ? -0.5772156649015329 : NaN)),
  besselj: ([n], [x]) => [area((u) => Math.cos(n * u - x * Math.sin(u)), Math.PI, 60) / Math.PI, 0],
  besseli: ([n], [x]) => [area((u) => Math.cos(n * u) * Math.exp(x * Math.cos(u)), Math.PI, 60) / Math.PI, 0],
};

// what Algebrite prints, as a function of its variables
export function compile(s: string): Node {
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
