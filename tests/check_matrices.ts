import { run } from '../runtime/run';
import { compileJs, parseNumber, randomNumbers, setup_test, test } from '../test-harness';

// Matrix functions against the equation that defines their result, A*inv(A) = 1,
// A*v = lambda*v, P*A = L*U, ..., computed outside of Algebrite. The random
// matrices are the same in every run.

type Matrix = number[][];

const random = randomNumbers(20261218);
const int = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
const repeat = <T>(n: number, f: (k: number) => T): T[] => Array.from({ length: n }, (_, k) => f(k));
const randomMatrix = (rows: number, columns = rows, size = 4): Matrix =>
  repeat(rows, () => repeat(columns, () => int(-size, size)));

const identity = (n: number): Matrix => repeat(n, (i) => repeat(n, (j) => +(i === j)));
const transpose = (A: Matrix): Matrix => A[0].map((_, j) => A.map((row) => row[j]));
const times = (A: Matrix, B: Matrix): Matrix =>
  A.map((row) => B[0].map((_, j) => row.reduce((sum, a, k) => sum + a * B[k][j], 0)));
const det = (A: Matrix): number =>
  A.length === 1
    ? A[0][0]
    : A[0].reduce((s, a, j) => s + (-1) ** j * a * det(A.slice(1).map((r) => r.filter((_, k) => k !== j))), 0);

function rank(A: Matrix): number {
  const M = A.map((row) => [...row]);
  let r = 0;
  for (let j = 0; j < M[0].length && r < M.length; j++) {
    const i = M.reduce((best, row, k) => (k > r && Math.abs(row[j]) > Math.abs(M[best][j]) ? k : best), r);
    if (Math.abs(M[i][j]) > 1e-9) {
      [M[r], M[i]] = [M[i], M[r]];
      for (let k = r + 1; k < M.length; k++) {
        const f = M[k][j] / M[r][j];
        M[k] = M[k].map((a, l) => a - f * M[r][l]);
      }
      r++;
    }
  }
  return r;
}

const print = (A: Matrix) => `[${A.map((row) => `[${row}]`)}]`;
const value = (s: string) => compileJs(s, [])();

function same(t: any, A: Matrix, B: Matrix, message: string) {
  const size = Math.max(1, ...A.map((row) => Math.max(...row.map(Math.abs))));
  const equal =
    A.length === B.length &&
    A.every((row, i) => row.length === B[i].length && row.every((a, j) => Math.abs(a - B[i][j]) < 1e-8 * size));
  t.is(true, equal, `${print(A)} is not ${print(B)}: ${message}`);
}

const isUpper = (A: Matrix) => A.every((row, i) => row.every((a, j) => j >= i || Math.abs(a) < 1e-12));

function check(fn: string, A: Matrix, f: (t: any, result: string) => void) {
  const input = `${fn}(${print(A)})`;
  test(input, (t) => f(t, run(input) as string));
}

const stops = (t: any, result: string, what: RegExp) => t.is(true, what.test(result), result);

// the numbers of a list or matrix as [re, im]; Algebrite only turns them into
// decimals here
function complexRows(t: any, result: string, rows: number, columns: number): [number, number][][] {
  t.is(false, /Stop|nil|eigen/.test(result), result);
  run(`m=${result}`);
  run('maxFixedPrintoutDigits=15');
  return repeat(rows, (i) =>
    repeat(columns, (j) => {
      const entry = columns === 1 ? `m[${i + 1}]` : `m[${i + 1},${j + 1}]`;
      const parts = ['real', 'imag'].map((p) => parseNumber(run(`float(${p}(${entry}))`) as string));
      t.is(true, parts.every(Number.isFinite), `${entry} of ${result}`);
      return parts as [number, number];
    })
  );
}

const topLevel = (s: string) => s.slice(1, -1).split(/,(?![^[]*\])(?![^(]*\))/);

