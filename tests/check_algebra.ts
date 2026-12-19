import { run } from '../runtime/run';
import { compileJs, randomNumbers, setup_test, test } from '../test-harness';

// simplify, factor, expand, apart and gcd against their argument: input and
// output must have the same value wherever the input has one, computed
// outside of Algebrite. The random expressions are the same in every run.

const POINTS: [number, number][] = [
  [0.7, 1.9], [1.3, 0.4], [2.6, 3.1], [-0.8, 1.7], [-1.6, 0.3],
  [0.45, -1.2], [2.2, -0.6], [-0.35, -1.4], [-2.3, -0.9], [3.4, -2.7],
];

// the points where f is too large say nothing
function checkSameValue(t: any, input: string, output: string) {
  const f = compileJs(input, ['x', 'y']);
  if (/divide by zero/.test(output) && !POINTS.some(([x, y]) => Number.isFinite(f(x, y)))) {
    return; // 1/(x-x)
  }
  t.is(false, /Stop|nil/.test(output), output);
  const g = compileJs(output, ['x', 'y']);
  POINTS.forEach(([x, y]) => {
    const v = f(x, y);
    // rounding errors that cancel in the input are no error of the output
    const steady = Math.abs(f(x * (1 + 1e-11), y * (1 - 1e-11)) - v) < 1e-8 * Math.max(1, Math.abs(v));
    if (Number.isFinite(v) && Math.abs(v) < 1e8 && steady) {
      const w = g(x, y);
      const same = Math.abs(v - w) < 1e-7 * Math.max(1, Math.abs(v));
      t.is(true, same, `${input} is ${v} at ${x}, ${y}, but ${w} as ${output}`);
    }
  });
}

const checkValue = (fn: string, input: string) =>
  test(`${fn}(${input})`, (t) => checkSameValue(t, input, run(`${fn}(${input})`) as string));

const random = randomNumbers(20261218);
const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
const int = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
const repeat = <T>(n: number, f: () => T): T[] => Array.from({ length: n }, f);

function randomExpression(depth: number): string {
  if (depth === 0) {
    return pick(['x', 'x', 'y', 'x', String(int(1, 5)), `${int(1, 3)}/${int(2, 5)}`, '-x', '2*y']);
  }
  const a = () => randomExpression(depth - 1);
  return pick([
    () => `(${a()})+(${a()})`,
    () => `(${a()})-(${a()})`,
    () => `(${a()})*(${a()})`,
    () => `(${a()})/(${a()})`,
    () => `(${a()})^${int(2, 3)}`,
    () => `(${a()})^(-1)`,
    () => `sqrt(${a()})`,
    () => `sqrt((${a()})^2)`,
    () => `abs(${a()})`,
    () => `${pick(['sin', 'cos', 'tan'])}(${a()})`,
    () => `${pick(['sinh', 'cosh', 'tanh'])}(${a()})`,
    () => `exp(${a()})`,
    () => `log(${a()})`,
    () => `arctan(${a()})`,
  ])();
}

// the summands of a printed sum
function terms(s: string): string[] {
  const parts = [''];
  let depth = 0;
  [...s].forEach((c, i) => {
    depth += c === '(' ? 1 : c === ')' ? -1 : 0;
    if (depth === 0 && i > 0 && /[+-]/.test(c)) {
      parts.push('');
    }
    parts[parts.length - 1] += c;
  });
  return parts.map((p) => p.replace(/^\+/, ''));
}

// c0+c1*x+...
const polynomial = (degree: number, v = 'x') =>
  Array.from({ length: degree + 1 }, (_, k) => `(${k === degree ? int(1, 4) : int(-6, 6)})*${v}^${k}`).join('+');

