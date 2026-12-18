import { run } from '../runtime/run';
import { isClose, parseNumber, setup_test, test } from '../test-harness';

// Every function at the same awkward points: zero, poles, beyond 2^53, beyond
// the largest double. A change in float, bigfloat or a numeric loop shows up
// in functions nobody thought of (float(erf(10^400)) once ran without end).
// A new function with numeric values belongs into this table.
const POINTS = ['0', '1', '-1', '1/2', '-5/2', '10^20', '-10^20', '10^400', '-10^400', '1/10^400'];

// Values from mpmath with 900 digits, Infinity beyond 1.8*10^308; null: a
// pole, a complex value or a symbolic result, only the end is checked.
const VALUES: [string, ...(number | null)[]][] = [
  ['sin(#)', 0, 0.8414709848078965, -0.8414709848078965, 0.479425538604203, -0.5984721441039565, -0.6452512852657808, 0.6452512852657808, -0.9985382319830977, 0.9985382319830977, 0],
  ['cos(#)', 1, 0.5403023058681397, 0.5403023058681397, 0.8775825618903727, -0.8011436155469337, 0.7639704044417283, 0.7639704044417283, -0.05404997010239058, -0.05404997010239058, 1],
  ['tan(#)', 0, 1.557407724654902, -1.557407724654902, 0.5463024898437905, 0.7470222972386603, -0.8446024630198843, 0.8446024630198843, 18.47435308644016, -18.47435308644016, 0],
  ['sec(#)', 1, 1.850815717680926, 1.850815717680926, 1.139493927324549, -1.248215651468818, 1.308951229243953, 1.308951229243953, -18.50139783806783, -18.50139783806783, 1],
  ['csc(#)', null, 1.188395105778121, -1.188395105778121, 2.085829642933488, -1.67092154555868, -1.549783817304753, 1.549783817304753, -1.001463907910666, 1.001463907910666, Infinity],
  ['cot(#)', null, 0.6420926159343307, -0.6420926159343307, 1.830487721712452, 1.338648128304151, -1.183988969703558, 1.183988969703558, 0.05412909428119472, -0.05412909428119472, Infinity],
  ['arcsin(#)', 0, 1.570796326794897, -1.570796326794897, 0.5235987755982989, null, null, null, null, null, 0],
  ['arccos(#)', 1.570796326794897, 0, 3.141592653589793, 1.047197551196598, null, null, null, null, null, 1.570796326794897],
  ['arctan(#)', 0, 0.7853981633974483, -0.7853981633974483, 0.4636476090008061, -1.190289949682532, 1.570796326794897, -1.570796326794897, 1.570796326794897, -1.570796326794897, 0],
  ['sinh(#)', 0, 1.175201193643801, -1.175201193643801, 0.5210953054937474, -6.050204481039787, Infinity, -Infinity, Infinity, -Infinity, 0],
  ['cosh(#)', 1, 1.543080634815244, 1.543080634815244, 1.127625965206381, 6.132289479663686, Infinity, Infinity, Infinity, Infinity, 1],
  ['tanh(#)', 0, 0.7615941559557649, -0.7615941559557649, 0.4621171572600098, -0.9866142981514303, 1, -1, 1, -1, 0],
  ['arcsinh(#)', 0, 0.881373587019543, -0.881373587019543, 0.4812118250596034, -1.647231146371096, 46.74484904044086, -46.74484904044086, 921.7271843781782, -921.7271843781782, 0],
  ['arccosh(#)', null, 0, null, null, null, 46.74484904044086, null, 921.7271843781782, null, null],
  ['arctanh(#)', 0, Infinity, -Infinity, 0.5493061443340548, null, null, null, null, null, 0],
  ['exp(#)', 1, 2.718281828459045, 0.3678794411714423, 1.648721270700128, 0.0820849986238988, Infinity, 0, Infinity, 0, 1],
  ['log(#)', -Infinity, 0, null, -0.6931471805599453, null, 46.05170185988091, null, 921.0340371976183, null, -921.0340371976183],
  ['sqrt(#)', 0, 1, null, 0.7071067811865475, null, 10000000000, null, 1.0e200, null, 1.0e-200],
  ['abs(#)', 0, 1, 1, 0.5, 2.5, 1.0e20, 1.0e20, Infinity, Infinity, 0],
  ['sgn(#)', 0, 1, -1, 1, -1, 1, -1, 1, -1, 1],
  ['floor(#)', 0, 1, -1, 0, -3, 1.0e20, -1.0e20, Infinity, -Infinity, 0],
  ['ceiling(#)', 0, 1, -1, 1, -2, 1.0e20, -1.0e20, Infinity, -Infinity, 1],
  ['round(#)', 0, 1, -1, 1, -2, 1.0e20, -1.0e20, Infinity, -Infinity, 0],
  ['erf(#)', 0, 0.8427007929497149, -0.8427007929497149, 0.5204998778130465, -0.999593047982555, 1, -1, 1, -1, 0],
  ['erfc(#)', 1, 0.1572992070502851, 1.842700792949715, 0.4795001221869535, 1.999593047982555, 0, 2, 0, 2, 1],
  ['gamma(#)', null, 1, null, 1.772453850905516, -0.9453087204829419, Infinity, null, Infinity, null, Infinity],
  ['(#)!', 1, 1, null, 0.886226925452758, 2.363271801207355, Infinity, null, Infinity, null, 1],
  ['digamma(#)', null, -0.5772156649015329, null, -1.963510026021423, 1.103156640645243, 46.05170185988091, null, 921.0340371976183, null, -Infinity],
  ['zeta(#)', -0.5, null, -0.08333333333333333, -1.460354508809587, 0.008516928777850331, 1, 0, 1, 0, -0.5],
  ['Si(#)', 0, 0.946083070367183, -0.946083070367183, 0.4931074180430667, -1.778520173443827, 1.570796326794897, -1.570796326794897, 1.570796326794897, -1.570796326794897, 0],
  ['Ci(#)', null, 0.3374039229009681, null, -0.1777840788066129, null, -6.452512852657808e-21, null, 0, null, -920.4568215327167],
  ['Ei(#)', null, 1.895117816355937, -0.2193839343955203, 0.4542199048631736, -0.02491491787026974, Infinity, 0, Infinity, 0, -920.4568215327167],
  ['fresnels(#)', 0, 0.4382591473903548, -0.4382591473903548, 0.06473243285999928, -0.6191817558195929, 0.5, -0.5, 0.5, -0.5, 0],
  ['fresnelc(#)', 0, 0.7798934003768228, -0.7798934003768228, 0.4923442258714464, -0.457413009641777, 0.5, -0.5, 0.5, -0.5, 0],
  ['lambertw(#)', 0, 0.5671432904097839, null, 0.3517337112491958, null, 42.30675509173839, null, 914.2159703626513, null, 0],
  ['harmonic(#)', 0, 1, null, 0.6137056388801094, 1.280372305546776, 46.62891752478245, null, 921.6112528625198, null, 0],
  ['besselj(0,#)', 1, 0.7651976865579666, 0.7651976865579666, 0.9384698072408129, -0.048383776468198, 6.698009040703424e-12, 6.698009040703424e-12, -5.938592993818932e-201, -5.938592993818932e-201, 1],
  ['besselj(3,#)', 0, 0.01956335398266841, -0.01956335398266841, 0.002563729994587244, -0.2166003910391135, 7.95068198242545e-11, -7.95068198242545e-11, 5.328704391362203e-201, -5.328704391362203e-201, 0],
  ['bessely(0,#)', null, 0.08825696421567696, null, -0.4445187335067066, null, -7.95068198242545e-11, null, -5.328704391362203e-201, null, -586.4222833986509],
  ['2^(#)', 1, 2, 0.5, 1.414213562373095, 0.1767766952966369, Infinity, 0, Infinity, 0, 1],
  ['1/(#)', null, 1, -1, 2, -0.4, 1.0e-20, -1.0e-20, 0, 0, Infinity],
  ['heaviside(#)', null, 1, 0, 1, 0, 1, 0, 1, 0, 1],
];

