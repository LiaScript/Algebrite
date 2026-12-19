import { run } from '../runtime/run';
import { add, compile, Complex, inverse, mul, scale, size } from '../test-complex';
import { compileJs, randomNumbers, setup_test, test } from '../test-harness';

// roots and nroots against the zeros of the polynomial computed outside of
// Algebrite (Durand-Kerner), groebner against a Buchberger algorithm of its
// own modulo a prime, resultant against the determinant of the Sylvester
// matrix at whole numbers, in big integers. The random polynomials are the same in every run.

// ---------------------------------------------------------------- roots

// the zeros of c[0]+c[1]*x+...; they are simple here
function zeros(c: number[]): Complex[] {
  const n = c.length - 1;
  const radius = 1 + Math.max(...c.slice(0, n).map((k) => Math.abs(k / c[n])));
  let z = Array.from({ length: n }, (_, k): Complex => {
    const angle = (2 * Math.PI * k) / n + 0.4;
    return [radius * Math.cos(angle) * 0.7, radius * Math.sin(angle) * 0.7];
  });
  const value = (x: Complex) => c.reduceRight<Complex>((acc, k) => add(mul(acc, x), [k / c[n], 0]), [0, 0]);
  for (let step = 0; step < 500; step++) {
    z = z.map((x, j) => {
      const others = z.reduce<Complex>((acc, y, k) => (k === j ? acc : mul(acc, add(x, scale(-1, y)))), [1, 0]);
      return add(x, scale(-1, mul(value(x), inverse(others))));
    });
  }
  return z;
}

const distance = (a: Complex, b: Complex) => size(add(a, scale(-1, b)));

// the entries of a printed list, or the single value
function entries(s: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const c of s.startsWith('[') ? s.slice(1, -1) : s) {
    depth += c === '(' ? 1 : c === ')' ? -1 : 0;
    if (c === ',' && depth === 0) {
      parts.push('');
    } else {
      parts[parts.length - 1] += c;
    }
  }
  return parts;
}

const text = (c: number[]) => c.map((k, j) => `(${k})*x^${j}`).join('+');

// every zero once and nothing else
function checkZeros(t: any, output: string, expected: Complex[], env = {}) {
  t.is(false, /Stop|nil|roots/.test(output), output);
  const found = entries(output).map((r) => compile(r)(env));
  const close = (a: Complex, b: Complex) => distance(a, b) < 1e-6 * Math.max(1, size(b));
  const distinct = expected.filter((z, k) => !expected.slice(0, k).some((w) => close(z, w)));
  distinct.forEach((z) => t.is(1, found.filter((r) => close(r, z)).length, `zero ${z} in ${output}`));
  t.is(distinct.length, found.length, `${found.length} entries: ${output}`);
}

// the product of the factors, each a list of coefficients with a multiplicity
function checkRoots(factors: [number[], number][]) {
  const P = factors.map(([c, m]) => `(${text(c)})^${m}`).join('*');
  const expected = factors.reduce((acc: Complex[], [c]) => [...acc, ...zeros(c)], []);
  test(`roots(${P})`, (t) => checkZeros(t, run(`roots(${P},x)`) as string, expected));
  if (factors.every(([, m]) => m === 1)) {
    test(`nroots(${P})`, (t) => {
      run('maxFixedPrintoutDigits=15');
      const output = (run(`nroots(expand(${P}),x)`) as string).replace(/\.\.\./g, '');
      checkZeros(t, output, expected);
    });
  }
}

function checkParameters(c: string[], a: number, b: number) {
  const P = c.map((k, j) => `(${k})*x^${j}`).join('+');
  test(`roots(${P}) at a=${a}, b=${b}`, (t) => {
    const expected = zeros(c.map((k) => compile(k)({ a, b })[0]));
    checkZeros(t, run(`roots(${P},x)`) as string, expected, { a, b });
  });
}

const random = randomNumbers(20261220);
const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
const int = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
const repeat = <T>(n: number, f: () => T): T[] => Array.from({ length: n }, f);

const hasDistinctZeros = (cs: number[][]) => {
  const z = cs.reduce((acc: Complex[], c) => [...acc, ...zeros(c)], []);
  return z.every((x, k) => z.slice(0, k).every((y) => distance(x, y) > 0.01));
};

function randomPolynomial(degree: number): number[] {
  const c = [...repeat(degree, () => int(-5, 5)), int(1, 3)];
  return hasDistinctZeros([c]) ? c : randomPolynomial(degree);
}