setup_test(() => {
  [
    'sin(x)^2+cos(x)^2',
    'sin(2*x)/(2*cos(x))',
    '(1-cos(2*x))/2',
    'tan(x)*cos(x)',
    '1/cos(x)^2-tan(x)^2',
    'cosh(x)^2-sinh(x)^2',
    'exp(x)*exp(y)/exp(x-y)',
    'exp(log(x)+y)',
    'log(x^2)',
    'log(x*y)-log(y)',
    'log(x^2*y^2)',
    'log(x/y)+log(y)',
    'sqrt(x^2)',
    'sqrt(x^2*y)',
    'sqrt(x)*sqrt(y)',
    'sqrt(x*y)/sqrt(y)',
    'sqrt(x^2+2*x*y+y^2)',
    'sqrt(x/y)*sqrt(y/x)',
    '(x^6)^(1/2)',
    '(x^2)^(3/2)/x',
    '(x^4)^(1/4)',
    'x/abs(x)',
    'abs(x)*abs(y)-abs(x*y)',
    'abs(x)^3/x',
    '(x^2-y^2)/(x-y)',
    '(x^3-y^3)/(x-y)-x*y',
    '1/(x-y)+1/(x+y)',
    'x/(x^2-1)-1/(x-1)',
    '(1/x-1/y)/(1/x^2-1/y^2)',
    '1/(1+1/(1+1/x))',
    '1/(sqrt(x)-sqrt(y))',
    '(sqrt(x)-1)/(x-1)',
    'sqrt(3+2*sqrt(2))*x',
    'sqrt(5-2*sqrt(6))+y',
    'arctan(1/x)+arctan(x)',
    'arctan(tan(x))',
    'arcsin(sin(x))',
    'arccos(cos(y))',
    'sin(arccos(x/4))',
    'tan(arcsin(x/4))',
    'cos(arctan(x))',
    'sin(x+y)-sin(x)*cos(y)',
    'cos(x)^4-sin(x)^4',
    '4^x/2^x',
    '(2^x)^2-4^x+x',
    'x^y*x^2/x^(y-1)',
    '(x^y)^2',
    '(x*y)^(1/3)/y^(1/3)',
    '(exp(2*x)-1)/(exp(x)-1)',
    'sgn(x)*abs(x)',
  ].forEach((input) => checkValue('simplify', input));

  [1, 2, 3].forEach((depth) =>
    repeat([20, 60, 60][depth - 1], () => checkValue('simplify', randomExpression(depth)))
  );

  // a product of polynomials comes back with at least as many factors
  const checkFactor = (factors: string[]) => {
    const input = factors.map((f) => `(${f})`).join('*');
    test(`factor(${input})`, (t) => {
      const output = run(`factor(expand(${input}))`) as string;
      checkSameValue(t, input, output);
      const found = (output.match(/\([^()]*(\([^()]*\)[^()]*)*\)(\^\d+)?/g) || [])
        .filter((f) => /[xy]/.test(f))
        .reduce((n, f) => n + +(f.match(/\)\^(\d+)$/) || [0, 1])[1], 0);
      const single = (output.match(/(^|[-*])[xy](\^\d+)?(?=\*|$)/g) || [])
        .reduce((n, f) => n + +(f.match(/\^(\d+)$/) || [0, 1])[1], 0);
      const expected = factors.filter((f) => /[xy]/.test(f)).length;
      t.is(true, found + single >= expected, `${expected} factors, not ${output}`);
    });
  };
  repeat(25, () => checkFactor(repeat(int(2, 4), () => polynomial(int(1, 3)))));
  repeat(25, () =>
    checkFactor(repeat(int(2, 3), () => `${int(1, 4)}*x^${int(1, 2)}+(${int(-5, 5)})*x*y+${int(1, 5)}*y+(${int(-3, 3)})`))
  );

  repeat(25, () => checkValue('expand', `(${polynomial(2)})*(${polynomial(1, 'y')})^${int(2, 3)}`));

  // distinct linear denominators give one term each
  repeat(25, () => {
    const zeros = [-4, -3, -2, -1, 1, 2, 3, 4].filter(() => random() < 0.4);
    const input = `(${polynomial(int(0, zeros.length + 1))})/(${[...zeros.map((z) => `(x-(${z}))`), '(x^2+1)'].join('*')})`;
    test(`apart(${input})`, (t) => {
      const output = run(`apart(${input},x)`) as string;
      checkSameValue(t, input, output);
      terms(output).forEach((term) => {
        const f = compileJs(term, ['x']);
        const poles = zeros.filter((z) => Math.abs(f(z + 1e-9)) > 1e4);
        t.is(true, poles.length <= 1, `${term} has the poles ${poles}`);
      });
    });
  });
  repeat(15, () =>
    checkValue('apart', `(${polynomial(2)})/((x-${int(1, 4)})^2*(x+${int(1, 4)})^3)`)
  );

  // At an integer the gcd divides both polynomials, the common factor
  // divides the gcd. The gcd of integer polynomials is primitive or not, a
  // numeric factor is left aside.
  repeat(40, () => {
    const [g, p, q] = [polynomial(int(1, 3)), polynomial(int(1, 3)), polynomial(int(1, 3))];
    test(`gcd((${g})*(${p}),(${g})*(${q}))`, (t) => {
      const output = run(`gcd(expand((${g})*(${p})),expand((${g})*(${q})))`) as string;
      t.is(false, /Stop|nil|gcd/.test(output), output);
      const [G, common, P, Q] = [output, g, p, q].map((s) => compileJs(s, ['x']));
      // the numeric factor between gcd and common factor is bounded
      [7, 11, 20].forEach((x) => {
        const divides = (a: number, b: number) =>
          [1, 2, 3, 4, 6, 8, 9, 12].some((c) => Math.abs((c * b) / a - Math.round((c * b) / a)) < 1e-9);
        t.is(true, divides(G(x), common(x) * P(x)), `${output} divides no ${P(x)} at ${x}`);
        t.is(true, divides(G(x), common(x) * Q(x)), `${output} divides no ${Q(x)} at ${x}`);
        t.is(true, divides(common(x), G(x)), `${g} does not divide ${output} at ${x}`);
      });
    });
  });

  // nested radicals: those that can be denested, and others close to them
  repeat(40, () => {
    const [u, v, n] = [int(1, 4), int(1, 4), int(2, 3)];
    const w = pick(['2', '3', '5', '6', '3/2', '5/3', 'x^2', '3*x^4']);
    const power =
      n === 2
        ? `${u ** 2}+${v ** 2}*(${w})+${2 * u * v}*(${w})^(1/2)`
        : `${u ** 3}+${3 * u * v ** 2}*(${w})+(${3 * u ** 2 * v}+${v ** 3}*(${w}))*(${w})^(1/2)`;
    checkValue('simplify', `(${power})^(1/${n})`);
    checkValue('simplify', `(${int(1, 9)}+(${int(-3, 6)})*${pick(['1', 'x', 'x^2', '5^(1/3)'])}*(${w})^(${pick(['1/2', '-1/2'])}))^(1/${n})`);
  });
});
