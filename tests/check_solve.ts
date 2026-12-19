import { run } from '../runtime/run';
import { compileJs, randomNumbers, setup_test, test } from '../test-harness';

// solve against the equation or inequality itself, evaluated as JavaScript
// (not by Algebrite) on a grid: every solution fulfils it and none is missing.

// the parameters, positive
const compile = (s: string) => {
  const f = compileJs(s, ['x', 'n', 'a', 'b', 'c']);
  return (x: number, n = 0) => f(x, n, 1.3, 0.7, 1.1);
};

function solve(args: string): string {
  ['a', 'b', 'c'].forEach((p) => run(`assume(${p},positive)`));
  return run(`solve(${args})`) as string;
}

// the points start at a value that no solution below has
const grid = (from: number, to: number, count: number) =>
  Array.from({ length: count }, (_, k) => from + 0.000123 + ((to - from) * k) / count);

// every real root with a change of sign between -range and range; with a
// period, solve gives the solutions of one period
function checkEquation(equation: string, range: number, period = 0) {
  test(equation, (t) => {
    const result = solve(`${equation},x`);
    t.is(false, /Stop|solve|nil/.test(result), result);
    const solutions = result
      .replace(/^\[|\]$/g, '')
      .split(/,(?![^(]*\))/)
      .filter((s) => !/(^|[^a-z])i([^a-z]|$)/.test(s))
      .map((s) => compile(s)(0));
    const [left, right] = equation.split('=').map(compile);
    const f = (x: number) => left(x) - right(x);
    solutions.forEach((x) => t.is(true, Math.abs(f(x)) < 1e-9, `${x} of ${result} is no solution`));
    const points = grid(-range, range, 20000);
    points.slice(1).forEach((x, k) => {
      if (f(points[k]) * f(x) < 0 && Math.abs(f(x)) < 1) {
        const found = solutions.some((s) => {
          const d = Math.abs(s - x);
          return Math.min(d, Math.abs(d - period)) < 3e-3;
        });
        t.is(true, found, `${x} is missing in ${result}`);
      }
    });
  });
}

// the solution, a condition on x, holds exactly where the question does
function checkCondition(args: string, question: string, range = 7) {
  test(args, (t) => {
    const result = solve(args);
    t.is(false, /Stop|solve|nil/.test(result), result);
    const [expected, actual] = [question, result].map((s) => compile(s.replace(/([^<>=])=(?!=)/g, '$1==')));
    const family = /,n$/.test(args) ? Array.from({ length: 41 }, (_, k) => k - 20) : [0];
    grid(-range, range, 3000).forEach((x) => {
      const holds = family.some((n) => !!actual(x, n));
      t.is(!!expected(x), holds, `at x = ${x}: ${result}`);
    });
  });
}

// floor, ceiling, round and mod beside x: every jump is a multiple of 1/4, and
// between two of them the left side is a polynomial of degree 2 at most
function randomSteps(): string {
  const g = () => pick(['x', 'x+1/2', '2*x', 'x/2', '-x', '2*x-1', 'x/2+1']);
  const step = () =>
    pick([
      () => `floor(${g()})`,
      () => `floor(${g()})`,
      () => `ceiling(${g()})`,
      () => `round(${g()})`,
      () => `mod(${g()},${pick(['2', '3', '3/2'])})`,
      () => `mod(${g()},${pick(['1', '2', '5/2'])})`,
      () => `abs(mod(${g()},2)-1)`,
    ])();
  const c = () => pick(['', '', '2*', '-', '1/2*', '-3*']);
  return pick([
    () => `${c()}${step()}`,
    () => `x+(${c()}${step()})`,
    () => `x+(${c()}${step()})`,
    () => `2*x-${step()}`,
    () => `x^2+(${c()}${step()})`,
    () => `x*${step()}`,
    () => `${c()}${step()}+(${c()}${step()})`,
    () => `${c()}${step()}+(${c()}${step()})`,
    () => `x/2+${step()}-(${c()}${step()})`,
  ])();
}

const UNSOLVED_STEPS = /cannot solve the|infinitely many/;
let unsolvedSteps = 0;