setup_test(() => {
  // coefficients from the lowest
  [
    [-2, 0, 1], [1, 0, 1], [1, 1, 1], [0, -3, 1], [1, -3, 0, 1], [1, 1, 0, 1], [-2, 0, 0, 1], [5, 0, 0, 2], [-1, -1, 0, 1], [1, 0, 0, 0, 1], [4, 0, 0, 0, 1], [-2, 0, 0, 0, 1],
    [1, 0, 3, 0, 1], [1, 0, -4, 0, 1], [1, 1, 0, 0, 1], [1, 1, 1, 1, 1], [3, -1, 2, -5, 1], [1, 1, 0, 0, 0, 1], [3, 2, 0, 0, 0, 1], [1, 0, 0, 1, 0, 0, 1], [2, 0, -3, 0, 5, 0, 1], [-1, 0, 0, 0, 0, 0, 1], [-3, 0, 0, 0, 0, 0, 0, 1], [1, 0, 0, 0, 1, 0, 0, 0, 1],
  ].forEach((c) => checkRoots([[c, 1]]));
  [2, 3, 4].forEach((degree) => repeat(15, () => checkRoots([[randomPolynomial(degree), 1]])));
  repeat(25, () => {
    const factors = repeat(int(2, 3), (): [number[], number] => [randomPolynomial(int(1, 3)), pick([1, 1, 2])]);
    if (hasDistinctZeros(factors.map(([c]) => c))) {
      checkRoots(factors);
    }
  });
  [
    ['b', 'a', '1'], ['1', 'a', 'b'], ['-a^2', '0', '1'], ['a*b', '-a-b', '1'], ['b', 'a', '0', '1'], ['a', '0', '0', '1'], ['-a^3', '0', '0', 'b'], ['1', 'a', 'b', '1'],
    ['a', '0', '0', '0', '1'], ['b^2', '0', 'a', '0', '1'], ['1', 'a', '0', '0', '1'], ['a', 'b', '0', '1', '2'],
  ].forEach((c) =>
    [[1.5, 0.6], [-1.5, 0.6], [1.5, -0.6], [-0.7, -2.3]].forEach(([a, b]) => checkParameters(c, a, b))
  );
});

// ------------------------------------------------------------- groebner

type Term = { e: number[]; c: bigint };
type Poly = Term[]; // leading term first
type Order = (a: number[], b: number[]) => number;
const PRIME = (BigInt(1) << BigInt(61)) - BigInt(1);
const mod = (a: bigint) => ((a % PRIME) + PRIME) % PRIME;
const total = (e: number[]) => e.reduce((a, b) => a + b, 0);
const lex: Order = (a, b) => {
  const k = a.findIndex((x, i) => x !== b[i]);
  return k < 0 ? 0 : b[k] - a[k];
};
const ORDERS: { [name: string]: Order } = {
  lex,
  grlex: (a, b) => total(b) - total(a) || lex(a, b),
  // the smaller exponent in the last variable that differs wins
  grevlex: (a, b) => total(b) - total(a) || -lex([...a].reverse(), [...b].reverse()),
};

function inverseMod(a: bigint): bigint {
  let [r0, r1, s0, s1] = [PRIME, mod(a), BigInt(0), BigInt(1)];
  while (r1 > BigInt(0)) {
    const q = r0 / r1;
    [r0, r1, s0, s1] = [r1, r0 - q * r1, s1, s0 - q * s1];
  }
  return mod(s0);
}

// p + c*x^e*q
function addMultiple(p: Poly, c: bigint, e: number[], q: Poly, order: Order): Poly {
  const sum = new Map<string, Term>();
  [...p, ...q.map((t) => ({ e: t.e.map((x, i) => x + e[i]), c: mod(c * t.c) }))].forEach((t) => {
    const key = t.e.join();
    sum.set(key, { e: t.e, c: mod(t.c + (sum.has(key) ? sum.get(key).c : BigInt(0))) });
  });
  return [...sum.values()].filter((t) => t.c !== BigInt(0)).sort((a, b) => order(a.e, b.e));
}

function monic(p: Poly): Poly {
  const c = inverseMod(p[0].c);
  return p.map((t) => ({ e: t.e, c: mod(c * t.c) }));
}