// Not right yet: such a test fails as soon as it passes, then the line goes.
const GAPS = [
  // overflow of 1/x taken for a pole
  'float(csc(1/10^400))',
  'float(cot(1/10^400))',
  'float(gamma(1/10^400))',
  'float(digamma(1/10^400))',
  'float(Ci(1/10^400))',
  'float(Ei(1/10^400))',
  'float(bessely(0,1/10^400))',
  // the argument is rounded to inf first: NaN or Si(inf)
  'float(arcsinh(-10^400))',
  'float(zeta(-10^20))',
  'float(zeta(10^400))',
  'float(zeta(-10^400))',
  'float(Si(10^400))',
  'float(Si(-10^400))',
  'float(Ci(10^400))',
  'float(Ei(10^400))',
  'float(Ei(-10^400))',
  'float(fresnels(10^400))',
  'float(fresnels(-10^400))',
  'float(fresnelc(10^400))',
  'float(fresnelc(-10^400))',
  'float(lambertw(10^400))',
  // -1.09*10^(-301): a shift that rounds down, not to 0
  'float(1/(-10^400))',
  // time limit or stack overflow
  'float(gamma(10^20))',
  'float(gamma(-10^20))',
  'float(gamma(10^400))',
  'float(gamma(-10^400))',
  'float((10^20)!)',
  'float((10^400)!)',
  'float(harmonic(10^20))',
  'float(harmonic(10^400))',
  // no numeric value for fractions
  'float((1/2)!)',
  'float((-5/2)!)',
  'float(harmonic(1/2))',
  'float(harmonic(-5/2))',
  // only 7 digits are right
  'float(erf(1))',
  'float(erf(-1))',
  'float(erf(1/2))',
  'float(erfc(1))',
  'float(erfc(-1))',
  'float(erfc(1/2))',
];

