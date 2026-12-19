import { run } from '../runtime/run';
import { compileJs, randomNumbers, setup_test, test } from '../test-harness';

// Derivatives of functions of x, y and z (d, gradient, jacobian, hessian,
// laplacian, curl, div) against difference quotients of the function itself,
// both computed outside of Algebrite.

const XYZ = ['x', 'y', 'z'];
type Point = number[];
type F = (...p: Point) => number;

// the calls that stay unevaluated; a line fails as soon as there is a result
const UNSOLVED = ['d(besselj(y,x),y)', 'd(hermite(y,x*y),y)', 'd(polygamma(x,y),x)'];

// f'(0) is the sum of W[k-1]*(f(k*h)-f(-k*h))/h, up to h^10
const W = [5 / 6, -5 / 21, 5 / 84, -5 / 504, 1 / 1260];
const partial = (f: F, k: number, h: number): F => (...p) => {
  const at = (s: number) => f(...p.map((v, j) => (j === k ? v + s : v)));
  return W.reduce((sum, w, j) => sum + w * (at((j + 1) * h) - at(-(j + 1) * h)), 0) / h;
};

// the derivative of f for each index in `orders`, NaN where two step sizes
// do not agree: beside a singularity or a kink
function derivative(f: F, orders: number[], p: Point): number {
  const [a, b] = [0.01, 0.006].map((h) => orders.reduce((g, k) => partial(g, k, h), f)(...p));
  return Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a)) ? a : NaN;
}

const POINTS: Point[] = [
  [0.7, 1.2, 0.55], [1.3, 0.6, 1.7], [-0.4, 0.9, 1.1], [0.8, -1.1, 0.37], [-0.6, -0.7, -1.37], [0.45, 0.35, -0.55],
];

const flat = (list: any): number[] => (Array.isArray(list) ? [].concat(...list.map(flat)) : [list]);