function checkRandomSteps(left: string, op: string, right: string) {
  const question = `${left}${op}${right}`;
  test(question, (t) => {
    const result = solve(`${question},x,n`);
    if (UNSOLVED_STEPS.test(result) || /does not contain the variable/.test(result)) {
      unsolvedSteps++;
      return;
    }
    t.is(false, /Stop(?!: solve: no solution)/.test(result), result);
    const f = compile(`${left}-(${right})`);
    const family = /(^|[^a-z])n([^a-z]|$)/.test(result) ? Array.from({ length: 161 }, (_, k) => k - 80) : [0];
    const near = (x: number) => Math.abs(x) < 1e-9;
    const sign: { [op: string]: (v: number) => boolean } = {
      '=': near,
      '<': (v) => v < 0 && !near(v),
      '<=': (v) => v < 0 || near(v),
      '>': (v) => v > 0 && !near(v),
      '>=': (v) => v > 0 || near(v)
    };
    if (/[<>]|==|^[01]$/.test(result) && (op !== '=' || /[<>]/.test(result))) {
      const holds = compile(result);
      for (let k = -160; k <= 160; k++) {
        t.is(sign[op](f(k / 16)), family.some((n) => !!holds(k / 16, n)), `at x = ${k / 16}: ${result}`);
      }
      return;
    }
    if (op !== '=') {
      return t.is('a condition', result);
    }
    const solutions = /no solution/.test(result)
      ? []
      : result.replace(/^\[|\]$/g, '').split(/,(?![^(]*\))/).map(compile);
    const all = ([] as number[]).concat(...solutions.map((s) => family.map((n) => s(0, n))));
    all.forEach((x) => t.is(true, near(f(x)) || near(f(x + 1e-10)) || near(f(x - 1e-10)), `${x} of ${result} is no solution`));
    const isFound = (x: number) => all.some((s) => Math.abs(s - x) < 1e-7);
    for (let k = -80; k < 80; k++) {
      // the parabola through three points of the piece, and the jump itself
      const [u, v, w] = [1, 2, 3].map((i) => f((k + i / 4) / 4));
      const [p, q] = [(u - 2 * v + w) / 2, (w - u) / 2];
      const roots = near(p) ? [-v / q] : [1, -1].map((s) => (-q + s * Math.sqrt(q * q - 4 * p * v)) / (2 * p));
      const inside = roots.filter((r) => Math.abs(r) < 2 - 1e-9).map((r) => (k + (2 + r) / 4) / 4);
      [...inside, ...(near(f(k / 4)) ? [k / 4] : [])].forEach((x) => t.is(true, isFound(x), `${x} is missing in ${result}`));
    }
  });
}

// abs, max and piecewise of linear and quadratic terms in one another; the
// same in every run
const random = randomNumbers(20261219);
const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];

function randomCases(depth: number): string {
  const c = () => pick([-3, -2, -1, 0, 1, 2, 3]);
  const a = () => randomCases(depth - 1);
  if (depth === 0) {
    return pick([`(x+(${c()}))`, `(${c()}-x)`, `(2*x+(${c()}))`, `(x^2+(${c()}))`]);
  }
  return pick([
    () => `abs(${a()}+(${c()}))`,
    () => `abs(${a()}+(${c()}))`,
    () => `(${a()}${pick(['+', '-'])}${a()})`,
    () => `max(${a()},${a()})`,
    () => `piecewise(${a()},x<${c()},${a()})`,
    () => `piecewise(${a()},abs(x)<=${pick([1, 2, 3])},${a()},x>${c()},${a()})`,
  ])();
}

function checkRandomEquation(left: string, right: string) {
  const equation = `${left}=${right}`;
  test(equation, (t) => {
    const result = solve(`${equation},x`);
    if (/does not contain the variable/.test(result)) {
      return; // x cancels
    }
    const f = compile(`${left}-(${right})`);
    const points = grid(-20, 20, 16000);
    const isZero = (x: number) => Math.abs(f(x)) < 1e-11;
    const flat = points.filter(isZero).length;
    if (flat > 3) {
      // whole intervals, as a condition; a message when it is the whole line
      t.is(flat === points.length, /infinitely many/.test(result), result);
      if (flat < points.length) {
        const condition = compile(result);
        [...points, -3, -2, -1, 0, 1, 2, 3].forEach((x) =>
          t.is(isZero(x), !!condition(x), `at x = ${x}: ${result}`)
        );
      }
      return;
    }
    t.is(false, /Stop(?!: solve: no solution)/.test(result), result);
    const solutions = /no solution/.test(result)
      ? []
      : result
          .replace(/^\[|\]$/g, '')
          .split(/,(?![^(]*\))/)
          .filter((s) => !/(^|[^a-z])i([^a-z]|$)/.test(s))
          .map((s) => compile(s)(0));
    solutions.forEach((x) => t.is(true, Math.abs(f(x)) < 1e-8, `${x} of ${result} is no solution`));
    const isFound = (x: number) => solutions.some((s) => Math.abs(s - x) < 1e-6);
    [-3, -2, -1, 0, 1, 2, 3].forEach((x) => t.is(true, f(x) !== 0 || isFound(x), `${x} is missing in ${result}`));
    points.slice(1).forEach((hi, k) => {
      let lo = points[k];
      if (f(lo) * f(hi) < 0) {
        for (let i = 0; i < 40; i++) {
          const mid = (lo + hi) / 2;
          [lo, hi] = f(lo) * f(mid) <= 0 ? [lo, mid] : [mid, hi];
        }
        // a jump keeps its height
        t.is(true, Math.abs(f(hi) - f(lo)) > 1e-6 || isFound(lo), `${lo} is missing in ${result}`);
      }
    });
  });
}

