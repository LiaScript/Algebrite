import { run } from '../runtime/run';
import { compileJs, setup_test, test } from '../test-harness';

// dsolve against the equation itself: the solution goes in with numbers for
// the constants, its derivatives are difference quotients outside of
// Algebrite. Conditions are checked in the same way, and the general solution
// must have as many constants as the order leaves open.

type Fn = (x: number) => number;
const CONSTANTS = [
  [0.7, -0.4, 1.3, 0.6],
  [-1.2, 0.9, 0.3, -0.8],
  [2.1, 1.4, -0.6, 0.5],
];
const PARAMETERS = ['a', 'b'];
const VALUES = [1.3, 0.7]; // of a and b, positive
const NAMES = ['C1', 'C2', 'C3', 'C4', ...PARAMETERS];

// 8th order, so that four of them in a row keep 6 digits
const derivative = (f: Fn, h: number): Fn => (x) =>
  ((f(x + h) - f(x - h)) * (4 / 5) -
    (f(x + 2 * h) - f(x - 2 * h)) / 5 +
    (f(x + 3 * h) - f(x - 3 * h)) * (4 / 105) -
    (f(x + 4 * h) - f(x - 4 * h)) / 280) / h;

const iterated = (f: Fn, order: number, h: number): Fn =>
  order === 0 ? f : derivative(iterated(f, order - 1, h), h);

// y', y'' as numbers; NaN where f has none or a pole is too near
function derivatives(f: Fn, order: number, x: number): number[] {
  return Array.from({ length: order + 1 }, (_, k) => {
    const [p, q] = [iterated(f, k, 0.01)(x), iterated(f, k, 0.02)(x)];
    return Math.abs(p - q) < 1e-7 * (1 + Math.abs(p)) && Math.abs(p) < 1e4 ? p : NaN;
  });
}

// d(y(x),x,2) and y(x) of the functions fs as y2 and y0
function placeholders(s: string, fs: string[], x: string): string {
  return fs.reduce(
    (acc, f) =>
      acc
        .replace(new RegExp(`d\\(${f}\\(${x}\\),${x}(?:,(\\d))?\\)`, 'g'), (_, k) => `${f}${k || 1}`)
        .replace(new RegExp(`\\b${f}\\(${x}\\)`, 'g'), `${f}0`),
    s
  );
}

const orderOf = (s: string, f: string) =>
  Math.max(0, ...(s.match(new RegExp(`\\b${f}\\d`, 'g')) || []).map((m) => +m.slice(f.length)));