const bad = /NaN|undefined|call stack|time limit|object/;

setup_test(() => {
  run('maxFixedPrintoutDigits=15');
  VALUES.forEach(([f, ...values]) =>
    values.forEach((expected, i) => {
      const input = `float(${f.replace('#', POINTS[i])})`;
      (GAPS.includes(input) ? test.failing : test)(input, (t) => {
        run(`timelimit=${GAPS.includes(input) ? 1 : 10}`);
        const result = run(input) as string;
        t.is(false, bad.test(result), result);
        if (expected !== null) {
          const value = parseNumber(result);
          // small values relatively, but 15 decimals are all that is printed
          const close =
            Math.abs(value - expected) <= Math.max(1e-9 * Math.abs(expected), 2e-15) &&
            Math.sign(value) === Math.sign(expected);
          t.is(true, value === expected || close, `${result}, not ${expected}`);
        }
      });
    })
  );

  // the exact call and 20 digits come to an end, too, and agree
  VALUES.forEach(([f, ...values]) =>
    [...POINTS, 'inf', '-inf'].forEach((x, i) => {
      const call = f.replace('#', x);
      if (GAPS.includes(call)) {
        return;
      }
      test(call, (t) => {
        run('timelimit=10');
        t.is(false, bad.test(run(call) as string), call);
        const value = parseNumber(run(`float(${call},20)`) as string);
        const expected = values[i];
        if (typeof expected === 'number' && Number.isFinite(value) && Number.isFinite(expected)) {
          t.is(true, isClose(value, expected, 1e-12), `20 digits: ${value}, not ${expected}`);
        }
      });
    })
  );
});
