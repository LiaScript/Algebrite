import process from 'process';
import fs from 'fs';
import { defs } from './runtime/defs';
import { run } from './runtime/run';
import { init } from './runtime/init';

if (!defs.inited) {
  init();
}

const shardCount = Number(process.env['TEST_TOTAL_SHARDS']) || 1;
const shardIndex = Number(process.env['TEST_SHARD_INDEX']) || 0;

const testFilter = process.env['TESTBRIDGE_TEST_ONLY'];

if (process['TEST_SHARD_STATUS_FILE']) {
  fs.writeFileSync(process['TEST_SHARD_STATUS_FILE'], '');
}

let passedTests = 0;
let failedTests = 0;
let skippedTests = 0;

process.on('exit', () => {
  console.log(`${passedTests} passed, ${failedTests} failed`);
  if (failedTests > 0) {
    process.exit(1);
  }
});

function filterTrace(trace: string) {
  const filtered: string[] = [];
  for (const line of trace.split('\n')) {
    if (line.indexOf('(internal/modules/cjs/loader.js:') > 0) {
      continue;
    }
    filtered.push(line);
  }
  return filtered.join('\n');
}

class Asserts {
  is(a: unknown, b: unknown, msg?: string) {
    if (Object.is(a, b)) {
      return true;
    }
    console.log('FAIL');
    msg && console.log(msg);
    console.log('Expected: ', a);
    console.log('Actual:   ', b);
    throw new Error('Failed');
  }
  not(a: unknown, b: unknown, msg?: string) {
    if (!Object.is(a, b)) {
      return true;
    }
    console.log('FAIL');
    msg && console.log(msg);
    console.log('Should not b: ', a);
    throw new Error('Failed');
  }
}

let testIndex = 0;
let shouldFail = false;

function shouldSkip(name: string) {
  if (testIndex++ % shardCount != shardIndex) {
    skippedTests++;
    return true;
  } else if (testFilter && name.indexOf(testFilter) != -1) {
    skippedTests++;
    return true;
  }
  return false;
}

let beforeEach = () => {};

function _runTest<T extends unknown[]>(
  name: string,
  f: (t: Asserts, ...args: T) => void,
  ...args: T
) {
  beforeEach();
  console.time(name);
  try {
    console.log(name);
    f(new Asserts(), ...args);
  } finally {
    console.timeEnd(name);
  }
}

function test<T extends unknown[]>(
  name: string,
  f: (t: Asserts, ...args: T) => void,
  ...args: T
) {
  if (shouldSkip(name)) {
    return;
  }
  try {
    _runTest(name, f, ...args);
    passedTests++;
    console.log('OK');
  } catch (ex) {
    failedTests++;
    console.log(filterTrace(ex.stack));
  }
}
test.beforeEach = function(hook: () => void) {
  const head = beforeEach;
  beforeEach = () => {
    head();
    hook();
  };
};

test.failing = function failing<T extends unknown[]>(
  name: string,
  f: (t: Asserts, ...args: T) => void,
  ...args: T
) {
  if (shouldSkip(name)) {
    return;
  }
  let finished = false;
  try {
    _runTest(name, f, ...args);
    finished = true;
  } catch (ex) {
    passedTests++;
    console.log('Expected failure: ', ex);
  }
  if (finished) {
    console.log('FAIL: test marked as failing but passed');
    failedTests++;
  }
};

export { test };

export function setup_test(f: () => void) {
  defs.test_flag = true;

  run('clearall');

  run('e=quote(e)');
  try {
    f();
  } finally {
    defs.test_flag = false;
  }
}

// Use this when order of execution doesn't matter.
// (e.g. s doesn't set any variables)
export function run_shardable_test(s: string[], prefix = '') {
  setup_test(() => {
    for (let i = 0; i < s.length; i += 2) {
      test((prefix || `${testIndex}: `) + s[i], t => {
        defs.out_count = 0;

        t.is(s[i + 1], run(s[i]));
      });
    }
  });
}

export function run_test(s: string[], name?: string) {
  setup_test(() => {
    test(name || `${testIndex}`, t => {
      for (let i = 0; i < s.length; i += 2) {
        defs.out_count = 0;

        t.is(s[i + 1], run(s[i]), `${i}: ${s[i]}`);
      }
    });
  });
}

