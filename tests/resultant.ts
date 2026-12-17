import { run_test } from '../test-harness';

// resultant(f, g, x) is the determinant of the Sylvester matrix: free of x,
// zero exactly when f and g share a root in x. Values checked by hand.
run_test([
  // eliminates y from the circle and the diagonal: y = x in x^2+y^2-1
  'resultant(x^2+y^2-1,x-y,y)',
  '2*x^2-1',

  // g = x-3 is monic, so the resultant is f(3)
  'resultant(x^2-2,x-3,x)',
  '7',

  'resultant(x^2-2,x-3)',
  '7',

  // common root x = 1
  'resultant(x^2-1,x-1,x)',
  '0',

  // constant g: g^deg(f)
  'resultant(x^2+1,3,x)',
  '9',

  'resultant(0,x,x)',
  '0',

  // f and f': -a times the discriminant b^2-4*a*c
  'resultant(a*x^2+b*x+c,2*a*x+b,x)',
  '-a*b^2+4*a^2*c',

  // Sylvester matrix of size 9: g(b) = 0 means b^4 = y, f(b) = 2*y*b+1,
  // the product over the four b is 1-16*y^5
  'resultant(x^5+y*x+1,x^4-y,x)',
  '-16*y^5+1',

  // size 11, used to take about a minute over the 11! permutations
  'r=resultant(x^6+y*x+1,x^5-y,x)',
  '',

  // b^5 = y, f(b) = 2*y*b+1, product over the five b: 1+32*y^6
  'r',
  '32*y^6+1',

  // a 5x5 Vandermonde determinant is the product of the differences; with
  // at most 4 symbols det takes the Berkowitz way, with 5 the permutations
  'V=[[1,a,a^2,a^3,a^4],[1,b,b^2,b^3,b^4],[1,c,c^2,c^3,c^4],[1,d,d^2,d^3,d^4],[1,2,4,8,16]]',
  '',

  'det(V)-(b-a)*(c-a)*(d-a)*(2-a)*(c-b)*(d-b)*(2-b)*(d-c)*(2-c)*(2-d)',
  '0',

  'W=[[1,a,a^2,a^3,a^4],[1,b,b^2,b^3,b^4],[1,c,c^2,c^3,c^4],[1,d,d^2,d^3,d^4],[1,f,f^2,f^3,f^4]]',
  '',

  'det(W)-(b-a)*(c-a)*(d-a)*(f-a)*(c-b)*(d-b)*(f-b)*(d-c)*(f-c)*(f-d)',
  '0',

  'resultant(sin(x),x,x)',
  'Stop: resultant: 1st argument is not a polynomial in the variable x',
]);
