import { run } from '../runtime/run';
import { compileJs, randomNumbers, setup_test, test } from '../test-harness';

// taylor against its function: with the right coefficients up to x^n the
// difference at a+h is about c*h^(n+1), a wrong one leaves a lower power of h.
// Both sides are computed outside of Algebrite.

// the calls without a result; a line fails as soon as there is one
const UNSOLVED: string[] = [];

function checkTaylor(f: string, n: number, a = '0') {
  const call = `taylor(${f},x,${n},${a})`;
  test(call, (t) => {
    run('e=exp(1)');
    const T = run(call) as string;
    const open = /Stop|nil|taylor|dirac|d\(|'/.test(T);
    if (UNSOLVED.includes(call)) {
      t.is(true, open, `solved now, take it out of UNSOLVED: ${T}`);
      return;
    }
    t.is(false, open, T);
    t.is(false, /[a-z]\([^()]*x/.test(T), `${T} is no polynomial`);
    const [F, P, A] = [compileJs(f, ['x']), compileJs(T, ['x']), compileJs(a, [])()];
    // the part that does not grow like x^n: 0 for a degree up to n
    const [far, farther] = [1e5, 1e6].map((x) => Math.abs(P(x)));
    t.is(true, farther <= 20 * 10 ** n * Math.max(far, 1), `${T} has a degree above ${n}`);
    const shrinks = (h: number) => {
      const near = A + h / 2;
      const [r1, r2] = [A + h, near].map((x) => F(x) - P(x));
      // what rounding errors make of F, also where terms cancel: x - sin(x)
      const slope = (k: number) => F(near + k * 1e-9) - F(near - k * 1e-9);
      const jitter = [2, 3, 4, 5].map((k) => Math.abs(slope(k) - k * slope(1)));
      const noise = 10 * Math.max(...jitter) + 1e-12 * Math.max(1, Math.abs(F(near)), Math.abs(P(near)));
      return Math.abs(r2) <= noise || Math.abs(r2) < 0.7 * 2 ** -n * Math.abs(r1);
    };
    // the second step size: the difference may happen to vanish near the first
    for (const h of [0.04, -0.04]) {
      t.is(true, shrinks(h) || shrinks(h / 3), `the difference shrinks too slowly beside ${a}: ${T}`);
    }
  });
}

// f has no n-th derivative at a and no pole there either
function checkNoSeries(f: string, n: number, a = '0') {
  test(`no taylor(${f},x,${n},${a})`, (t) => {
    const T = run(`taylor(${f},x,${n},${a})`) as string;
    t.is(true, /Stop/.test(T), T);
  });
}

const random = randomNumbers(20261219);
const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
const int = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));

// u is 0 at x = 0, so that every function below is analytic there
function zeroAt0(depth: number): string {
  const u = () => (depth ? zeroAt0(depth - 1) : pick(['x', '-x', '2*x', 'x^2', 'x/2', 'x+x^2', 'x-x^3']));
  return pick([
    () => `(${u()})*(${int(1, 3)}+x)`,
    () => `(${u()})+(${u()})`,
    () => `(exp(${u()})-1)`,
    () => `${pick(['sin', 'tan', 'sinh', 'tanh', 'arctan', 'arcsin', 'arcsinh', 'arctanh'])}(${u()})`,
    () => `log(1+(${u()}))`,
    () => `(${u()})/(1+(${u()}))`,
    () => `(sqrt(1+(${u()}))-1)`,
    () => `(1-cos(${u()}))`,
  ])();
}

const regular = (depth: number) => {
  const u = () => zeroAt0(depth);
  return pick([
    () => `cos(${u()})`,
    () => `exp(${u()})*cosh(${u()})`,
    () => `1/(${int(1, 3)}+(${u()}))`,
    () => `(1+(${u()}))^(${pick(['1/3', '-1/2', '3/2', '-2'])})`,
    () => `log(2+(${u()}))`,
    () => `(1+x^2)^(${u()})`,
    u,
  ])();
};