// expected: the same nested list as the result has, of functions of a point
function check(call: string, expected: (p: Point) => any) {
  test(call, (t) => {
    run('e=exp(1)');
    // the derivative of an impulse is 0 beside it, too
    const result = (run(call) as string).replace(/d\(dirac\(((?:[^()]|\([^()]*\))*)\),\w\)/g, 'dirac($1)');
    const open = /Stop|nil|\bd\(/.test(result);
    if (UNSOLVED.includes(call)) {
      t.is(true, open, `solved now, take it out of UNSOLVED: ${result}`);
      return;
    }
    const wanted = POINTS.map(expected);
    if (!wanted.some((w) => flat(w).some(Number.isFinite))) {
      return; // log(0) and the like: nothing to compare with, a Stop is fine
    }
    t.is(false, open, result);
    const value = compileJs(result, XYZ);
    const shape = (list: any): string => (Array.isArray(list) ? `[${list.map(shape)}]` : '.');
    POINTS.forEach((p, j) => {
      const found = value(...p);
      t.is(shape(wanted[j]), shape(found), result);
      flat(wanted[j]).forEach((w, k) => {
        if (!Number.isFinite(w)) {
          return; // the function itself has no value there
        }
        const v = flat(found)[k];
        t.is(true, Math.abs(v - w) < 1e-5 * Math.max(1, Math.abs(w)), `${v}, not ${w} at ${p}: ${result}`);
      });
    });
  });
}

const js = (f: string) => compileJs(f, XYZ) as F;
const index = (variables: string[]) => variables.map((v) => XYZ.indexOf(v));

// d(f,x,y,y) and d(f,x,y,2)
function checkD(f: string, variables: string[]) {
  const expected = (p: Point) => derivative(js(f), index(variables), p);
  check(`d(${[f, ...variables]})`, expected);
  const [x, n] = [variables[variables.length - 1], variables.length];
  if (n > 1 && variables.every((v) => v === x)) {
    check(`d(${f},${x},${n})`, expected);
  } else if (n > 2 && variables[1] === x && variables[2] === x) {
    check(`d(${f},${variables[0]},${x},2)`, expected);
  }
}

const list = (v: string[]) => `[${v}]`;

function checkGradient(f: string, v: string[]) {
  const expected = (p: Point) => index(v).map((k) => derivative(js(f), [k], p));
  check(`d(${f},${list(v)})`, expected);
  check(`gradient(${f},${list(v)})`, expected);
}

// the rows belong to the functions, the columns to the variables
function checkJacobian(fs: string[], v: string[]) {
  check(`jacobian(${list(fs)},${list(v)})`, (p) =>
    fs.map((f) => index(v).map((k) => derivative(js(f), [k], p)))
  );
}

function checkHessian(f: string, v: string[]) {
  check(`hessian(${f},${list(v)})`, (p) =>
    index(v).map((j) => index(v).map((k) => derivative(js(f), [j, k], p)))
  );
}

const total = (parts: number[]) => parts.reduce((a, b) => a + b, 0);

function checkLaplacian(f: string, v: string[]) {
  check(`laplacian(${f},${list(v)})`, (p) => total(index(v).map((k) => derivative(js(f), [k, k], p))));
}

function checkField(a: string[]) {
  const D = (i: number, k: number, p: Point) => derivative(js(a[i]), [k], p);
  check(`div(${list(a)})`, (p) => total([0, 1, 2].map((k) => D(k, k, p))));
  check(`curl(${list(a)})`, (p) => [
    D(2, 1, p) - D(1, 2, p),
    D(0, 2, p) - D(2, 0, p),
    D(1, 0, p) - D(0, 1, p),
  ]);
}

const random = randomNumbers(20261221);
const pick = <T>(of: T[]): T => of[Math.floor(random() * of.length)];
const int = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
const repeat = <T>(n: number, f: () => T): T[] => Array.from({ length: n }, f);

function randomFunction(depth: number): string {
  if (!depth) {
    return pick(['x', 'y', 'z', 'x*y', 'y*z', 'x-y', 'x^2', '2*y', 'z/3', 'x+z']);
  }
  const u = () => randomFunction(depth - 1);
  return pick([
    () => `(${u()})*(${u()})`,
    () => `(${u()})+(${u()})`,
    () => `(${u()})-${int(2, 4)}*(${u()})`,
    () => `(${u()})/(${u()})`,
    () => `(${u()})/(2+(${u()})^2)`,
    () => `${pick(['sin', 'cos', 'tanh', 'arctan', 'arcsinh', 'sinh', 'exp', 'abs', 'erf'])}(${u()})`,
    () => `sqrt(1+(${u()})^2)`,
    () => `${pick(['max', 'min'])}(${u()},${u()})`,
    () => `log(${pick(['abs(', '1+abs('])}${u()}))`,
    () => `(${u()})^${pick(['2', '3', '(-1)', '(-2)'])}`,
    () => `(1+(${u()})^2)^(${u()})`,
  ])();
}

setup_test(() => {
  const smooth = [
    'x^3*y^2*z', 'sin(x*y)', 'exp(x*y*z)', 'x/y', '(x-y)/(x+y)', '1/(x^2+y^2+z^2)', 'sqrt(x^2+y^2+z^2)', 'log(x^2+y^2)', 'arctan(y/x)',
    'x^y', 'y^(x*y)', '(1+x^2)^(y*z)', '2^(x*y)', 'cos(x-y)^2', 'tan(x*y/3)', 'exp(-x^2-y^2)*z', 'x*exp(y/z)', 'sinh(x)*cosh(y*z)', 'arcsin(x*y/3)',
    'arccos(x/2)*y', 'arccosh(2+x^2*y^2)', 'arctanh(x*y/4)', 'tanh(x-y*z)', 'abs(x*y)', 'abs(x)^3*y', 'sgn(x)*y^2', 'log(abs(x*y),2)', 'log(y^2+1,x^2+3)',
    'erf(x/y)', 'erfc(x*y)', 'Si(x*y)', 'fresnels(x*y)', 'fresnelc(x-y)', 'besselj(2,x*y)', 'besselj(0,x+y^2)', 'besseli(0,x*y)', 'besseli(3,x-y^2)', 'besselk(0,x*y)', 'besselk(3,x*y)', 'besselj(1/3,x*y)', 'bessely(1/3,x*y)', 'besseli(1/3,x*y)', 'besselk(2/3,x*y)', 'lambertw(x^2*y^2)', 'piecewise(x*y,x<y,x^2)', 'x^(1/3)*y^(2/3)',
    'max(x,y)', 'min(x,y)', 'max(x*y,z,x^2)', 'min(x,y^2,z,1)', 'max(x,0.5)^2*y', 'exp(min(x,x^3))', 'abs(max(x,-y))', 'max(x,min(y,z))',
    'sin(x)^2*cos(y)^3', 'exp(sin(x*y))', '(x*y+z)^4', 'sqrt(x*y+3)/z', '7', 'z', 'x^2*y-x^2*y',
  ];
  smooth.forEach((f) => {
    [['x'], ['y'], ['x', 'y'], ['y', 'x'], ['x', 'x'], ['x', 'y', 'y']].forEach((v) => checkD(f, v));
    checkGradient(f, XYZ);
    checkHessian(f, ['x', 'y']);
    checkLaplacian(f, XYZ);
  });
  [['besselj(y,x)', 'y'], ['hermite(y,x*y)', 'y'], ['polygamma(x,y)', 'x']].forEach(([f, v]) => checkD(f, [v]));
  ['x!', 'Gamma(x+y)', 'binomial(x,y)', 'digamma(x*y)', 'harmonic(x)*y', 'harmonic(x^2+y)', 'polygamma(1,x)', 'polygamma(3,x*y)', 'x*polygamma(2,x-y)'].forEach((f) => {
    [['x'], ['y'], ['x', 'x'], ['x', 'y']].forEach((v) => checkD(f, v));
    checkHessian(f, ['x', 'y']);
  });
  ['mod(x,y)', 'mod(x,3)', 'mod(x^2*y,2/3)', 'sin(mod(x,1))*y', 'mod(3,x*y)', 'mod(mod(x,1),y)', 'x*mod(x*y,1/2)^2', 'mod(floor(3*x)*y,2)'].forEach((f) => {
    [['x'], ['y'], ['x', 'x'], ['x', 'y']].forEach((v) => checkD(f, v));
    checkGradient(f, XYZ);
  });
  ['x!', '(2*x)!*y', '(x*y)!/x!', 'Gamma(x+y)', '(x+y)!/(x!*y!)', 'binomial(x,y)', 'binomial(x,2)', 'floor(3*x)*y', 'x*round(2*y)+ceiling(x+y)', '(-1)^floor(5*x)*sin(x*y)'].forEach((f) => {
    ['x', 'y'].forEach((v) => checkD(f, [v]));
    checkGradient(f, XYZ);
  });
  checkD('x!*y!', ['x', 'y']);
  ['x^4*y^3', 'sin(x*y)*z', 'exp(x-2*y)'].forEach((f) => checkD(f, ['x', 'y', 'y', 'x']));
  checkD('x*y^2*z^3', ['z', 'x', 'y']);
  checkJacobian(['x*cos(y)', 'x*sin(y)'], ['x', 'y']);
  checkJacobian(['x*sin(y)*cos(z)', 'x*sin(y)*sin(z)', 'x*cos(y)'], XYZ);
  checkJacobian(['x*y', 'y*z', 'z*x', 'x'], ['z', 'x']);
  checkJacobian(['x^2*y'], ['y', 'x', 'z']);
  checkField(['x*y*z', 'x^2*sin(y)', 'exp(x*z)']);
  checkField(['-y/(x^2+y^2)', 'x/(x^2+y^2)', 'z']);
  checkField(['1', 'x', 'x*y']);
  repeat(60, () => checkD(randomFunction(2), repeat(int(1, 3), () => pick(XYZ))));
  repeat(20, () => checkD(randomFunction(3), repeat(int(1, 2), () => pick(XYZ))));
  repeat(12, () => {
    const f = () => randomFunction(pick([1, 1, 2]));
    checkJacobian([f(), f()], ['x', 'y']);
    checkHessian(f(), pick([['x', 'y'], XYZ]));
    checkLaplacian(f(), XYZ);
    checkField([f(), f(), f()]);
  });
});