// A*v = lambda*v for independent v; with lambdas known, for all of them
function checkEigen(A: Matrix, lambdas?: number[]) {
  const n = A.length;
  check('eigenvectors', A, (t, result) => {
    const vectors = complexRows(t, result, result.split('],[').length, n);
    vectors.forEach((v) => {
      const w = A.map((row) => [0, 1].map((part) => row.reduce((s, a, k) => s + a * v[k][part], 0)));
      const size = Math.max(...v.map(([a, b]) => Math.abs(a) + Math.abs(b)));
      t.is(true, size > 1e-9, `the vector 0 in ${result}`);
      // w and v are parallel: all w_i*v_j-w_j*v_i are 0
      v.forEach(([a, b], i) =>
        v.forEach(([c, d], j) => {
          const [[p, q], [r, u]] = [w[i], w[j]];
          const error = Math.abs(p * c - q * d - r * a + u * b) + Math.abs(p * d + q * c - r * b - u * a);
          t.is(true, error < 1e-7 * size * size * 10, `no eigenvector in ${result}`);
        })
      );
    });
    if (lambdas) {
      t.is(n, vectors.length, result);
      t.is(n, rank(vectors.map((v) => v.map(([a]) => a))), result);
    }
  });
  check('eigenvalues', A, (t, result) => {
    const values = complexRows(t, result, topLevel(result).length, 1).map(([v]) => v);
    if (lambdas) {
      const distinct = [...new Set(lambdas)].sort((a, b) => a - b);
      same(t, [values.map(([a]) => a).sort((a, b) => a - b)], [distinct], result);
    } else if (values.length === n) {
      const trace = A.reduce((s, row, i) => s + row[i], 0);
      const [re, im] = values.reduce(([a, b], [c, d]) => [a * c - b * d, a * d + b * c], [1, 0]);
      same(t, [[values.reduce((s, [a]) => s + a, 0), re, im]], [[trace, det(A), 0]], result);
    }
  });
}

// a matrix with determinant 1 and its inverse
function unimodular(n: number): [Matrix, Matrix] {
  let [P, Q] = [identity(n), identity(n)];
  repeat(2 * n, () => {
    const i = int(0, n - 1);
    const j = (i + int(1, n - 1)) % n;
    const [E, F] = [identity(n), identity(n)];
    E[i][j] = int(-2, 2);
    F[i][j] = -E[i][j];
    [P, Q] = [times(P, E), times(F, Q)];
  });
  return [P, Q];
}