setup_test(() => {
  const list: [string, number, string?][] = [
    ['exp(x)', 6], ['sin(x)', 5], ['sin(x)', 0], ['cos(x)', 1], ['x^3-2*x+1', 2], ['x^3-2*x+1', 5], ['7', 3],
    ['exp(x)', 3, '1'], ['log(x)', 5, '1'], ['log(x)', 4, '2'], ['sqrt(x)', 4, '4'], ['1/x', 4, '-2'], ['sin(x)', 4, 'pi/4'],
    ['cos(x)', 3, 'pi/2'], ['tan(x)', 3, 'pi/4'], ['x^x', 3, '1'], ['x^x', 3, '2'], ['2^x', 4], ['2^x', 2, '-1'], ['x^(1/3)', 3, '8'],
    ['arctan(x)', 5, '1'], ['arccos(x)', 3, '1/2'], ['arccosh(x)', 3, '2'], ['abs(x)', 3, '-1'], ['abs(x-2)*x', 3], ['sgn(x)*exp(x)', 3, '2'], ['x^2*(1+sgn(x))', 2, '-1/2'],
    ['exp(sin(x))', 5], ['exp(-x^2)', 6], ['1/cosh(x)', 4], ['log(cos(x))', 6], ['log(x+sqrt(1+x^2))', 5], ['sin(x)^3', 5], ['1/(1-x-x^2)', 6],
    // a hole at the point
    ['sin(x)/x', 4], ['(1-cos(x))/x^2', 4], ['x/(exp(x)-1)', 4], ['log(1+x)/x', 3], ['x/sin(x)', 4], ['(exp(x)-1-x)/x^2', 3], ['arctan(x)/x', 4],
    ['(x^2-1)/(x-1)', 2, '1'], ['sin(x)/(x-pi)', 3, 'pi'], ['log(x)/(x-1)', 3, '1'], ['(sqrt(x)-2)/(x-4)', 2, '4'], ['tan(x)/x', 4], ['1/x-1/sin(x)', 3], ['1/(exp(x)-1)-1/x', 2], ['(x-sin(x))/x^3', 2], ['x^2/(1-cos(x))', 4],
    // a pole
    ['1/sin(x)', 3], ['1/sin(x)^2', 2], ['cos(x)/sin(x)', 3], ['1/(exp(x)-1)', 3], ['1/(x^2*(1-x))', 2], ['exp(x)/x^3', 2], ['1/(x-1)', 2, '1'], ['1/log(1+x)', 2], ['1/(1-cos(x))', 2], ['x/(x-2)^2', 2, '2'],
    ['tan(x)', 2, 'pi/2'], ['1/sin(x)', 2, 'pi'], ['1/cos(x)', 2, 'pi/2'], ['1/tan(x)', 3], ['1/tanh(x)', 3], ['sin(x)/x^4', 1], ['1/arctan(x)', 2], ['1/(x*sin(x))', 2],
    // derivatives that are 0/0 at the point
    ['cos(sqrt(abs(x)))', 0], ['x*abs(x)', 1], ['abs(x)^3', 2], ['log(x)*(x-1)/(x-1)', 2, '1'], ['sqrt((1-cos(x))/x^2)', 2], ['exp(-1/x^2)', 3], ['piecewise(x^3,x<0,x^4)', 2], ['piecewise(sin(x),x<1,x)', 3, '1/2'],
    ['lambertw(x)', 3], ['lambertw(x)', 6], ['lambertw(sin(x))', 3], ['lambertw(x)', 2, '1'], ['x/lambertw(x)', 3], ['(lambertw(x)-x)/x^2', 2], ['1/lambertw(x)', 2],
    ['besselj(0,x)', 5], ['besselj(1,x)', 5], ['besselj(3,2*x)', 5], ['besselj(0,sqrt(abs(x)))', 0], ['besselj(1,x)/x', 4], ['1/besselj(1,x)', 3], ['(1-besselj(0,x))/x^2', 3], ['besselj(0,x-1)', 3, '1'], ['besselj(1,x)', 3, '2'], ['besseli(0,x)', 5], ['besseli(3,2*x)', 5], ['x/besseli(1,x)', 3], ['besseli(0,x-1)', 3, '1'], ['besseli(1,x)', 3, '2'],
    ['max(x,x^2)', 3, '2'], ['max(x,x^2)', 3, '1/2'], ['exp(max(x,-1))*x', 3], ['min(x^3,x^4)', 2], ['x!', 1], ['x!', 1, '2'],
    ['sqrt(1-cos(x^2))', 2], ['sqrt(1-cos(x^2))', 6], ['sqrt(x^4+x^6)', 6], ['(x^6+x^7)^(1/3)', 4], ['x/sqrt(1-cos(x^2))', 3], ['exp(sqrt(x^4+x^5))', 4], ['sqrt((1-sin(x))^2+(x-pi/2)^4)', 4, 'pi/2'], ['cos(sqrt(abs(x^2+x^3)))', 3], ['cosh(sqrt(1-cos(x)))', 4], ['cos(abs(x)*(1+x))', 3], ['sin(abs(x))/abs(x)', 4], ['x*sin(sqrt(x^2+x^3))*sqrt(1-cos(x))', 4], ['floor(x)', 2, '1/2'], ['x^2*round(x)*exp(x)', 3, '2/3'],
  ];
  list.forEach(([f, n, a]) => checkTaylor(f, n, a));
  const none: [string, number, string?][] = [
    ['abs(x)', 1], ['abs(x)', 3], ['x*abs(x)', 2], ['abs(x)^3', 3], ['sqrt(x^2)', 2], ['sgn(x-1)', 1, '1'], ['abs(sin(x))', 1, 'pi'], ['sqrt(x)', 3], ['x^(3/2)', 2], ['log(x)', 3], ['x*log(x)', 1], ['exp(1/x)', 3], ['sin(1/x)', 1], ['x^2*sin(1/x)', 2], ['arcsin(x)', 1, '1'],
    ['max(x,x^2)', 1], ['max(x,x^2)', 2, '1'], ['min(x,1)^2', 1, '1'], ['min(x^3,x^4)', 3],
    ['piecewise(x^2,x<0,x^3)', 2], ['piecewise(0,x<1,1)', 1, '1'], ['abs(x)/x', 1], ['(1+abs(x)^3)/x', 2], ['log(x)/x', 1], ['log(x)', 0], ['sqrt(1-cos(x))', 1], ['exp(sqrt(x^2+x^3))', 1], ['abs(x)*sin(x)', 2], ['sqrt(x^2+x^3)/x', 1],
  ];
  none.forEach(([f, n, a]) => checkNoSeries(f, n, a));
  [0, 1].forEach((depth) => {
    for (let k = 0; k < 40; k++) {
      checkTaylor(regular(depth), int(1, depth ? 3 : 5));
    }
    // roots of something that starts with x^4
    for (let k = 0; k < 15; k++) {
      const u = pick(['x', '2*x', 'x+x^2', 'sin(x)', 'exp(x)-1', 'log(1+x)']);
      const g = pick([`1-cos((${u})^2)`, `(${u})^2*(1-cos(x))`, `exp((${u})^4)-1`, `(${u})^4+x^5`, `x^2-sin(x)^2`]);
      checkTaylor(`(${regular(0)})*(${g})^(${pick(['1/2', '1/2', '3/2', '-1/2'])})`, int(1, 4));
    }
    for (let k = 0; k < 15; k++) {
      checkTaylor(`(${regular(0)})/(${zeroAt0(0)})`, int(1, 2));
    }
  });
});
