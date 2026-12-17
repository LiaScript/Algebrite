import {
  Constants,
  DET,
  isNumericAtom,
  Sign,
  Tensor,
  U,
} from '../runtime/defs';
import { equal } from '../sources/misc';
import { add } from './add';
import { integer } from './bignum';
import { makeList } from './list';
import { divide, multiply, negate } from './multiply';
import { is_square_matrix } from './tensor';
import { collectUserSymbols, symbol } from "../runtime/symbol";

/* det =====================================================================

Tags
----
scripting, JS, internal, treenode, general concept

Parameters
----------
m

General description
-------------------
Returns the determinant of matrix m.
Uses Gaussian elimination for numerical matrices.

Example:

  det(((1,2),(3,4)))
  > -2

*/
export function det(p1: Tensor): U {
  if (!is_square_matrix(p1)) {
    return makeList(symbol(DET), p1);
  }

  const a = p1.tensor.elem;
  const isNumeric = a.every((element) => isNumericAtom(element));
  if (isNumeric) {
    return yydetg(p1);
  } else {
    return determinant(a, p1.tensor.dim[0]);
  }
}

// determinant of n * n matrix elements on the stack
export function determinant(elements: readonly U[], n: number): U {
  // the empty (0x0) determinant is 1, e.g. the cofactor of a 1x1 matrix;
  // the permutation loop below would never terminate for n = 0
  if (n === 0) {
    return Constants.one;
  }
  // few symbols (Sylvester matrices, characteristic polynomials): the
  // determinant is small and berkowitz polynomial; with many, as in a
  // matrix of n^2 symbols, it has up to n! terms and the permutations
  // are faster (measured: 4 symbols berkowitz wins, 6 it loses)
  if (n >= 5) {
    const syms: U[] = [];
    elements.forEach((e) => collectUserSymbols(e, syms));
    if (syms.length <= 4) {
      return berkowitz(elements, n);
    }
  }
  let q = 0;
  const a: number[] = [];
  //int *a, *c, *d

  //a = (int *) malloc(3 * n * sizeof (int))

  //if (a == NULL)
  //  out_of_memory()

  for (let i = 0; i < n; i++) {
    a[i] = i;
    a[i + n] = 0;
    a[i + n + n] = 1;
  }

  let sign_: Sign = 1;

  let outerTemp: U = Constants.zero;
  while (true) {
    let temp: U = integer(sign_);
    for (let i = 0; i < n; i++) {
      const k = n * a[i] + i;
      temp = multiply(temp, elements[k]); // FIXME -- problem here
    }

    outerTemp = add(outerTemp, temp);

    // next permutation (Knuth's algorithm P)
    let j = n - 1;
    let s = 0;

    let breakFromOutherWhile = false;
    while (true) {
      q = a[n + j] + a[n + n + j];
      if (q < 0) {
        a[n + n + j] = -a[n + n + j];
        j--;
        continue;
      }
      if (q === j + 1) {
        if (j === 0) {
          breakFromOutherWhile = true;
          break;
        }
        s++;
        a[n + n + j] = -a[n + n + j];
        j--;
        continue;
      }
      break;
    }

    if (breakFromOutherWhile) {
      break;
    }

    const t = a[j - a[n + j] + s];
    a[j - a[n + j] + s] = a[j - q + s];
    a[j - q + s] = t;
    a[n + j] = q;

    sign_ = sign_ === 1 ? -1 : 1;
  }

  return outerTemp;
}

//-----------------------------------------------------------------------------
//
//  Input:    Matrix on stack
//
//  Output:    Determinant on stack
//
//  Note:
//
//  Uses Gaussian elimination which is faster for numerical matrices.
//
//  Gaussian Elimination works by walking down the diagonal and clearing
//  out the columns below it.
//
//-----------------------------------------------------------------------------
// Berkowitz: the characteristic polynomial det(l*I - A) = sum c_i l^(n-i)
// from those of the trailing principal submatrices, det(A) = (-1)^n c_n.
// Only + and *, O(n^4) instead of the n! permutations; Gaussian elimination
// (Bareiss) would need exact division of symbolic entries.
// A = [[a, R], [C, A1]]: c(A) = T c(A1) with the lower triangular Toeplitz
// matrix T of the column 1, -a, -R C, -R A1 C, ..., -R A1^(s-1) C.
function berkowitz(e: readonly U[], n: number): U {
  const A = (i: number, j: number) => e[n * i + j];
  const dot = (row: number, idx: number[], w: U[]) =>
    idx.reduce((acc: U, col, m) => add(acc, multiply(A(row, col), w[m])), Constants.zero);
  let v: U[] = [Constants.one, negate(A(n - 1, n - 1))];
  for (let k = n - 2; k >= 0; k--) {
    const idx = Array.from({ length: n - 1 - k }, (_, i) => k + 1 + i);
    const s = idx.length;
    const t: U[] = [Constants.one, negate(A(k, k))];
    let w = idx.map((i) => A(i, k)); // A1^j C
    for (let j = 0; j < s; j++) {
      t.push(negate(dot(k, idx, w)));
      if (j < s - 1) {
        w = idx.map((r) => dot(r, idx, w));
      }
    }
    v = Array.from({ length: s + 2 }, (_, i) => {
      let sum: U = Constants.zero;
      for (let j = Math.max(0, i - s - 1); j <= Math.min(i, s); j++) {
        sum = add(sum, multiply(t[i - j], v[j]));
      }
      return sum;
    });
  }
  return n % 2 === 0 ? v[n] : negate(v[n]);
}

function detg(p1:Tensor) {
  if (!is_square_matrix(p1)) {
    return makeList(symbol(DET), p1);
  }

  return yydetg(p1);
}

function yydetg(p1: Tensor): U {
  const n = p1.tensor.dim[0];
  const elements = [...p1.tensor.elem];
  const decomp = lu_decomp(elements, n);
  return decomp;
}

function getM(arr: U[], n: number, i: number, j: number): U {
  return arr[n * i + j];
}

function setM(arr: U[], n: number, i: number, j: number, value: U) {
  arr[n * i + j] = value;
}

//-----------------------------------------------------------------------------
//
//  Input:    n * n matrix elements
//
//  Output:    upper diagonal matrix
//
//-----------------------------------------------------------------------------
function lu_decomp(elements: U[], n: number): U {
  let p1: U = Constants.one;

  for (let d = 0; d < n - 1; d++) {
    if (equal(getM(elements, n, d, d), Constants.zero)) {
      let i = 0;
      for (i = d + 1; i < n; i++) {
        if (!equal(getM(elements, n, i, d), Constants.zero)) {
          break;
        }
      }

      if (i === n) {
        p1 = Constants.zero;
        break;
      }

      // exchange rows
      for (let j = d; j < n; j++) {
        let p2 = getM(elements, n, d, j);
        setM(elements, n, d, j, getM(elements, n, i, j));
        setM(elements, n, i, j, p2);
      }

      // negate det
      p1 = negate(p1);
    }

    // update det
    p1 = multiply(p1, getM(elements, n, d, d));

    // update lower diagonal matrix
    for (let i = d + 1; i < n; i++) {
      const p2 = negate(
        divide(getM(elements, n, i, d), getM(elements, n, d, d))
      );

      // update one row
      setM(elements, n, i, d, Constants.zero); // clear column below pivot d

      for (let j = d + 1; j < n; j++) {
        const added = add(
          multiply(getM(elements, n, d, j), p2),
          getM(elements, n, i, j)
        );
        setM(elements, n, i, j, added);
      }
    }
  }

  // last diagonal element
  return multiply(p1, getM(elements, n, n - 1, n - 1));
}