setup_test(() => {
  run('clearall'); // e is the number here
  [2, 3, 4].forEach((n) =>
    repeat(12, (k) => {
      const A = randomMatrix(n);
      if (k % 4 === 0) {
        A[n - 1] = A[0].map((a, j) => 2 * a - (n > 2 ? A[1][j] : 0)); // singular
      }
      const d = det(A);
      check('det', A, (t, result) => same(t, [[value(result)]], [[d]], result));
      check('adj', A, (t, result) =>
        same(t, times(A, value(result)), identity(n).map((r) => r.map((a) => a * d)), result)
      );
      check('inv', A, (t, result) =>
        d === 0 ? stops(t, result, /singular/) : same(t, times(A, value(result)), identity(n), result)
      );
      check('lu', A, (t, result) => {
        if (d === 0) {
          return stops(t, result, /singular/);
        }
        const [L, U, P] = value(result);
        same(t, times(P, A), times(L, U), result);
        t.is(true, isUpper(U) && isUpper(transpose(L)) && L.every((r: number[], i: number) => r[i] === 1), result);
        same(t, times(P, transpose(P)), identity(n), result);
      });
      check('qr', A, (t, result) => {
        if (d === 0) {
          return stops(t, result, /dependent/);
        }
        const [Q, R] = value(result);
        same(t, A, times(Q, R), result);
        same(t, times(transpose(Q), Q), identity(n), result);
        t.is(true, isUpper(R), result);
      });
      const symmetric = times(A, transpose(A)).map((r, i) => r.map((a, j) => a + (i === j ? int(0, 2) : 0)));
      check('cholesky', symmetric, (t, result) => {
        if (Math.abs(det(symmetric)) < 0.5) {
          return stops(t, result, /positive definite/);
        }
        const L = value(result);
        same(t, symmetric, times(L, transpose(L)), result);
        t.is(true, isUpper(transpose(L)), result);
      });
      const p = `${print(A)}^3*${print(A)}^2-${print(A)}^5`;
      test(p, (t) => t.is(true, /^(0|\[[[\]0,]*\])$/.test(run(p) as string)));
    })
  );

  repeat(40, () => {
    const [rows, columns] = [int(2, 4), int(2, 5)];
    // small entries and a product make the rank drop often
    const r = int(1, 3);
    const A = times(randomMatrix(rows, r, 2), randomMatrix(r, columns, 2));
    check('rank', A, (t, result) => t.is(rank(A), value(result)));
    check('nullspace', A, (t, result) => {
      const basis: Matrix = value(result);
      same(t, times(A, transpose(basis)), A.map(() => basis.map(() => 0)), result);
      t.is(columns - rank(A), rank(basis), result);
      t.is(Math.max(1, columns - rank(A)), basis.length, result);
    });
    check('rref', A, (t, result) => {
      const R: Matrix = value(result);
      t.is(rank(A), rank(R), result);
      t.is(rank(A), rank([...A, ...R]), result);
      const pivots = R.map((row) => row.findIndex((a) => a !== 0));
      pivots.forEach((j, i) => {
        if (j >= 0) {
          R.forEach((row, k) => t.is(+(k === i), row[j], result));
          t.is(true, i === 0 || (pivots[i - 1] >= 0 && pivots[i - 1] < j), result);
        }
      });
    });
  });

  [2, 3, 4].forEach((n) =>
    repeat(10, () => {
      const lambdas = repeat(n, () => int(-3, 3));
      const [P, Q] = unimodular(n);
      checkEigen(times(times(P, identity(n).map((r, i) => r.map((a) => a * lambdas[i]))), Q), lambdas);
    })
  );
  repeat(20, () => checkEigen(randomMatrix(2)));
  repeat(8, () => checkEigen(randomMatrix(3, 3, 2)));
  repeat(8, () => {
    const A = randomMatrix(3, 3, 2);
    checkEigen(A.map((row, i) => row.map((a, j) => a + A[j][i])));
  });

  // exp(A) against the series of exp(A/64), squared six times
  const checkExp = (A: Matrix) =>
    check('exp', A, (t, result) => {
      const B = A.map((row) => row.map((a) => a / 64));
      let [sum, term] = [identity(A.length), identity(A.length)];
      for (let k = 1; k < 20; k++) {
        term = times(term, B).map((row) => row.map((a) => a / k));
        sum = sum.map((row, i) => row.map((a, j) => a + term[i][j]));
      }
      repeat(6, () => (sum = times(sum, sum)));
      const entries = complexRows(t, result, A.length, A.length);
      same(t, sum, entries.map((row) => row.map(([a]) => a)), result);
    });
  repeat(15, () => checkExp(randomMatrix(2, 2, 2)));
  repeat(6, () => {
    const [P, Q] = unimodular(3);
    checkExp(times(times(P, [[int(-1, 1), 0, 0], [0, int(-1, 1), 0], [0, 0, 1]]), Q));
  });

  // with parameters, at some values
  ['[[x,1],[1,y]]', '[[x,y],[y,x]]', '[[1,x,0],[y,1,x],[0,y,2]]', '[[x,1,y],[0,y,1],[1,x,0]]'].forEach((A) =>
    test(`inv(${A})`, (t) => {
      const result = run(`inv(${A})`) as string;
      [[0.7, 1.9], [-1.3, 0.4], [2.6, -3.1]].forEach((point) => {
        const [M, inverse] = [A, result].map((s) => compileJs(s, ['x', 'y'])(...point));
        same(t, times(M, inverse), identity(M.length), result);
      });
    })
  );
});