// The value of a number as run() prints it: 0.5..., 1.5*10^(-7), inf; NaN for
// anything else
export function parseNumber(s: string): number {
  if (/^-?inf$/.test(s)) {
    return s === 'inf' ? Infinity : -Infinity;
  }
  const m = s.match(/^(-?[\d.]+?)(?:\.\.\.)?(?:\*10\^\(?(-?\d+)\)?)?$/);
  return m ? Number(`${m[1]}e${m[2] || 0}`) : NaN;
}

export function isClose(a: number, b: number, tolerance: number): boolean {
  return a === b || Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b));
}

// [input, value] with values computed outside of Algebrite. The result must
// be a closed form: `open` is what an unevaluated one contains. Every pair is
// a test of its own, so that one failure does not hide the next.
export function run_value_test(cases: [string, number][], open: RegExp, tolerance: number) {
  cases.forEach(([input, expected]) =>
    setup_test(() =>
      test(input, (t) => {
        run('clearall'); // e is the number here
        run('maxFixedPrintoutDigits=15');
        const result = run(input) as string;
        t.is(false, open.test(result) || /Stop|nil/.test(result), result);
        const value = parseNumber(run(`float(${result})`) as string);
        t.is(true, isClose(value, expected, tolerance), `${result} is ${value}, not ${expected}`);
      })
    )
  );
}

// the integral of f from 0 to b, Gauss-Legendre with 3 points on 100 pieces
function area(f: (u: number) => number, b: number): number {
  const h = b / 200;
  const r = h * Math.sqrt(0.6);
  let sum = 0;
  for (let k = 1; k < 200; k += 2) {
    sum += 5 * f(k * h - r) + 8 * f(k * h) + 5 * f(k * h + r);
  }
  return (sum * h) / 9;
}

// Stirling's series, after moving t up to 20
function gamma(t: number): number {
  return t < 20
    ? gamma(t + 1) / t
    : Math.sqrt((2 * Math.PI) / t) * (t / Math.E) ** t * Math.exp(1 / (12 * t) - 1 / (360 * t ** 3) + 1 / (1260 * t ** 5));
}
// the derivatives of the series of digamma, up to t^(-n-8)
function polygamma(n: number, t: number): number {
  const f = gamma(n + 1);
  if (t < 40) {
    return polygamma(n, t + 1) - ((-1) ** n * f) / t ** (n + 1);
  }
  const term = (b: number, k: number) => ((b * gamma(n + k)) / gamma(k + 1)) * t ** (-n - k);
  return (-1) ** (n + 1) * (f / n / t ** n + f / (2 * t ** (n + 1)) + term(1 / 6, 2) + term(-1 / 30, 4) + term(1 / 42, 6));
}
function digamma(t: number): number {
  return t < 20
    ? digamma(t + 1) - 1 / t
    : Math.log(t) - 1 / (2 * t) - 1 / (12 * t ** 2) + 1 / (120 * t ** 4) - 1 / (252 * t ** 6);
}

// sum s^k*(t/2)^(2k+n)/(k!*Gamma(n+k+1)), n no integer, small t
function besselSeries(n: number, t: number, s: number): number {
  let sum = 0;
  for (let k = 0, f = 1; k < 40; f *= ++k) {
    sum += (s ** k * (t / 2) ** (2 * k + n)) / f / gamma(n + k + 1);
  }
  return sum;
}