// the remainder of p after division by the monic polynomials G
function remainder(p: Poly, G: Poly[], order: Order): Poly {
  const rest: Poly = [];
  while (p.length) {
    const g = G.find((q) => q[0].e.every((x, i) => x <= p[0].e[i]));
    if (g) {
      p = addMultiple(p, -p[0].c, p[0].e.map((x, i) => x - g[0].e[i]), g, order);
    } else {
      rest.push(p[0]);
      p = p.slice(1);
    }
  }
  return rest;
}

// the reduced basis: there is only one for an ideal and an order
function buchberger(F: Poly[], order: Order): Poly[] {
  const G = F.filter((p) => p.length).map(monic);
  const pairs: [number, number][] = [];
  G.forEach((_, j) => G.slice(0, j).forEach((_, i) => pairs.push([i, j])));
  while (pairs.length) {
    const [i, j] = pairs.shift();
    const [a, b] = [G[i][0].e, G[j][0].e];
    const lcm = a.map((x, k) => Math.max(x, b[k]));
    const shift = (e: number[]) => lcm.map((x, k) => x - e[k]);
    const S = addMultiple(addMultiple([], BigInt(1), shift(a), G[i], order), BigInt(-1), shift(b), G[j], order);
    const r = remainder(S, G, order);
    if (r.length) {
      G.push(monic(r));
      G.slice(0, -1).forEach((_, k) => pairs.push([k, G.length - 1]));
    }
  }
  const divides = (p: Poly, q: Poly) => p[0].e.every((x, i) => x <= q[0].e[i]);
  const minimal = G.filter((p, k) => !G.some((q, l) => l !== k && divides(q, p) && (!divides(p, q) || l < k)));
  return minimal.map((p) => remainder(p, minimal.filter((q) => q !== p), order));
}

// a printed polynomial with integer coefficients
function parsePoly(s: string, variables: string[], order: Order): Poly {
  return addMultiple(
    [],
    BigInt(1),
    variables.map(() => 0),
    (s.match(/[+-]?[^+-]+/g) || []).map((term) => {
      const t = { e: variables.map(() => 0), c: BigInt(term.startsWith('-') ? -1 : 1) };
      term.replace(/^[+-]/, '').split('*').forEach((f) => {
        const [base, n] = f.split('^');
        if (variables.includes(base)) {
          t.e[variables.indexOf(base)] += Number(n || 1);
        } else {
          t.c *= BigInt(base);
        }
      });
      return { e: t.e, c: mod(t.c) };
    }),
    order
  );
}

function checkGroebner(F: string[], variables: string[], name: string) {
  const call = `groebner([${F}],[${variables}],${name})`;
  test(call, (t) => {
    const order = ORDERS[name];
    const output = run(call) as string;
    t.is(false, /Stop|nil|groebner/.test(output), output);
    const show = (G: Poly[]) =>
      G.map((p) => monic(p).map(({ e, c }) => `${c}x${e}`).join(' ')).sort().join('; ');
    const found = entries(output).map((p) => parsePoly(p, variables, order));
    const expected = buchberger(F.map((p) => parsePoly(p, variables, order)), order);
    t.is(show(expected), show(found.filter((p) => p.length)), output);
  });
}

function randomTerms(variables: string[], count: number, degree: number): string {
  const s = repeat(count, () => {
    const powers = variables.map(() => 0);
    repeat(int(0, degree), () => powers[int(0, variables.length - 1)]++);
    return [pick([1, 1, 2, 3, -1, -2, 5]), ...variables.map((v, k) => `${v}^${powers[k]}`)].join('*');
  }).join('+');
  return s.replace(/\+-/g, '-');
}

setup_test(() => {
  const list: [string[], string[]][] = [
    [['x^2+y^2-1', 'x-y'], ['x', 'y']],
    [['x^3-2*x*y', 'x^2*y-2*y^2+x'], ['x', 'y']],
    [['x*z-y^2', 'x^3-z^2'], ['x', 'y', 'z']],
    [['x+y+z', 'x*y+y*z+z*x', 'x*y*z-1'], ['x', 'y', 'z']],
    [['x^2+y+z-1', 'x+y^2+z-1', 'x+y+z^2-1'], ['x', 'y', 'z']],
    [['x', 'x-1'], ['x', 'y']],
    [['x^2-y', 'x^3-z'], ['z', 'y', 'x']],
    [['x*y-1', 'x*y-1'], ['x', 'y']],
    [['2*x+3*y-z', 'x-y+z-4', '3*x+2*y-4'], ['x', 'y', 'z']],
    [['x^4-1', 'x^6-1'], ['x']],
  ];
  Object.keys(ORDERS).forEach((name) => {
    list.forEach(([F, variables]) => checkGroebner(F, variables, name));
    repeat(12, () => checkGroebner(repeat(2, () => randomTerms(['x', 'y'], 3, 3)), ['x', 'y'], name));
    repeat(12, () =>
      checkGroebner(repeat(int(2, 3), () => randomTerms(['x', 'y', 'z'], int(2, 3), 2)), ['x', 'y', 'z'], name)
    );
  });
});