// solutions: one function y(x) or, for a system, all of them
function checkSolutions(
  t: any, result: string, solutions: string[], fs: string[], x: string, eqs: string[], conds: string[]
) {
  const equations = eqs.map((e) => placeholders(e, fs, x));
  const orders = fs.map((f) => Math.max(...equations.map((e) => orderOf(e, f))));
  const variables = fs.reduce(
    (acc: string[], f, i) => [...acc, ...Array.from({ length: orders[i] + 1 }, (_, k) => f + k)], []
  );
  const sides = equations.map((e) =>
    [...e.split('='), '0'].slice(0, 2).map((s) => compileJs(s.replace(/dirac\([^()]*\)/g, '0'), [x, ...PARAMETERS, ...variables]))
  );
  const compiled = solutions.map((s) => compileJs(s, [x, ...NAMES]));
  let checked = 0;
  CONSTANTS.forEach((c) => {
    const functions = compiled.map((f): Fn => (v) => f(v, ...c, ...VALUES));
    const [from, to] = DOMAIN[eqs[0]] || [-2.9, 3];
    for (let v = from; v < to; v += 0.37) {
      const values = functions.reduce(
        (acc: number[], f, i) => [...acc, ...derivatives(f, orders[i], v)], []
      );
      if (values.some((y) => !Number.isFinite(y))) {
        continue;
      }
      sides.forEach(([left, right]) => {
        const [l, r] = [left, right].map((f) => f(v, ...VALUES, ...values));
        if (!Number.isFinite(l - r)) {
          return;
        }
        const size = 1 + Math.max(Math.abs(l), ...values.map(Math.abs));
        t.is(true, Math.abs(l - r) < 1e-5 * size, `at ${x} = ${v}: ${l} = ${r} with ${result}`);
        checked++;
      });
    }
    conds.forEach((cond) => {
      const m = cond.match(/^(\w)('*)\((.*)\)=(.*)$/);
      const [at, value] = [m[3], m[4]].map((s) => compileJs(s, PARAMETERS)(...VALUES));
      const f = functions[fs.indexOf(m[1])];
      const y = m[2] ? derivatives(f, m[2].length, at)[m[2].length] : f(at);
      t.is(true, Math.abs(y - value) < 1e-6 * (1 + Math.abs(value)), `${cond}: ${y} with ${result}`);
    });
  });
  t.is(true, checked >= 9, `only ${checked} points for ${result}`);
  return orders.reduce((a, b) => a + b);
}

function dsolve(t: any, args: string): string {
  PARAMETERS.forEach((p) => run(`assume(${p},positive)`));
  const result = run(`dsolve(${args})`) as string;
  t.is(false, /Stop|dsolve|integral|nil/.test(result), result);
  return result;
}

// no solution is found for these: such a test fails as soon as it passes
const UNSOLVED = [
  'd(y(x),x,2)+sin(x)*y(x)=0',
];

// where the solution holds, when that is not everywhere: the root of
// y' = (1-y^2)^(1/2) is not negative, sin(x) is a solution while it rises
const DOMAIN: Record<string, [number, number]> = {
  'd(y(x),x)=sqrt(1-y(x)^2)': [-1.5, 1.5],
  'd(y(x),x)=sqrt(y(x))': [-1.9, 3],
  'd(y(x),x)=sqrt(y(x)^2-1)': [0.1, 3],
};

const constantsIn = (s: string) => new Set(s.match(/\bC\d/g) || []).size;

function checkEquation(equation: string, ...conds: string[]) {
  const [f, x] = equation.match(/d\((\w)\((\w)\)/).slice(1);
  const args = [equation, `${f}(${x})`, ...conds].join(',');
  (UNSOLVED.includes(equation) ? test.failing : test)(args, (t) => {
    const result = dsolve(t, args);
    const branches = result[0] === '[' ? result.slice(1, -1).split(/,(?![^(]*\))/) : [result];
    branches.forEach((s) => {
      const order = checkSolutions(t, s, [s], [f], x, [equation], conds);
      // Clairaut: the envelope of the lines has none
      const isEnvelope = s !== branches[0] && /^y\(x\)=x\*d\(y\(x\),x\)\+/.test(equation);
      t.is(isEnvelope ? 0 : order - conds.length, constantsIn(s), `constants of ${s}`);
    });
  });
}

// y' = f(x,y) with nothing but a relation H(x,y(x)) = C in the message: H does
// not change in the direction (1,f), and has the value C at the initial point
function checkRelation(slope: string, relation: string, ...conds: string[]) {
  const args = [`d(y(x),x)=${slope}`, 'y(x)', ...conds].join(',');
  test(args, (t) => {
    const [, left, right] = `${run(`dsolve(${args})`)}`.match(/implicit solution (.*) = (.*)$/) || [];
    t.is(relation, `${left} = ${right}`);
    const [H, f] = [left, slope].map((s) => compileJs(s.replace(/y\(x\)/g, 'y'), ['x', 'y']));
    let checked = 0;
    for (const [x, y] of [[0.3, 0.7], [1.6, -0.4], [2.7, 1.9], [-1.2, 2.3], [3.1, 0.2]]) {
      const k = f(x, y);
      const h = 1e-4 / Math.hypot(1, k);
      const along = H(x + h, y + k * h) - H(x - h, y - k * h);
      const across = H(x - k * h, y + h) - H(x + k * h, y - h);
      if (Number.isFinite(along + across)) {
        t.is(true, Math.abs(along) < 1e-5 * Math.abs(across), `${along} at ${x}, ${y} with ${left}`);
        checked++;
      }
    }
    t.is(true, checked >= 3);
    conds.forEach((cond) => {
      const [x0, y0] = cond.match(/-?\d+/g).map(Number);
      t.is(+right, H(x0, y0));
    });
  });
}

function checkSystem(equations: string[], fs: string[], ...conds: string[]) {
  const args = [`[${equations}]`, `[${fs.map((f) => f + '(t)')}]`, ...conds].join(',');
  test(args, (t) => {
    const result = dsolve(t, args);
    const solutions = result.slice(1, -1).split(/,(?![^(]*\))/);
    const order = checkSolutions(t, result, solutions, fs, 't', equations, conds);
    t.is(order - conds.length, constantsIn(result), `constants of ${result}`);
  });
}

// A right side with jumps: the equation is checked beside them, but the
// solution may still be put together wrongly. y^(0) ... y^(n-2) have to be
// continuous at each jump and y^(n-1) rises there by the weight of an impulse.
function checkJumps(equation: string, jumps: [number, number][], ...conds: string[]) {
  checkEquation(equation, ...conds);
  test(`${equation} at the jumps`, (t) => {
    const result = dsolve(t, [equation, 'y(x)', ...conds].join(','));
    const n = orderOf(placeholders(equation, ['y'], 'x'), 'y');
    CONSTANTS.forEach((c) => {
      const f = (x: number) => compileJs(result, ['x', ...NAMES])(x, ...c, ...VALUES);
      jumps.forEach(([at, weight]) => {
        const beside = (h: number) => {
          const y = [1, 2, 3, 4].map((k) => f(at + k * h)); // extrapolated to the jump
          const value = 4 * y[0] - 6 * y[1] + 4 * y[2] - y[3];
          return n === 1 ? [value] : [value, (-3 * value + 4 * y[0] - y[1]) / (2 * h)];
        };
        const [before, after] = [beside(-1e-3), beside(1e-3)];
        before.forEach((y, k) => {
          const rise = k === n - 1 ? weight : 0;
          t.is(true, Math.abs(after[k] - y - rise) < 1e-4, `y^(${k}) at ${at}: ${y}, ${after[k]} with ${result}`);
        });
      });
    });
  });
}

setup_test(() => {
  const [y1, y2, y3, y4] = ['d(y(x),x)', 'd(y(x),x,2)', 'd(y(x),x,3)', 'd(y(x),x,4)'];
  [
    // linear and separable, first order
    [`${y1}=x`],
    [`${y1}=a*y(x)`],
    [`${y1}=y(x)`, 'y(0)=2'],
    [`${y1}=y(x)`, 'y(b)=1'],
    [`${y1}+2*y(x)=x`],
    [`${y1}+2*y(x)=sin(x)`, 'y(0)=1'],
    [`${y1}+a*y(x)=b`],
    [`${y1}=-2*x*y(x)`, 'y(0)=1'],
    [`${y1}+y(x)/x=x^2`],
    [`x*${y1}-2*y(x)=x^3*cos(x)`],
    [`${y1}+y(x)*cos(x)=cos(x)`],
    [`${y1}+y(x)*tan(x)=sin(2*x)`, 'y(0)=1'],
    [`(1+x^2)*${y1}+2*x*y(x)=1`, 'y(0)=3'],
    [`${y1}-y(x)=exp(x)*x`],
    [`${y1}=1+y(x)^2`],
    [`${y1}=x*(1+y(x)^2)`],
    [`(1+x^2)*${y1}=1+y(x)^2`, 'y(0)=1'],
    [`${y1}=y(x)*(1-y(x))`, 'y(0)=1/2'],
    [`${y1}=a*y(x)*(1-y(x)/b)`],
    [`${y1}=x/y(x)`],
    [`${y1}=x/y(x)`, 'y(0)=1'],
    [`${y1}=y(x)^2`, 'y(0)=1'],
    [`${y1}=exp(x)*y(x)^2`, 'y(0)=1/2'],
    [`${y1}=sqrt(1-y(x)^2)`, 'y(0)=0'],
    [`${y1}=(1+y(x))*cos(x)`],
    [`${y1}=exp(-y(x))`, 'y(0)=1'],
    [`${y1}=-y(x)^3`, 'y(0)=1'],
    // the relation between x and y goes through log, exp, arcsin, ...
    [`${y1}=exp(-y(x))`],
    [`${y1}=exp(y(x))*x`, 'y(0)=-2'],
    [`${y1}=exp(x-y(x))`, 'y(0)=b'],
    [`${y1}=1+exp(y(x))`, 'y(0)=0'],
    [`${y1}=1-y(x)^2`],
    [`${y1}=1-y(x)^2`, 'y(0)=0'],
    [`${y1}=sqrt(1+y(x)^2)`, 'y(0)=0'],
    [`${y1}=sqrt(y(x)^2-1)`, 'y(0)=1.25'],
    [`${y1}=sqrt(y(x))`, 'y(0)=1'],
    [`${y1}=sin(y(x))`],
    [`${y1}=cos(y(x))`, 'y(0)=0'],
    [`${y1}=tan(y(x))`, 'y(0)=1'],
    [`${y1}=y(x)*log(y(x))`],
    [`${y1}=y(x)/(1+y(x))`, 'y(0)=1'],
    [`${y1}=exp(y(x)/x)+y(x)/x`, 'y(1)=-1'],
    // not the branch the inverse function gives
    [`${y1}=cos(y(x))^2`, 'y(0)=pi'],
    [`${y1}=sin(y(x))`, 'y(0)=4'],
    [`${y1}=1/cos(y(x))`, 'y(0)=pi'],
    [`${y1}=2*x*tan(y(x))`, 'y(0)=-1/5'],
    [`${y1}=1/cos(y(x))`, 'y(0)=-2'],
    [`${y1}=2*sin(y(x))^2`, 'y(0)=3'],
    [`${y1}=-(4+y(x))*log(4+y(x))`, 'y(0)=1'],
    // separable gives only a relation, Bernoulli the function
    [`${y1}+y(x)=y(x)^3`, 'y(0)=1/2'],
    // a function of k*x+y
    [`${y1}=(x+y(x))^2`],
    [`${y1}=(x+y(x))^2`, 'y(0)=1'],
    [`${y1}=(a*x+b*y(x))^2`],
    [`${y1}=(2*x-y(x)+1)^2`, 'y(0)=0'],
    [`${y1}=cos(x+y(x))`],
    [`${y1}=sin(x-y(x))`, 'y(0)=0'],
    [`${y1}=exp(x+y(x))-1`, 'y(0)=-1'],
    [`${y1}=1+(x-y(x))^2`, 'y(0)=1'],
    [`${y1}=1+(x-y(x))^2`, 'y(0)=0'],
    [`${y1}=1/(x+y(x))`],
    [`${y1}=1/(x+y(x))`, 'y(0)=1'],
    [`${y1}=1/(2*x+y(x))`, 'y(0)=1'],
    [`${y1}=(x+y(x)+1)/(x+y(x)-1)`],
    [`${y1}=1/(1+exp(y(x)))`],
    [`${y1}=1/(1+exp(y(x)))`, 'y(0)=1'],
    [`${y1}=sqrt(x*y(x))`, 'y(0)=4'],
    // not linear in y'
    [`${y1}^2=y(x)`],
    [`${y1}^2=y(x)`, 'y(0)=1'],
    [`${y1}^2=x*y(x)`],
    [`${y1}^2=x`],
    [`${y1}^2+y(x)^2=1`],
    [`${y1}^2+y(x)^2=1`, 'y(0)=0'],
    [`${y1}^2=y(x)^2`],
    [`${y1}^2-3*${y1}+2=0`],
    [`${y1}^3=y(x)`, 'y(0)=1'],
    [`${y1}=sqrt(1+${y1})`],
    [`exp(${y1})=x`],
    [`sqrt(1+${y1}^2)=y(x)`, 'y(0)=2'],
    [`y(x)*sqrt(1+${y1}^2)=3`, 'y(0)=2'],
    [`y(x)^2*(1+${y1}^2)=9`],
    [`y(x)*sqrt(1+${y1}^2)=3`],
    [`${y2}^2=${y1}`],
    // homogeneous about (x0,y0)
    [`${y1}=(2*x-y(x)+1)/(x+y(x)-2)`],
    [`${y1}=(2*x-y(x)+1)/(x+y(x)-2)`, 'y(0)=3'],
    [`${y1}=((y(x)-1)/(x+2))^2`],
    [`${y1}=((y(x)-1)/(x+2))^2`, 'y(0)=2'],
    // Clairaut
    [`y(x)=x*${y1}+${y1}^2`],
    [`y(x)=x*${y1}+${y1}^2`, 'y(2)=-1'],
    [`y(x)=x*${y1}+${y1}^2`, 'y(0)=1'],
    [`y(x)=x*${y1}+1/${y1}`],
    [`y(x)=x*${y1}+${y1}^3`],
    [`y(x)=x*${y1}+b*${y1}^2`],
    [`y(x)=x*${y1}+exp(${y1})`],
    [`y(x)=x*${y1}+sqrt(1+${y1}^2)`],
    // integrating factor in x or in y
    [`(2*x*y(x)^2-3*y(x)^3)+(7-3*x*y(x)^2)*${y1}=0`],
    [`(3*x*y(x)+y(x)^2)+(x^2+x*y(x))*${y1}=0`],
    [`(x^2+y(x)^2+x)+x*y(x)*${y1}=0`],
    // Bernoulli, homogeneous, exact, Riccati
    [`${y1}+y(x)=y(x)^2`, 'y(0)=2'],
    [`${y1}+y(x)/x=y(x)^2`],
    [`${y1}-y(x)=x*y(x)^3`],
    [`${y1}=y(x)/x+1`],
    [`x^2*${y1}=y(x)^2+x*y(x)+x^2`, 'y(1)=1'],
    [`${y1}=(x^2+y(x)^2)/(x*y(x))`],
    [`2*x*y(x)+(x^2+1)*${y1}=0`],
    [`x+y(x)*${y1}=0`, 'y(0)=2'],
    [`${y1}=y(x)^2-2/x^2`],
    [`${y1}=y(x)^2+y(x)-2`],
    // constant coefficients
    [`${y2}+y(x)=0`],
    [`${y2}+y(x)=0`, 'y(0)=1', "y'(0)=0"],
    [`${y2}+y(x)=0`, "y'(0)=1"],
    [`${y2}+y(x)=0`, 'y(0)=0', 'y(pi/2)=1'],
    [`${y2}+a*y(x)=0`],
    [`${y2}-a^2*y(x)=0`],
    [`${y2}+2*${y1}+5*y(x)=0`],
    [`${y2}+2*${y1}+y(x)=0`, 'y(0)=1', "y'(0)=2"],
    [`${y2}+3*${y1}+2*y(x)=exp(-x)`],
    [`${y2}-2*${y1}+y(x)=x*exp(x)`, 'y(0)=0', "y'(0)=1"],
    [`${y2}-y(x)=exp(2*x)`],
    [`${y2}-y(x)=x^2`, 'y(0)=0', 'y(1)=0'],
    [`${y2}+y(x)=sin(x)`],
    [`${y2}+4*y(x)=cos(2*x)`, 'y(0)=0', "y'(0)=0"],
    [`${y2}+y(x)=x*sin(x)`],
    [`${y2}+${y1}+y(x)=sin(x)`],
    [`${y2}+y(x)=tan(x)`],
    [`${y2}+y(x)=1/cos(x)`],
    [`${y2}-y(x)=1/(1+exp(x))`],
    [`${y2}-2*${y1}+y(x)=exp(x)/x`],
    [`${y2}+a*${y1}=b`],
    // each term alone has a solution, the sum had none
    [`${y2}-3*${y1}=sin(x)^2+cos(x)`],
    // an irreducible cubic as characteristic polynomial, one or three real zeros
    [`${y3}+${y1}+y(x)=1`],
    [`${y3}+${y1}+y(x)=x*exp(2*x)*sin(x)+cosh(x)+sin(x)^2`],
    [`${y3}+${y1}+y(x)=0`, 'y(0)=1'],
    [`${y3}+${y1}+y(x)=x`, 'y(0)=1', "y'(0)=0", "y''(0)=1"],
    [`${y3}+${y1}+y(x)=0`, 'y(1)=1', "y'(1)=b", "y''(1)=0"],
    [`${y3}-2*${y2}-3*${y1}-4*y(x)=x^2+x`],
    [`${y3}-3*${y1}+y(x)=exp(x)`, 'y(0)=1', "y'(0)=0", "y''(0)=1"],
    [`${y4}+${y2}+${y1}=x`, 'y(0)=1', "y'(0)=0", "y''(0)=1", "y'''(0)=0"],
    [`x^3*${y3}+y(x)=0`],
    // the constants had 28 digits, doubles lost the value
    [`${y3}+2*${y2}-3*${y1}-4*y(x)=cos(x)`, 'y(0)=0', "y'(0)=-2", "y''(0)=2"],
    // the frequency is a zero, once and twice
    [`${y4}+2*${y2}+y(x)=sin(x)`],
    [`${y3}-3*${y2}+3*${y1}-y(x)=x*exp(x)`],
    [`${y3}-y(x)=0`],
    [`${y3}-6*${y2}+11*${y1}-6*y(x)=x`],
    [`${y3}+${y1}=1`, 'y(0)=0', "y'(0)=0", "y''(0)=1"],
    [`${y4}+2*${y2}+y(x)=0`],
    [`${y4}-y(x)=0`, 'y(0)=1', "y'(0)=0", "y''(0)=0", "y'''(0)=0"],
    // order 2 with coefficients in x: exp(k*x^n) times a polynomial, Legendre,
    // Tschebyschow, Laguerre, Hermite, with right sides
    [`(x-1)*${y2}-x*${y1}+y(x)=0`],
    [`x*${y2}-(x+1)*${y1}+y(x)=0`],
    [`x*${y2}-(x+1)*${y1}+y(x)=x^2`],
    [`x*${y2}-(x+1)*${y1}+y(x)=x^2*exp(x)`],
    [`(1+x)*${y2}+x*${y1}-y(x)=(1+x)^2`, 'y(0)=1', "y'(0)=0"],
    [`(1-x^2)*${y2}-2*x*${y1}+2*y(x)=0`],
    [`(1-x^2)*${y2}-2*x*${y1}+6*y(x)=x`],
    [`(1-x^2)*${y2}-2*x*${y1}+2*y(x)=x`],
    [`(1-x^2)*${y2}-2*x*${y1}+12*y(x)=0`, 'y(0)=0', "y'(0)=-3"],
    [`(1-x^2)*${y2}-x*${y1}+4*y(x)=0`],
    [`(1-x^2)*${y2}-x*${y1}+9*y(x)=0`],
    [`(1+x^2)*${y2}-2*x*${y1}+2*y(x)=x`],
    [`(1+x^2)*${y2}+x*${y1}-y(x)=0`],
    [`x*(1-x)*${y2}+(1-2*x)*${y1}+2*y(x)=0`],
    [`x*${y2}+(1-x)*${y1}+2*y(x)=0`],
    [`${y2}-2*x*${y1}+4*y(x)=0`, 'y(0)=1', "y'(0)=0"],
    [`${y2}-x*${y1}-y(x)=0`],
    [`${y2}-4*x*${y1}+(4*x^2-2)*y(x)=0`],
    // the normal form u''+I*u = 0 has constant coefficients or is Bessel's
    [`x*${y2}+2*${y1}+x*y(x)=0`],
    [`x*${y2}+2*${y1}+x*y(x)=1`],
    [`x^2*${y2}+x*${y1}+(x^2-1/4)*y(x)=0`],
    [`x^2*${y2}-2*x*${y1}+(x^2+2)*y(x)=x^3`],
    [`x^2*${y2}+2*x*${y1}+(x^2-2)*y(x)=0`],
    [`x^4*${y2}+y(x)=0`],
    [`x*${y2}-${y1}+4*x^3*y(x)=0`],
    [`x^2*${y2}+x*${y1}+(x^2-1)*y(x)=0`],
    [`x*${y2}+${y1}+x*y(x)=0`, 'y(1)=1', "y'(1)=0"],
    [`x^2*${y2}+x*${y1}+(a^2*x^2-1/9)*y(x)=0`],
    [`x^2*${y2}+x*${y1}-(x^2+1/9)*y(x)=0`],
    [`x*${y2}+y(x)=0`],
    [`${y2}=x*y(x)`],
    [`${y2}+b*x*y(x)=0`],
    [`${y1}=x^2+y(x)^2`],
    [`${y1}=x-y(x)^2`, 'y(1)=0'],
    [`x^2*${y2}+x*${y1}-(x^2+4)*y(x)=0`],
    [`x*${y2}+${y1}-x*y(x)=0`, 'y(1)=1', "y'(1)=0"],
    [`x*${y2}-y(x)=0`],
    // no solution yet
    [`${y2}+sin(x)*y(x)=0`],
    // Euler-Cauchy, without y, without x
    [`x^2*${y2}-2*y(x)=0`, 'y(1)=1', 'y(2)=4'],
    [`x^2*${y2}+x*${y1}+y(x)=0`],
    [`x^2*${y2}-3*x*${y1}+4*y(x)=0`],
    [`x^2*${y2}+x*${y1}-y(x)=x^2`],
    [`x^2*${y2}-2*y(x)=log(x)`],
    [`(x+1)^2*${y2}-3*(x+1)*${y1}+4*y(x)=0`, 'y(0)=1', "y'(0)=2"],
    [`x^3*${y3}+x*${y1}-y(x)=0`],
    [`x*${y2}+${y1}=0`],
    [`x*${y2}+${y1}=x`],
    [`${y2}=${y1}^2`],
    [`${y2}+${y1}^2=1`],
    [`(1+x^2)*${y2}+2*x*${y1}=0`],
    [`y(x)*${y2}=${y1}^2`],
    [`y(x)*${y2}=${y1}^2`, 'y(0)=1', "y'(0)=2"],
    [`${y2}=2*y(x)*${y1}`, 'y(0)=0', "y'(0)=1"],
    [`${y2}=2*y(x)^3`, 'y(0)=1', "y'(0)=1"],
    [`${y2}=2*y(x)^3`, 'y(0)=-1', "y'(0)=1"],
    [`${y2}=2*y(x)^3`, 'y(0)=b', "y'(0)=-b^2"],
    [`${y2}=6*y(x)^2`, 'y(0)=1', "y'(0)=2"],
    [`${y2}=exp(y(x))`, 'y(0)=0', "y'(0)=sqrt(2)"],
    [`${y2}+${y1}^2=1`, 'y(0)=0', "y'(0)=0"],
    // the constant of p from y'(x0), also where p has no general solution for it
    [`${y2}=exp(y(x))`, 'y(0)=0', "y'(0)=0"],
    [`${y2}=exp(y(x))`, 'y(0)=0', "y'(0)=1"],
    [`${y2}=exp(y(x))`, 'y(0)=0', "y'(0)=2"],
    [`${y2}+${y1}^2=1`, 'y(0)=1', "y'(0)=1"],
    [`${y2}+${y1}^2=1`, "y'(0)=1/2"],
    [`${y2}=-${y1}^3`, 'y(0)=1', "y'(0)=1"],
    [`${y2}=${y1}^3`, 'y(0)=1', "y'(0)=0"],
    [`${y2}=-1/y(x)^3`],
    [`${y2}=-1/y(x)^3`, 'y(0)=1', "y'(0)=0"],
    [`${y2}=-1/y(x)^3`, 'y(0)=-1', "y'(0)=2"],
    [`${y2}=1/y(x)^3`, 'y(0)=1', "y'(0)=0"],
    // 2-cosh(x) solves the squared equation only
    [`${y2}=sqrt(1+${y1}^2)`, 'y(0)=1', "y'(0)=0"],
  ].forEach(([equation, ...conds]) => checkEquation(equation, ...conds));

  checkRelation(
    '(x+y(x))/(x-y(x))',
    'x^2*exp(-2*arctan(y(x)/x))+exp(-2*arctan(y(x)/x))*y(x)^2 = C1'
  );
  checkRelation('(x+2*y(x))/(2*x+y(x))', '(y(x)-x)^3/(y(x)+x) = C1'); // Cardano took minutes
  checkRelation('(x+2*y(x)-3)/(2*x+y(x)-3)', '((-1+y(x))-(-1+x))^3/((-1+y(x))+(-1+x)) = C1');
  checkRelation('(x+2*y(x)-3)/(2*x+y(x)-3)', '((-1+y(x))-(-1+x))^3/((-1+y(x))+(-1+x)) = -1', 'y(2)=1');
  checkRelation(
    '(x+y(x)-3)/(x-y(x)-1)',
    '(-1+y(x))^2*exp(-2*arctan((-1+y(x))/(-2+x)))+(-2+x)^2*exp(-2*arctan((-1+y(x))/(-2+x))) = C1'
  );
  checkRelation('(2*x*y(x)^2+y(x))/(x-2*y(x))', '-2*log(y(x))-x^2-x/y(x) = C1');
  checkRelation('y(x)/(x+y(x)^3)', '1/2*y(x)^2-x/y(x) = C1');

  // steps, kinks and impulses, also before 0 where laplace does not look
  const step = (p: string) => `(1+sgn(${p}))/2`;
  (
    [
      [`${y1}+y(x)=${step('x-1')}`, [[1, 0]]],
      [`${y1}+y(x)=${step('x-1')}`, [[1, 0]], 'y(0)=0'],
      [`${y1}+y(x)=${step('x-1')}`, [[1, 0]], 'y(2)=1'],
      [`${y1}+y(x)=${step('x-1')}-${step('x-2')}`, [[1, 0], [2, 0]], 'y(0)=0'],
      [`${y1}+y(x)=abs(x-1)`, [[1, 0]], 'y(0)=0'],
      [`${y1}+2*y(x)=x*${step('x+1')}`, [[-1, 0]], 'y(-2)=3'],
      [`${y1}+a*y(x)=${step('b-x')}`, [[0.7, 0]], 'y(0)=0'],
      [`${y1}+y(x)=sin(x)*${step('x-1')}`, [[1, 0]], 'y(0)=0'],
      [`${y1}+x*y(x)=x*sgn(x-1)`, [[1, 0]], 'y(0)=0'],
      [`${y1}=y(x)*${step('x-1')}`, [[1, 0]], 'y(0)=1'],
      [`${y1}+y(x)=dirac(x-1)`, [[1, 1]], 'y(0)=0'],
      [`${y1}+y(x)=3*dirac(2*x+1)`, [[-0.5, 1.5]], 'y(0)=1'],
      [`${y2}+y(x)=${step('x-1')}`, [[1, 0]], 'y(0)=0', "y'(0)=0"],
      [`${y2}+y(x)=${step('x+1')}`, [[-1, 0]], 'y(-2)=0', "y'(-2)=0"],
      [`${y2}+y(x)=x*${step('x+1')}`, [[-1, 0]]],
      [`${y2}+y(x)=abs(x)`, [[0, 0]]],
      [`${y2}+y(x)=${step('x')}`, [[0, 0]], 'y(1)=0', "y'(1)=0"],
      [`${y2}+3*${y1}+2*y(x)=abs(x+1)-abs(x-1)`, [[-1, 0], [1, 0]], 'y(0)=1', "y'(0)=0"],
      [`${y2}+y(x)=dirac(x-1)+dirac(x+1)`, [[-1, 1], [1, 1]], 'y(0)=0', "y'(0)=0"],
      [`${y2}+2*${y1}+5*y(x)=2*dirac(x)`, [[0, 2]], 'y(1)=0'],
      [`${y2}=${step('x-1')}`, [[1, 0]], 'y(0)=0', "y'(0)=1"],
      [`${y2}+y(x)=sgn(x)*tan(x)`, [[0, 0]]],
      // floor(x/T) in the solution, before 0 as well
      [`${y2}+4*y(x)=abs(sin(x))`, [[-Math.PI, 0], [0, 0], [Math.PI, 0]], 'y(0)=0', "y'(0)=0"],
      [`${y2}+y(x)=abs(cos(x))`, [[-Math.PI / 2, 0], [Math.PI / 2, 0]], 'y(1)=0', "y'(1)=0"],
      [`${y2}+2*${y1}+5*y(x)=sgn(sin(x))`, [[0, 0], [Math.PI, 0]], 'y(1)=1', "y'(1)=0"],
      [`${y1}+y(x)=floor(x)`, [[-1, 0], [1, 0]], 'y(0)=0'],
      [`${y2}+y(x)=floor(x)`, [[-1, 0], [0, 0], [1, 0]], 'y(1/2)=0', "y'(1/2)=2"],
      [`${y2}+y(x)=x-floor(x)`, [[0, 0], [1, 0]]],
      [`${y1}+y(x)=x*abs(sin(x))`, [[0, 0], [Math.PI, 0]], 'y(0)=0'],
      [`${y1}+2*y(x)=max(sin(x),0)`, [[0, 0], [Math.PI, 0]], 'y(1)=0'],
      [`${y2}+${y1}=abs(sin(x))*exp(-x)`, [[0, 0], [Math.PI, 0]], 'y(1)=0', "y'(1)=0"],
      [`${y2}+y(x)=abs(sin(x))+abs(x+1)`, [[-1, 0], [0, 0]], 'y(0)=0', "y'(0)=0"],
      [`${y1}+y(x)=min(x,1)`, [[1, 0]], 'y(0)=0'],
      [`${y1}+y(x)=max(x+1,0)`, [[-1, 0]], 'y(0)=0'],
      [`${y2}+y(x)=max(1-x,0)`, [[1, 0]], 'y(0)=0', "y'(0)=0"],
      [`${y2}+y(x)=max(x+1,0)`, [[-1, 0]], 'y(0)=0', "y'(0)=0"],
      [`${y2}+y(x)=max(x,0)`, [[0, 0]]],
      [`${y2}+y(x)=max(1-abs(x),0)`, [[-1, 0], [0, 0], [1, 0]], 'y(0)=1', "y'(0)=0"],
      [`${y2}+3*${y1}+2*y(x)=max(x^2,1)`, [[-1, 0], [1, 0]], 'y(0)=0', "y'(0)=0"],
      [`${y2}+y(x)=abs(abs(x)-1)`, [[-1, 0], [0, 0], [1, 0]], 'y(0)=0', "y'(0)=0"],
      [`${y2}+y(x)=sgn(x^2-1)`, [[-1, 0], [1, 0]]],
      [`${y2}+y(x)=abs(x^2-1)`, [[-1, 0], [1, 0]], 'y(0)=0', "y'(0)=0"],
    ] as [string, [number, number][], ...string[]][]
  ).forEach(([equation, jumps, ...conds]) => checkJumps(equation, jumps, ...conds));

  const [dx, dy, dz] = ['d(x(t),t)', 'd(y(t),t)', 'd(z(t),t)'];
  checkSystem([`${dx}=y(t)`, `${dy}=-x(t)`], ['x', 'y']);
  checkSystem([`${dx}=y(t)`, `${dy}=-x(t)`], ['x', 'y'], 'x(0)=1', 'y(0)=0');
  checkSystem([`${dx}=x(t)+2*y(t)`, `${dy}=3*x(t)+2*y(t)`], ['x', 'y'], 'x(0)=2', 'y(0)=1/2');
  checkSystem([`${dx}=x(t)+y(t)`, `${dy}=y(t)`], ['x', 'y']);
  checkSystem([`${dx}=a*y(t)`, `${dy}=-a*x(t)`], ['x', 'y']);
  checkSystem([`${dx}=x(t)-y(t)+t`, `${dy}=x(t)+y(t)`], ['x', 'y'], 'x(0)=0', 'y(0)=1');
  checkSystem([`${dx}=-x(t)+sgn(t+1)`, `${dy}=x(t)-y(t)`], ['x', 'y'], 'x(-2)=0', 'y(-2)=1');
  checkSystem([`${dx}=y(t)+abs(t)`, `${dy}=-x(t)`], ['x', 'y']);
  checkSystem([`${dx}=y(t)+exp(t)`, `${dy}=x(t)`], ['x', 'y']);
  checkSystem([`${dx}=-x(t)`, `${dy}=x(t)-2*y(t)`, `${dz}=2*y(t)`], ['x', 'y', 'z']);
  checkSystem([`${dx}=y(t)+z(t)`, `${dy}=x(t)+z(t)`, `${dz}=x(t)+y(t)`], ['x', 'y', 'z'], 'x(0)=1', 'y(0)=0', 'z(0)=0');
});