const { sin, cos, tan, sinh, cosh, tanh, exp, log, sqrt, abs, floor } = Math;
const JS: { [name: string]: unknown } = {
  ...{ sin, cos, tan, sinh, cosh, tanh, exp, log, sqrt, abs, floor },
  log: (t: number, base = Math.E) => log(t) / log(base),
  arcsin: Math.asin,
  arccos: Math.acos,
  arctan: Math.atan,
  arcsinh: Math.asinh,
  arccosh: Math.acosh,
  arctanh: Math.atanh,
  ceiling: Math.ceil,
  round: (t: number) => Math.floor(t + 0.5),
  sgn: Math.sign,
  dirac: (t: number) => (t ? 0 : NaN), // beside the impulse
  mod: (a: number, b: number) => ((a % b) + b) % b,
  // Newton for w*exp(w) = t; branch -1 starts below w = -1
  lambertw: (t: number, branch = 0) => {
    const near = sqrt(2 * (1 + Math.E * t)); // NaN where no branch is real
    let w = branch ? (t > -0.25 ? log(-t) - log(-log(-t)) : -1 - near) : t > 1 ? log(t) : near - 1;
    for (let i = 0; i < 50; i++) {
      w -= (w - t * exp(-w)) / (1 + w);
    }
    return w;
  },
  max: Math.max,
  min: Math.min,
  Gamma: gamma,
  factorial: (t: number) => gamma(t + 1),
  digamma,
  polygamma,
  harmonic: (t: number) => digamma(t + 1) - digamma(1),
  binomial: (n: number, k: number) => gamma(n + 1) / (gamma(k + 1) * gamma(n - k + 1)),
  // Bessel's integral, the midpoint rule is exact here up to rounding
  besselj: (n: number, t: number) => {
    if (n % 1) {
      return besselSeries(n, t, -1);
    }
    const angles = Array.from({ length: 60 }, (_, k) => ((k + 0.5) * Math.PI) / 60);
    return angles.reduce((sum, u) => sum + cos(n * u - t * sin(u)), 0) / 60;
  },
  // the integral up to 12/t+n is the one to infinity
  besselk: (n: number, t: number) => area((u) => exp(-t * cosh(u)) * cosh(n * u), Math.acosh(1 + (40 + 5 * n) / t)),
  bessely: (n: number, t: number) => {
    if (n % 1) {
      const c = Math.PI * n;
      return (besselSeries(n, t, -1) * cos(c) - besselSeries(-n, t, -1)) / sin(c);
    }
    const wave = area((u) => sin(t * sin(u) - n * u), Math.PI);
    const end = Math.asinh((40 + 5 * n) / t);
    return (wave - area((u) => (exp(n * u) + (-1) ** n * exp(-n * u)) * exp(-t * sinh(u)), end)) / Math.PI;
  },
  Ei: (t: number) => {
    let sum = 0.5772156649015329 + log(abs(t));
    for (let k = 1, p = 1; k < 60; k++) {
      p *= t / k;
      sum += p / k;
    }
    return sum;
  },
  besseli: (n: number, t: number) => {
    if (n % 1) {
      return besselSeries(n, t, 1);
    }
    const angles = Array.from({ length: 60 }, (_, k) => ((k + 0.5) * Math.PI) / 60);
    return angles.reduce((sum, u) => sum + cos(n * u) * exp(t * cos(u)), 0) / 60;
  },
  erf: (t: number) => (2 / sqrt(Math.PI)) * area((u) => exp(-u * u), t),
  erfc: (t: number) => 1 - (2 / sqrt(Math.PI)) * area((u) => exp(-u * u), t),
  Si: (t: number) => area((u) => sin(u) / u, t),
  fresnels: (t: number) => area((u) => sin((Math.PI * u * u) / 2), t),
  fresnelc: (t: number) => area((u) => cos((Math.PI * u * u) / 2), t),
  pi: Math.PI,
  e: Math.E,
  and: (...c: unknown[]) => c.every(Boolean),
  or: (...c: unknown[]) => c.some(Boolean),
  piecewise: (value: number, condition?: unknown, ...rest: unknown[]): number =>
    condition === undefined || condition ? value : (JS.piecewise as any)(...rest),
};

// An expression as it is typed or printed, as a function of its variables
// that Algebrite has no part in. A list gives an array.
export function compileJs(s: string, variables: string[]): (...values: number[]) => any {
  // -x^2 is -(x^2), which ** refuses without parentheses
  const js = s
    .replace(/(\w+|\([^()]*\))!(?!=)/g, 'factorial($1)')
    .replace(/(^|[([,*/+<>=-])-/g, '$1-1*')
    .replace(/\^/g, '**');
  const f = new Function(...variables, ...Object.keys(JS), `return ${js}`);
  return (...values) => f(...values, ...Object.values(JS));
}

// the same numbers in every run
export function randomNumbers(seed: number): () => number {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

export function ava_run(t, input, expected) {
  setup_test(() => t.is(expected, run(input)));
}