setup_test(() => {
  for (let i = 0; i < 150; i++) {
    checkRandomEquation(randomCases(1 + (i % 3)), String(pick([0, 1, 2, 3, 'x', '2-x'])));
    const q = `${randomCases(1 + (i % 3))}${pick(['<', '<=', '>', '>='])}${pick(['1', '2', 'x+1'])}`;
    checkCondition(`${q},x`, q);
  }

  ['piecewise(sin(x),x<0,x)>1/2', 'abs(x-2)*sin(x)<0', 'piecewise(cos(x),abs(x)<3,x/4)>=0'].forEach((q) =>
    checkCondition(`[${q},x>-6,x<6],x`, `and(${q},x>-6,x<6)`)
  );

  [
    'sinh(x)=2',
    'cosh(x)=2',
    'tanh(x)=1/2',
    'sinh(x)=a',
    'cosh(x)=a',
    'sinh(2*x+1)=3',
    'sinh(x)+cosh(x)=3',
    'cosh(x)^2-3*cosh(x)+2=0',
    'sinh(2*x)=sinh(x)',
    'arcsinh(x)=2',
    'arccosh(x)=2',
    'arctanh(x)=1/2',
    '3*sinh(x)+2*cosh(x)=4',
    'sinh(x)+exp(x)=2',
    'cosh(2*x)=3*cosh(x)',
    'sinh(x)*cosh(x)=1',
    'sinh(x)/cosh(x)=1/3',
    '(x-1)*exp(x)=0',
    'x*exp(x)-exp(x)=0',
    'x*log(x)=x',
    'x^3*exp(x)-4*x*exp(x)=0',
    '(x^2-1)*log(x+1)=0',
    'exp(1-x)+exp(x)=4',
    '2^(3-x)-2^x=2',
    '2^x=5*3^x',
    '3^(x+1)=5*2^x',
    '2^x*3^(x+1)=18',
    'x*sinh(x)-2*x=0',
    'sinh(x)*(x-3)=x-3',
    'tanh(x)^2=1/4',
    '5*sinh(x)=3*cosh(x)',
    'x^3-3*x+1=0',
    'x^4-5*x^2+4=0',
    'sqrt(x+1)=x-1',
    'abs(x-1)=2',
    // through lambertw, with two, one or no real branch
    '(1+x)*exp(-x)=1/3',
    '(2*x-3)*2^(1-x)=-5',
    '2^x=x+3',
    'x+exp(x)=a',
    '3*exp(2*x+1)=1-2*x',
    '2*x+3*log(x)=5',
    'log(2*x+1)=x/2',
    'max(x,1)=2',
    'max(x,x^2)=4',
    'min(x,x^2)=1/4',
    'max(2*x,x+1)=5',
    'min(x,4,8-x)=3',
    'max(x,2*x,3)=x+5',
    'max(x,-x)=3-x/2',
    'abs(max(x,1)-3)=1',
    'x*max(x,1)=4',
    'min(x,1/x)=1/2',
    'max(exp(x),2)=3',
    'max(x,a)=2*b+c',
    'max(x^2,2)+min(x,0)=3',
    'max(x,min(x^2,3))=2',
  ].forEach((equation) => checkEquation(equation, 9.01));

  [
    'sin(x)+cos(x)=c',
    '3*sin(x)+4*cos(x)=c',
    'a*sin(x)+b*cos(x)=c',
    'sin(x)-cos(x)=b',
    'a*sin(x)-2*cos(x)=c',
    'exp(x)*sin(x)=sin(x)',
    'sin(2*x)=sin(x)',
    'cos(3*x)=cos(x)',
    '2*cos(x)^2+sin(x)=1',
    '4*sin(x)^3-3*sin(x)=0',
    'max(sin(x),1/2)=3/4',
    'min(sin(x),cos(x))=1/3',
  ].forEach((equation) => checkEquation(equation, Math.PI, 2 * Math.PI));

  [
    'sinh(x)>2',
    'cosh(x)>2',
    'cosh(x)<=2',
    'tanh(x)<1/2',
    '(x-1)*exp(x)>0',
    'x*exp(x)-x>0',
    'arcsin(x)>0',
    'arccosh(x)<1',
    'arctanh(x)>1/2',
    'arccos(x)<1',
    'arcsin(x)<=1/2',
    'arcsin(2*x)>0',
    'arcsin(x)<2',
    'sinh(x)*(x-1)>=0',
    'x^2*exp(x)<exp(x)',
    'x^2>a',
    'x^2<=a',
    'x^2-b*x>0',
    'a*x^2+b*x<c',
    'c-a*x^2>0',
    'x^3-x>0',
    'max(x,1)>2',
    'max(x,1)>=1',
    'min(x,4,8-x)>3',
    'max(x,x^2)<x+2',
    'max(x,1/x)<2',
    'max(x,1/(x-1))>2',
    'min(x^2,3)>=x',
    'max(x,0)*(x-2)<=0',
    'abs(min(x,1))<2',
    '(x-1)/(x+2)>=0',
    'abs(x-1)<2',
    'floor(x)=2',
    'ceiling(x)=2',
    'round(x)=-2',
    'floor(2*x+1)=5',
    'floor(x)^2=4',
    'floor(x^2)=3',
    'ceiling(x/2)=-1',
    'sgn(x-1)=-1',
    'floor(sinh(x))=1',
  ].forEach((q) => checkCondition(`${q},x`, q));

  ['x*sin(x)>0', '(x-1)*cos(x)>0', 'exp(x)*sin(x)<0', 'x*tan(x)>0'].forEach((q) =>
    checkCondition(`[${q},x>-5,x<6],x`, `and(${q},x>-5,x<6)`)
  );

  [
    'sin(x)>1/2',
    'sin(x)>=1/2',
    'sin(x)<1/2',
    'cos(x)<0',
    'cos(x)>=0',
    'tan(x)>1',
    'tan(x)<=0',
    'sin(x)<1',
    'sin(x)<2',
    'sin(2*x)>1/2',
    'cos(x/2)<=1/2',
    'sin(2*x+1)>1/2',
    'sin(pi*x)>0',
    'cos(3*x)<sqrt(2)/2',
    'sin(x)>cos(x)',
    'sin(x)^2<1/4',
    'tan(x)^2<3',
    '2*sin(x)^2+cos(x)-1>0',
    'sin(x)*cos(x)>0',
    'sin(x)+sin(3*x)>0',
    'cos(2*x)+sin(x)>0',
    '1/sin(x)>2',
    'tan(x)>sin(x)',
    'abs(sin(x))>1/2',
    'sin(x)>1/3',
    'sin(x)+cos(x)>1',
    'sqrt(sin(x))>1/2',
    '-sin(x)>1/2',
    'sin(x)>sin(2*x)',
    'tan(2*x)>1',
    'cos(x)^3<cos(x)',
    'sin(x/3)>cos(x/2)',
    'max(sin(x),0)>1/2',
    'max(sin(x),cos(x))<1/2',
    '1/2<sin(x)',
  ].forEach((q) => checkCondition(`${q},x,n`, q, 20));

  const steps = Number(process.env.STEPS || 150);
  for (let k = 0; k < steps; k++) {
    const left = randomSteps();
    // mod alone with integers is solved for integers only
    const onlyMod = !/x/.test(left.replace(/mod\([^)]*\)/g, ''));
    const right = pick(onlyMod ? ['1/2', '3/2', '5/2'] : ['0', '1/2', '1', '3/2', '2', '5/2', '-1', '4']);
    checkRandomSteps(left, pick(['=', '=', '=', '<', '<=', '>', '>=']), right);
  }
  test('solved steps', (t) => t.is(true, unsolvedSteps < 0.15 * steps, `${unsolvedSteps} of ${steps}`));
});
