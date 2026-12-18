import {
  caddddr,
  cadddr,
  caddr,
  cadr,
  Constants,
  DEBUG,
  defs,
  INF,
  isNumericAtom,
  issymbol,
  U
} from '../runtime/defs';
import { stop } from '../runtime/run';
import { get_binding, set_binding, symbol } from '../runtime/symbol';
import { integer, nativeInt } from './bignum';
import { Eval, evaluate_integer } from './eval';
import { evalExactly } from './float';
import { multiply } from './multiply';
import { checkArgCount } from './misc';
import { closedProduct } from './product_closed';

// 'product' function

export function Eval_product(p1: U) {
  return evalExactly(evalProduct, p1);
}

function evalProduct(p1: U): U {
    checkArgCount(p1, 4);
    // 1st arg
    const body = cadr(p1);

    // 2nd arg (index)
    const indexVariable = caddr(p1);
    if (!issymbol(indexVariable)) {
        stop('product: 2nd arg?');
    }

    // 3rd arg (lower limit), 4th arg (upper limit)
  const j = evaluate_integer(cadddr(p1));
  const k = evaluate_integer(caddddr(p1));
    if (isNaN(j) || isNaN(k)) {
        return symbolicProduct(p1, body, indexVariable);
    }

    // remember contents of the index
    // variable so we can put it back after the loop
    const oldIndexVariableValue = get_binding(indexVariable);

    let temp: U = Constants.one;

    try {
        for (let i = j; i <= k; i++) {
            set_binding(indexVariable, integer(i));
            const arg2 = Eval(body);
            const temp2 = multiply(temp, arg2);

            if (DEBUG) {
          console.log(`product - factor 1: ${arg2}`);
          console.log(`product - factor 2: ${temp}`);
          console.log(`product - result: ${temp2}`);
            }
            temp = temp2;
        }
    } finally {
        // put back the index variable to original content,
        // also when the body stops with an error
        set_binding(indexVariable, oldIndexVariableValue);
    }
    return temp;
}

// Closed form for a symbolic bound. As with sum, b >= a is taken for granted.
function symbolicProduct(p1: U, body: U, x: U): U {
  const saved = get_binding(x);
  set_binding(x, x);
  try {
    const f = Eval(body);
    const a = Eval(cadddr(p1));
    const b = Eval(caddddr(p1));
    // numeric bounds that are not integers: no integer steps from a to b
    if ([a, b].some((p) => isNumericAtom(p) && isNaN(nativeInt(p)))) {
      return p1;
    }
    // generated code has no factorial, the loop is printed
    if (defs.codeGen) {
      return p1;
    }
    return closedProduct(f, x, a, b, b === symbol(INF)) ?? p1;
  } finally {
    set_binding(x, saved);
  }
}