// ------------------------------------------------------------- resultant

// Bareiss: every division is exact
function determinant(M: bigint[][]): bigint {
  const zero = BigInt(0);
  let [sign, last] = [BigInt(1), BigInt(1)];
  for (let k = 0; k < M.length - 1; k++) {
    const i = M.findIndex((row, j) => j >= k && row[k] !== zero);
    if (i < 0) {
      return zero;
    }
    if (i > k) {
      [M[i], M[k]] = [M[k], M[i]];
      sign = -sign;
    }
    for (let r = k + 1; r < M.length; r++) {
      M[r] = M[r].map((x, j) => (x * M[k][k] - M[r][k] * M[k][j]) / last);
    }
    last = M[k][k];
  }
  return sign * (M.length ? M[M.length - 1][M.length - 1] : BigInt(1));
}

// rows with the coefficients from the highest, first those of f
function sylvester(f: number[], g: number[]): bigint[][] {
  const [m, n] = [f.length - 1, g.length - 1];
  const rows = (c: number[], count: number) =>
    Array.from({ length: count }, (_, i) =>
      Array.from({ length: m + n }, (_, j) => BigInt(c[c.length - 1 - (j - i)] ?? 0))
    );
  return [...rows(f, n), ...rows(g, m)];
}

// coefficients from the lowest, with the parameters a and b
function checkResultant(f: string[], g: string[], common = '1') {
  const P = (c: string[]) => `(${common})*(${c.map((k, j) => `(${k})*x^${j}`).join('+')})`;
  const call = `resultant(${P(f)},${P(g)},x)`;
  test(call, (t) => {
    const output = run(call) as string;
    t.is(false, /Stop|nil|x/.test(output), output);
    if (common !== '1') {
      t.is('0', output);
      return;
    }
    const R = compileJs(output, ['a', 'b']);
    [[0, 0], [1, 2], [-2, 1], [3, -1], [2, 5], [-3, -4]].forEach(([a, b]) => {
      const values = (c: string[]) => c.map((k) => compileJs(k, ['a', 'b'])(a, b) as number);
      const expected = Number(determinant(sylvester(values(f), values(g))));
      const error = Math.abs(R(a, b) - expected);
      t.is(true, error <= 1e-9 * Math.max(1, Math.abs(expected)), `${R(a, b)}, not ${expected} at ${a}, ${b}: ${output}`);
    });
  });
}

setup_test(() => {
  const list: [string[], string[]][] = [
    [['-a', '1'], ['-b', '1']], // a-b: the sign for odd degrees
    [['-a', '1'], ['b', '0', '0', '1']],
    [['1', 'b', 'a'], ['b', '2*a']],
    [['a', 'b', '1'], ['b', 'a', '1']],
    [['b', 'a', '0', '1'], ['a', '0', '3']],
    [['5'], ['a', '1', 'b']],
    [['a', '1', 'b'], ['b']],
    [['a'], ['b']],
    [['1', '0', 'a', '0', '1'], ['b', '1', '0', '0', '2']],
  ];
  list.forEach(([f, g]) => checkResultant(f, g));
  // the leading coefficient is never the zero polynomial
  const coefficient = () => pick(['0', '1', '-2', '3', 'a', '-b', 'a+b', 'a*b', '2*a-1', 'b^2']);
  const polynomial = (degree: number) => [...repeat(degree, coefficient), pick(['1', '-2', 'a', 'b+1', 'a*b'])];
  const number = (degree: number) => [...repeat(degree, () => `${int(-5, 5)}`), `${int(1, 4)}`];
  repeat(40, () => checkResultant(polynomial(int(0, 3)), polynomial(int(0, 3))));
  repeat(15, () => checkResultant(number(int(2, 6)), number(int(2, 6))));
  repeat(10, () => checkResultant(number(int(1, 3)), polynomial(int(1, 2)), pick(['x-a', 'x^2+b*x+1', 'a*x+b', 'x+3'])));
});
