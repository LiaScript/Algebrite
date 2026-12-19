import { run } from '../runtime/run';
import { compileJs, parseNumber, randomNumbers, run_value_test, setup_test, test } from '../test-harness';

// Definite integrals against tanh-sinh quadrature outside of Algebrite, and
// antiderivatives F against the integrand by the central difference of F.

run_value_test(
  [
  ['defint(sqrt(1+cos(x)),x,0,2*pi)', 5.656854249492376],
  // symbolic bounds: the antiderivative must be continuous at the jumps
  ['subst(2,b,defint(sgn(x-1)*exp(x),x,0,b))', 2.95249244201256],
  ['subst(3,b,defint(abs(x-1)*abs(x+1/2)*x,x,-2,b))', 9.447916666666667],
  ['subst(3,b,defint(sgn(x-1)*sgn(x-2)*sin(x),x,0,b))', 0.07709421176988125],
  ['defint(sqrt(1-cos(x)),x,0,2*pi)', 5.656854249492382],
  ['defint(sqrt(1+sin(x)),x,0,2*pi)', 5.656854249492383],
  ['defint(sqrt(2-2*cos(x)),x,-pi,3*pi)', 16.000000000000007],
  ['defint(x*sqrt(1-sin(2*x)),x,0,pi)', 5.363034122668971],
  ['defint((1+cos(x))^(3/2),x,0,2*pi)', 7.542472332656503],
  ['defint(1/sqrt(1+cos(x)),x,0,pi/2)', 1.2464504802804603],
  ['defint(1/sqrt(1+cos(x)),x,0,2*pi)', Infinity],
  ['defint(sqrt((1-x)/(1+x)),x,-1,1)', 3.141592653589793],
  ['defint(sqrt((1-x)/(1+x)),x,0,1)', 0.5707963267948958],
  ['defint(sqrt(x/(1-x)),x,0,1)', 1.5707963267948966],
  ['defint(x*sqrt((1+x)/(1-x)),x,0,1)', 1.7853980736641382],
  ['defint(1/(sqrt(x+1)+sqrt(x)),x,0,3)', 1.2025650515289117],
  ['defint(1/cosh(x)^3,x,0,inf)', 0.7853981633974483],
  ['defint(1/cosh(x)^3,x,-inf,inf)', 1.5707963267948966],
  ['defint(1/cosh(x)^4,x,0,1)', 0.6143461053787133],
  ['defint(x*arctan(x)^2,x,0,1)', 0.17802570195060932],
  ['defint(1/(x^8+1),x,0,inf)', 1.0261721529770307],
  ['defint(1/(x^8+1),x,-inf,inf)', 2.0523443059540614],
  ['defint(1/(x^8+1),x,0,1)', 0.9246517057755378],
  ['defint(1/(x^5+1),x,0,inf)', 1.0689593321155946],
  ['defint(1/(x^5+1),x,0,2)', 1.0535470843162729],
  ['defint(x/(x^5+1),x,1,inf)', 0.25375156554939937],
  ['defint(1/(x^4+x^3+x^2+x+1),x,0,inf)', 0.660653199838825],
  ['defint(1/(x^7+2),x,0,1)', 0.4750132803961533],
  ['defint(x^2/(x^10+3),x,0,inf)', 0.17997299741398073],
  ['defint(1/(x^2+1)^3,x,-inf,inf)', 1.1780972450961724],
  ['defint(1/(x^4+1)^2,x,0,inf)', 0.8330405509046935],
  ['defint(1/sqrt(x^4+1),x,0,inf)', 1.8540746773013717],
  ['defint(x^(1/3)/(x^2+1),x,0,inf)', 1.8137993642342183],
  ['defint((x^2+1)/(x^6+1),x,0,inf)', 1.5707963267948972],
  ['defint(x/(x^4+1),x,-inf,inf)', 0],
  ['defint(floor(x),x,0,5/2)', 2],
  ['defint(floor(x),x,5/2,0)', -2],
  ['defint(x*floor(x),x,0,3)', 6.499999999999997],
  ['defint(floor(x^2),x,0,2)', 1.8537356300580274],
  ['defint(ceiling(x),x,0,5/2)', 4.5],
  ['defint(round(x),x,0,2)', 1.9999999999999998],
  ['defint(x-floor(x),x,-2,3)', 2.5],
  ['defint(floor(x),x,-3/2,3/2)', -1.4999999999999996],
  ['defint(floor(2*x+1/3),x,0,2)', 3.666666666666666],
  ['defint(floor(x)*abs(x-3/2),x,0,3)', 2.250000000000001],
  ['defint(floor(1/x),x,1/3,1)', 0.8333333333333333],
  ['defint(exp(floor(x)),x,0,2)', 3.718281828459045],
  ['defint(log(x)/(1+x^2),x,0,inf)', 0],
  ['defint(log(x)^2/(1+x^2),x,0,inf)', 3.875784585037477],
  ['defint(log(x)/(4+x^2),x,0,inf)', 0.5443965225759005],
  ['defint(log(x)*sqrt(x)/(1+x^2),x,0,inf)', 3.489432099819443],
  ['defint(log(x)/(1+x)^2,x,0,inf)', 0],
  ['defint(cos(x)/(1+x^2),x,0,inf)', 0.5778636748954609],
  ['defint(cos(x)/(1+x^2),x,-inf,inf)', 1.1557273497909217],
  ['defint(x*sin(x)/(1+x^2),x,-inf,inf)', 1.1557273497909217],
  ['defint(x*sin(x)/(1+x^2),x,0,inf)', 0.5778636748954609],
  ['defint(cos(2*x)/(4+x^2),x,-inf,inf)', 0.028770138289325408],
  ['defint(cos(3*x+1)/(x^2+2*x+5),x,-inf,inf)', -0.001620315487638517],
  ['defint(sin(x)/(x^2+2*x+2),x,-inf,inf)', -0.9725110311979881],
  ['defint(sin(x)/(x*(x^2+1)),x,0,inf)', 0.9929326518994357],
  ['defint(sin(x)/x,x,0,inf)', 1.5707963267948966],
  ['defint(cos(x)*x/(1+x^2),x,-inf,inf)', 0],
  ['defint(sin(-2*x)/(x+x^3),x,-inf,inf)', -2.716424322002157],
  ['defint(cos(x)/(x^4+5*x^2+4),x,-inf,inf)', 0.3143810613323678],
  ['defint(cos(x)/(1+x^4),x,0,inf)', 0.77213800481],
  ['defint(cos(x+1)/(1+x^4),x,-inf,inf)', 0.83437588889],
  ['defint(x*sin(x)/(1+x^4),x,0,inf)', 0.50315062356],
  ['defint(x^3*sin(x)/(1+x^4),x,0,inf)', 0.58881741713],
  ['defint(cos(x)/(x^6+1),x,0,inf)', 0.81738313168],
  ['defint((1+cos(x))/(1+x^4),x,0,inf)', 1.8828589934],
  ['defint(cos(x)^2/(1+x^2),x,0,inf)', 0.89169011929],
  ['defint(sin(x)^3/(x*(1+x^2)),x,0,inf)', 0.37155174326],
  ['defint(cos(x)*cos(2*x)/(1+x^2),x,0,inf)', 0.32803450952],
  ['defint((1-cos(x))/(x^2*(1+x^2)),x,0,inf)', 0.57786392891],
  ['defint(cos(x)/cosh(x),x,0,inf)', 0.62602016563],
  ['defint(cos(x)^2/cosh(x)^2,x,-inf,inf)', 1.272029055],
  ['defint(x*cos(x)/sinh(x),x,0,inf)', 0.39190124777],
  ['defint(sin(x)/sinh(x),x,0,inf)', 1.44065952],
  ['defint(exp(-x^2)*cos(x),x,0,inf)', 0.69019422352],
  ['defint(x*exp(-x^2)*sin(x),x,-inf,inf)', 0.69019422352],
  ['defint(sin(x)^2*x^2/(1+x^4),x,0,inf)', 0.66767084399],
  ['defint(exp(x^2),x,0,1)', 1.4626517459071817],
  ['defint(sqrt(x)*exp(x),x,0,1)', 1.2556300825518627],
  ['defint(exp(-x)*1,x,0,inf)', 1],
  ['defint(exp(-x)*1,x,0,1)', 0.6321205588285574],
  ['defint(exp(-x)*1,x,1,3)', 0.31809237280357827],
  ['defint(exp(-x)*log(x),x,0,inf)', -0.5772156649015339],
  ['defint(exp(-x)*log(x),x,0,1)', -0.7965995992970529],
  ['defint(exp(-x)*log(x),x,1,3)', 0.15163886817562858],
  ['defint(exp(-x)*x,x,0,inf)', 0.9999999999999997],
  ['defint(exp(-x)*x,x,0,1)', 0.26424111765711494],
  ['defint(exp(-x)*x,x,1,3)', 0.5366106088714296],
  ['defint(exp(-x)*sqrt(x),x,0,inf)', 0.8862269254527575],
  ['defint(exp(-x)*sqrt(x),x,0,1)', 0.37894469164098443],
  ['defint(exp(-x)*sqrt(x),x,1,3)', 0.40837024717699555],
  ['defint(exp(-x)*1/sqrt(x),x,0,inf)', 1.772453850905516],
  ['defint(exp(-x)*1/sqrt(x),x,0,1)', 1.493648265624855],
  ['defint(exp(-x)*1/sqrt(x),x,1,3)', 0.2534490759571985],
  ['defint(exp(-x)*sin(x),x,0,inf)', 0.4999999999999999],
  ['defint(exp(-x)*sin(x),x,0,1)', 0.2458370070002373],
  ['defint(exp(-x)*sin(x),x,1,3)', 0.2752944293110471],
  ['defint(exp(-x)*cos(x),x,0,inf)', 0.5000000000000002],
  ['defint(exp(-x)*cos(x),x,0,1)', 0.55539688265335],
  ['defint(exp(-x)*cos(x),x,1,3)', -0.027239494852715207],
  ['defint(exp(-x)*cos(2*x),x,0,inf)', 0.2000000000000002],
  ['defint(exp(-x)*cos(2*x),x,0,1)', 0.3644231048305506],
  ['defint(exp(-x)*cos(2*x),x,1,3)', -0.17954842897654916],
  ['defint(exp(-x)*sin(x)^2,x,0,inf)', 0.4000000000000002],
  ['defint(exp(-x)*sin(x)^2,x,0,1)', 0.1338487269990038],
  ['defint(exp(-x)*sin(x)^2,x,1,3)', 0.24882040089006385],
  ['defint(exp(-x)*x*log(x),x,0,inf)', 0.4227843350984671],
  ['defint(exp(-x)*x*log(x),x,0,1)', -0.1644790404684954],
  ['defint(exp(-x)*x*log(x),x,1,3)', 0.3056411856021233],
  ['defint(exp(-x)*(1-exp(-x))/x,x,0,inf)', 0.693147180559945],
  ['defint(exp(-x)*(1-exp(-x))/x,x,0,1)', 0.5226637568724851],
  ['defint(exp(-x)*(1-exp(-x))/x,x,1,3)', 0.1577951250454245],
  ['defint(exp(-x)*abs(x-1),x,0,1)', 0.3678794411714426],
  ['defint(exp(-x)*abs(x-1),x,1,3)', 0.2185182360678503],
  ['defint(exp(-2*x)*1,x,0,inf)', 0.49999999999999994],
  ['defint(exp(-2*x)*1,x,0,1)', 0.432332358381694],
  ['defint(exp(-2*x)*1,x,1,3)', 0.06642826552997322],
  ['defint(exp(-2*x)*log(x),x,0,inf)', -0.6351814227307391],
  ['defint(exp(-2*x)*log(x),x,0,1)', -0.65963167808477],
  ['defint(exp(-2*x)*log(x),x,1,3)', 0.022908620327024964],
  ['defint(exp(-2*x)*x,x,0,inf)', 0.24999999999999994],
  ['defint(exp(-2*x)*x,x,0,1)', 0.14849853757254047],
  ['defint(exp(-2*x)*x,x,1,3)', 0.09716364611829335],
  ['defint(exp(-2*x)*sqrt(x),x,0,inf)', 0.3133285343288749],
  ['defint(exp(-2*x)*sqrt(x),x,0,1)', 0.23140436171234574],
  ['defint(exp(-2*x)*sqrt(x),x,1,3)', 0.07961081775667006],
  ['defint(exp(-2*x)*1/sqrt(x),x,0,inf)', 1.2533141373154997],
  ['defint(exp(-2*x)*1/sqrt(x),x,0,1)', 1.1962880133226097],
  ['defint(exp(-2*x)*1/sqrt(x),x,1,3)', 0.05635935397217135],
  ['defint(exp(-2*x)*sin(x),x,0,inf)', 0.19999999999999993],
  ['defint(exp(-2*x)*sin(x),x,0,1)', 0.13982332125464084],
  ['defint(exp(-2*x)*sin(x),x,1,3)', 0.06052754734566571],
  ['defint(exp(-2*x)*cos(x),x,0,inf)', 0.4],
  ['defint(exp(-2*x)*cos(x),x,0,1)', 0.39352735657364996],
  ['defint(exp(-2*x)*cos(x),x,1,3)', 0.007524182154112844],
  ['defint(exp(-2*x)*cos(2*x),x,0,inf)', 0.24999999999999978],
  ['defint(exp(-2*x)*cos(2*x),x,0,1)', 0.2948448436994763],
  ['defint(exp(-2*x)*cos(2*x),x,1,3)', -0.04561300019006612],
  ['defint(exp(-2*x)*sin(x)^2,x,0,inf)', 0.12500000000000006],
  ['defint(exp(-2*x)*sin(x)^2,x,0,1)', 0.06874375734110873],
  ['defint(exp(-2*x)*sin(x)^2,x,1,3)', 0.05602063286001963],
  ['defint(exp(-2*x)*x*log(x),x,0,inf)', -0.06759071136536957],
  ['defint(exp(-2*x)*x*log(x),x,0,1)', -0.11364965985153812],
  ['defint(exp(-2*x)*x*log(x),x,1,3)', 0.04058366152572632],
  ['defint(exp(-2*x)*(1-exp(-x))/x,x,0,inf)', 0.4054651081081642],
  ['defint(exp(-2*x)*(1-exp(-x))/x,x,0,1)', 0.36961297849429997],
  ['defint(exp(-2*x)*(1-exp(-x))/x,x,1,3)', 0.03550449451587941],
  ['defint(exp(-2*x)*abs(x-1),x,0,1)', 0.2838338208091529],
  ['defint(exp(-2*x)*abs(x-1),x,1,3)', 0.030735380588320257],
  ['defint(exp(-x^2)*1,x,0,inf)', 0.8862269254527577],
  ['defint(exp(-x^2)*1,x,0,1)', 0.7468241328124272],
  ['defint(exp(-x^2)*1,x,1,3)', 0.13938321544709428],
  ['defint(exp(-x^2)*x,x,0,inf)', 0.5000000000000001],
  ['defint(exp(-x^2)*x,x,0,1)', 0.31606027941427883],
  ['defint(exp(-x^2)*x,x,1,3)', 0.18387801568367768],
  ['defint(exp(-x^2)*sqrt(x),x,0,inf)', 0.612708351232589],
  ['defint(exp(-x^2)*1/sqrt(x),x,0,inf)', 1.8128049541109545],
  ['defint(exp(-x^2)*abs(x-1),x,0,1)', 0.430763853398148],
  ['defint(exp(-x^2)*abs(x-1),x,1,3)', 0.04449480023658355],
  ['defint(1/(1+x^2)*1,x,0,inf)', 1.5707963267948961],
  ['defint(1/(1+x^2)*1,x,0,1)', 0.7853981633974486],
  ['defint(1/(1+x^2)*1,x,1,3)', 0.4636476090008061],
  ['defint(1/(1+x^2)*log(x),x,0,inf)', 1.821340376790324e-16],
  ['defint(1/(1+x^2)*log(x)^2,x,0,inf)', 3.8757845850374815],
  ['defint(1/(1+x^2)*x,x,0,1)', 0.34657359027997237],
  ['defint(1/(1+x^2)*x,x,1,3)', 0.8047189562170488],
  ['defint(1/(1+x^2)*sqrt(x),x,0,inf)', 2.2214414690791813],
  ['defint(1/(1+x^2)*sqrt(x),x,0,1)', 0.4874954943993608],
  ['defint(1/(1+x^2)*sqrt(x),x,1,3)', 0.6034338385600789],
  ['defint(1/(1+x^2)*1/sqrt(x),x,0,inf)', 2.221441469079181],
  ['defint(1/(1+x^2)*1/sqrt(x),x,0,1)', 1.7339459746798216],
  ['defint(1/(1+x^2)*1/sqrt(x),x,1,3)', 0.36490534474304614],
  ['defint(1/(1+x^2)*arctan(x),x,0,inf)', 1.2337005501361695],
  ['defint(1/(1+x^2)*arctan(x),x,0,1)', 0.3084251375340427],
  ['defint(1/(1+x^2)*arctan(x),x,1,3)', 0.47163253323893367],
  ['defint(1/(1+x^2)*abs(x-1),x,0,1)', 0.4388245731174756],
  ['defint(1/(1+x^2)*abs(x-1),x,1,3)', 0.3410713472162442],
  ['defint(1/(1+x)^2*1,x,0,inf)', 1.0000000000000002],
  ['defint(1/(1+x)^2*1,x,0,1)', 0.4999999999999997],
  ['defint(1/(1+x)^2*1,x,1,3)', 0.24999999999999986],
  ['defint(1/(1+x)^2*log(x),x,0,inf)', 1.1891061102716157e-16],
  ['defint(1/(1+x)^2*log(x),x,0,1)', -0.693147180559945],
  ['defint(1/(1+x)^2*log(x),x,1,3)', 0.1308120359411369],
  ['defint(1/(1+x)^2*x,x,0,1)', 0.19314718055994515],
  ['defint(1/(1+x)^2*x,x,1,3)', 0.44314718055994534],
  ['defint(1/(1+x)^2*sqrt(x),x,0,inf)', 1.5707963267948966],
  ['defint(1/(1+x)^2*sqrt(x),x,0,1)', 0.2853981633974481],
  ['defint(1/(1+x)^2*sqrt(x),x,1,3)', 0.3287866859069298],
  ['defint(1/(1+x)^2*1/sqrt(x),x,0,inf)', 1.5707963267948957],
  ['defint(1/(1+x)^2*1/sqrt(x),x,0,1)', 1.2853981633974483],
  ['defint(1/(1+x)^2*1/sqrt(x),x,1,3)', 0.19481208969136857],
  ['defint(1/(1+x)^2*arctan(x),x,0,inf)', 0.785398163397449],
  ['defint(1/(1+x)^2*arctan(x),x,0,1)', 0.17328679513998616],
  ['defint(1/(1+x)^2*arctan(x),x,1,3)', 0.25647555527101124],
  ['defint(1/(1+x)^2*log(1+x),x,0,1)', 0.15342640972002738],
  ['defint(1/(1+x)^2*log(1+x),x,1,3)', 0.2500000000000001],
  ['defint(1/(1+x)^2*abs(x-1),x,0,1)', 0.3068528194400548],
  ['defint(1/(1+x)^2*abs(x-1),x,1,3)', 0.19314718055994515],
  ['defint(1/(1+x)^3*1,x,0,inf)', 0.49999999999999994],
  ['defint(1/(1+x)^3*1,x,0,1)', 0.3749999999999999],
  ['defint(1/(1+x)^3*1,x,1,3)', 0.09374999999999997],
  ['defint(1/(1+x)^3*log(x),x,0,inf)', -0.4999999999999999],
  ['defint(1/(1+x)^3*log(x),x,0,1)', -0.596573590279973],
  ['defint(1/(1+x)^3*log(x),x,1,3)', 0.043400920033203796],
  ['defint(1/(1+x)^3*x,x,0,inf)', 0.5000000000000002],
  ['defint(1/(1+x)^3*x,x,0,1)', 0.12499999999999994],
  ['defint(1/(1+x)^3*x,x,1,3)', 0.15624999999999992],
  ['defint(1/(1+x)^3*sqrt(x),x,0,inf)', 0.3926990816987246],
  ['defint(1/(1+x)^3*sqrt(x),x,0,1)', 0.19634954084936201],
  ['defint(1/(1+x)^3*sqrt(x),x,1,3)', 0.11957643468631463],
  ['defint(1/(1+x)^3*1/sqrt(x),x,0,inf)', 1.1780972450961724],
  ['defint(1/(1+x)^3*1/sqrt(x),x,0,1)', 1.0890486225480864],
  ['defint(1/(1+x)^3*1/sqrt(x),x,1,3)', 0.07523565500505396],
  ['defint(1/(1+x)^3*arctan(x),x,0,inf)', 0.24999999999999997],
  ['defint(1/(1+x)^3*arctan(x),x,0,1)', 0.11346862714531199],
  ['defint(1/(1+x)^3*arctan(x),x,1,3)', 0.0937491461229594],
  ['defint(1/(1+x)^3*x*log(x),x,0,inf)', 0.4999999999999998],
  ['defint(1/(1+x)^3*x*log(x),x,0,1)', -0.09657359027997264],
  ['defint(1/(1+x)^3*x*log(x),x,1,3)', 0.0874111159079331],
  ['defint(1/(1+x)^3*log(1+x),x,0,1)', 0.1008566024300068],
  ['defint(1/(1+x)^3*log(1+x),x,1,3)', 0.09019669878499657],
  ['defint(1/(1+x)^3*abs(x-1),x,0,1)', 0.25000000000000017],
  ['defint(1/(1+x)^3*abs(x-1),x,1,3)', 0.06249999999999997],
  ['defint(1/(4+x^2)^2*1,x,0,inf)', 0.098174770424681],
  ['defint(1/(4+x^2)^2*1,x,0,1)', 0.053977975562550344],
  ['defint(1/(4+x^2)^2*1,x,1,3)', 0.03629278598656151],
  ['defint(1/(4+x^2)^2*x,x,0,inf)', 0.125],
  ['defint(1/(4+x^2)^2*x,x,0,1)', 0.02499999999999998],
  ['defint(1/(4+x^2)^2*x,x,1,3)', 0.06153846153846157],
  ['defint(1/(4+x^2)^2*sqrt(x),x,0,inf)', 0.09817477042468105],
  ['defint(1/(4+x^2)^2*sqrt(x),x,0,1)', 0.03445093004928252],
  ['defint(1/(4+x^2)^2*sqrt(x),x,1,3)', 0.046714324840685405],
  ['defint(1/(4+x^2)^2*1/sqrt(x),x,0,inf)', 0.1472621556370215],
  ['defint(1/(4+x^2)^2*1/sqrt(x),x,0,1)', 0.11461879721927216],
  ['defint(1/(4+x^2)^2*1/sqrt(x),x,1,3)', 0.028841338883578718],
  ['defint(1/(4+x^2)^2*x*log(x),x,0,inf)', 0.08664339756999319],
  ['defint(1/(4+x^2)^2*x*log(x),x,0,1)', -0.013946471957138103],
  ['defint(1/(4+x^2)^2*x*log(x),x,1,3)', 0.03535275197437168],
  ['defint(1/(4+x^2)^2*abs(x-1),x,0,1)', 0.028977975562550377],
  ['defint(1/(4+x^2)^2*abs(x-1),x,1,3)', 0.02524567555190003],
  ],
  /defint\(/,
  1e-5
);

const integrands = [
  'sgn(x-1)*exp(x)',
  'abs(x-1)*abs(x+1/2)*x',
  'x*abs(2*x-1)*sin(x)',
  'sgn(x)*log(x+5)',
  'sgn(a*x-1)*x',
  'abs(x)*exp(-x^2)',
  'sgn(x-1)*sgn(x-2)*sin(x)',
  'sqrt(1+cos(x))',
  'sqrt(1-cos(x))',
  'sqrt(1+sin(x))',
  'sqrt(1-sin(2*x))',
  'sqrt(2+2*cos(x))',
  'sqrt(a+a*cos(3*x))',
  'sqrt(a-a*sin(x/2))',
  '1/sqrt(1+cos(x))',
  '1/sqrt(1-cos(x))',
  '1/sqrt(1+sin(x))',
  '1/sqrt(1-sin(x))',
  '(1+cos(x))^(3/2)',
  '(1-cos(x))^(5/2)',
  '(1+sin(x))^(-3/2)',
  '(1-cos(x))^(-3/2)',
  'cos(x)*sqrt(1+cos(x))',
  'cos(x)^2*sqrt(1-cos(x))',
  'sin(x)*sqrt(1+cos(x))',
  'cos(x)/sqrt(1+cos(x))',
  'x*sqrt(1+cos(x))',
  'sqrt((1-x)/(1+x))',
  'sqrt((1+x)/(1-x))',
  'sqrt(x/(1-x))',
  'sqrt(x/(x+1))',
  'sqrt((x-1)/(x+1))',
  'x*sqrt((1-x)/(1+x))',
  '((x+1)/(x-1))^(1/3)',
  'sqrt((2*x+1)/(x+3))',
  '1/x*sqrt((1+x)/(1-x))',
  '1/(sqrt(x+1)+sqrt(x))',
  '1/(sqrt(x+1)-sqrt(x-1))',
  '1/(sqrt(x+3)+sqrt(2*x+1))',
  '1/(1+sqrt(x+1))',
  '1/(sqrt(x)+x^(1/3))',
  '1/(x+sqrt(x^2+1))',
  'x/(x-sqrt(x^2-1))',
  'sqrt(x)*sqrt(x+1)',
  'sqrt(1-x)*sqrt(1+x)',
  '1/(sqrt(x)*sqrt(x+1))',
  '1/(1+sqrt(x)+sqrt(x+1))',
  '1/cosh(x)',
  '1/cosh(x)^2',
  '1/cosh(x)^3',
  '1/cosh(x)^4',
  '1/cosh(2*x)^5',
  '1/sinh(x)^3',
  '1/sinh(x)^4',
  'tanh(x)^3',
  'tanh(x)^4',
  '1/cosh(a*x)^3',
  'x*arctan(x)^2',
  'x^3*arctan(x)^2',
  'arctan(x)/(x^2+1)',
  'arctan(x)^2/(x^2+1)',
  'x^2*arctan(x)/(x^2+1)',
  'arcsin(x)/sqrt(1-x^2)',
  '1/(x^8+1)',
  'x^2/(x^8+1)',
  '1/(x^6+1)',
  '1/(x^5+1)',
  '1/(x^5-1)',
  'x^3/(x^5-1)',
  '1/(x^7+2)',
  '1/(x^10+1)',
  '1/(x^12+1)',
  '1/(x^9-1)',
  '(x^2+3*x+1)/(x^8+3)',
  '1/(2*x^5-3)',
  'x^10/(x^8+1)',
  '1/(x^8+a)',
  '1/(x*(x^5+1))',
  '1/(x*sqrt(x^2+x+1))',
  '1/(x^2*sqrt(x^2+x+1))',
  '1/((x+1)*sqrt(x^2+1))',
  '1/((x-2)*sqrt(x^2+x+1))',
  '1/((x+3)*sqrt(1-x^2))',
  '1/(x+sqrt(x^2+x+1))',
  '1/(1+sqrt(x^2+1))',
  '1/(1+sqrt(1-x^2))',
  'sqrt(x^2+1)/(x+2)',
  'sqrt(1-x^2)/(x+2)',
  '1/((x^2+1)*sqrt(x^2+4))',
  '1/(x^2+1)^3',
  'x^4/(x^2+1)^3',
  '(x+2)/(x^2+x+1)^3',
  '1/(3*(2*x^2+x+1)^4)',
  'x^5/(x^2+4)^3',
  '1/(x^2+a)^3',
  '1/(x^4+x^3+x^2+x+1)',
  'x/(x^4-x^3+x^2-x+1)',
  '1/(x^6+x^3+1)',
  '1/(x^4+2*x^3+4*x^2+8*x+16)',
  '1/(x^2*(x^5-1))',
  '(x+1)/(x^8-x^4+1)',
  '1/(x^7-1)',
  '1/(x*sqrt(x^2-1))',
  '1/(x*sqrt(2*x-x^2))',
  'sqrt(x^2+2*x+1)',
  'sqrt(x^2-1)/(x+2)',
  'x^2*sqrt((1+x)/(1-x))',
  '1/(x^2*(x^2+1)^3)',
  'sqrt(x+1)*sqrt(x+2)*x',
  '1/(x^2+2*x+5)^(5/2)',
  '1/(x^2-2)^3',
  '(x^3+1)/(x^2+x+1)^(5/2)',
  'x^2/(x^2+1)^(3/2)',
  '1/(x^2-x-1)^2',
  '1/(1-x^2)^(5/2)',
  '(x^2+1)^(5/2)',
  'x^4*sqrt(x^2+1)',
  'x^3*sqrt(x^2+x+1)',
  '(x^3+2)/sqrt(x^2-3)',
  '(4-x^2)^(3/2)',
  'x^4/sqrt(1-x^2)',
  '(1+cos(2*x))^(-3/2)',
  '(1+cos(x))^(5/2)',
  '(1+cos(x))^(5/2)*cos(x)',
  '(1-cos(2*x))^(5/2)',
  '(1-cos(x))^(3/2)',
  '(1-cos(x/2))^(-1/2)',
  '(1-sin(2*x))^(-1/2)',
  '(1-sin(2*x))^(1/2)',
  '(2-2*cos(x))^(-3/2)',
  '(2-2*cos(x))^(3/2)*cos(x)',
  '(2-2*cos(x+1))^(1/2)',
  '(2-2*sin(2*x))^(-3/2)',
  '(2-2*sin(x+1))^(-1/2)',
  '(2-2*sin(x+1))^(5/2)',
  '(3+3*sin(x))^(1/2)',
  '(3+3*sin(x))^(5/2)',
  '(3+3*sin(x/2))^(-3/2)',
  '(x+1)*(1+x-x^2)^(-3/2)*1/(1+x-x^2)',
  '(x+1)*(x^2+x+1)^(-3/2)*1/(4-x^2)',
  '(x+1)*(x^2+x+1)^(3/2)*1/(x+4)',
  '(x+1)*1/sqrt((2*x^2+1))*1/x',
  '(x+1)*1/sqrt((x^2+1))*1/(x+1)',
  '(x+1)*1/sqrt((x^2+2*x+5))*1/(x+1)',
  '(x+1)*sqrt((2*x^2+1))*1/(3-x)',
  '(x+1)*sqrt((3-x)/(2*x+1))',
  '(x+1)*sqrt((4-x^2))*1/(4-x^2)',
  '(x+1)*sqrt((x+4)/(2*x+1))',
  '(x+1)*sqrt((x+4)/x)',
  '(x+1)*sqrt((x^2+x+1))*1/(x+4)',
  '(x+1)*sqrt(x/(x+1))',
  '(x+1)/(1+sqrt((x^2+x+1)))',
  '(x+1)/(1+x-x^2)^3',
  '(x+1)/(2*x^2+1)^2',
  '(x+1)/(2+sqrt((x^2+x+1)))',
  '(x+1)/(3*x-x^2)^2',
  '(x+1)/(3*x-x^2)^3',
  '(x+1)/(4-x^2)^3',
  '(x+1)/(4-x^2)^4',
  '(x+1)/(sqrt((3-x))+sqrt((x+1)))',
  '(x+1)/(sqrt((x+1))+sqrt((3-x)))',
  '(x+1)/(sqrt((x+1))+sqrt((x-2)))',
  '(x+1)/(sqrt((x+1))+sqrt(x))',
  '(x+1)/(sqrt((x+4))+sqrt((3-x)))',
  '(x+1)/(sqrt((x-2))+sqrt((2*x+1)))',
  '(x+1)/(x+sqrt((1+x-x^2)))',
  '(x+1)/(x+sqrt((3-x)))',
  '(x+1)/(x^2+1)^3',
  '(x+1)/(x^2+2*x+5)^4',
  '(x+1)/(x^2+x+1)^2',
  '(x+1)/(x^2+x+1)^4',
  '(x+1)/(x^2-3)^2',
  '(x+1)/(x^2-3)^4',
  '(x+1)/(x^5-1)',
  '(x+1)/(x^7+1)',
  '(x+1)/(x^7-2)',
  '(x+1)/(x^8+1)',
  '(x+1)/(x^9-1)',
  '(x^2-2)*(1+x-x^2)^(-3/2)*1/(x+1)',
  '(x^2-2)*(4-x^2)^(3/2)*1/(x^2+1)',
  '(x^2-2)*(x^2+x+1)^(3/2)*1/(x+4)',
  '(x^2-2)*(x^2-3)^(-3/2)*1/x',
  '(x^2-2)*(x^2-3)^(3/2)*1/(2*x^2+1)',
  '(x^2-2)*1/sqrt((1+x-x^2))*1/(x+4)',
  '(x^2-2)*1/sqrt((2*x^2+1))*1/(4-x^2)',
  '(x^2-2)*1/sqrt((x^2+2*x+5))*1/x',
  '(x^2-2)*1/sqrt((x^2-3))*1/(x-2)',
  '(x^2-2)*sqrt((2*x+1)/(3-x))',
  '(x^2-2)*sqrt((2*x+1)/(x+1))',
  '(x^2-2)*sqrt((2*x+1)/(x-2))',
  '(x^2-2)*sqrt((4-x^2))*1/(x^2-3)',
  '(x^2-2)*sqrt((x-2)/(3-x))',
  '(x^2-2)*sqrt((x-2)/x)',
  '(x^2-2)/(1+sqrt((1+x-x^2)))',
  '(x^2-2)/(1+sqrt((2*x+1)))',
  '(x^2-2)/(1+sqrt((3*x-x^2)))',
  '(x^2-2)/(1+sqrt((x+1)))',
  '(x^2-2)/(sqrt((2*x+1))+sqrt((3-x)))',
  '(x^2-2)/(sqrt((2*x+1))+sqrt((x+4)))',
  '(x^2-2)/(sqrt((2*x+1))+sqrt(x))',
  '(x^2-2)/(sqrt((3-x))+sqrt((x+1)))',
  '(x^2-2)/(sqrt((3-x))+sqrt((x+4)))',
  '(x^2-2)/(sqrt((x+4))+sqrt((x+1)))',
  '(x^2-2)/(sqrt((x+4))+sqrt(x))',
  '(x^2-2)/(sqrt(x)+sqrt((2*x+1)))',
  '(x^2-2)/(x+sqrt((1+x-x^2)))',
  '(x^2-2)/(x+sqrt((3*x-x^2)))',
  '(x^2-2)/(x+sqrt((x-2)))',
  '(x^2-2)/(x+sqrt((x^2+2*x+5)))',
  '(x^2-2)/(x+sqrt((x^2-3)))',
  '(x^2-2)/(x^5+1)',
  '(x^2-2)/(x^8+1)',
  '(x^2-2)/(x^8-1)',
  '(x^2-2)/(x^9+1)',
  '(x^2-2)/(x^9+3)',
  '(x^2-2)/(x^9-1)',
  '1*(1+x-x^2)^(3/2)*1/(2*x+1)',
  '1*(1+x-x^2)^(3/2)*1/(3-x)',
  '1*(2*x^2+1)^(3/2)*1/(x+1)',
  '1*(3*x-x^2)^(-3/2)*1/(x^2-3)',
  '1*(x^2+2*x+5)^(-3/2)*1/(3-x)',
  '1*(x^2+2*x+5)^(3/2)*1/(x+4)',
  '1*1/sqrt((1+x-x^2))*1/(2*x+1)',
  '1*1/sqrt((1+x-x^2))*1/(x+4)',
  '1*1/sqrt((2*x^2+1))*1/(x+1)',
  '1*1/sqrt((x^2+1))*1/(x+4)',
  '1*1/sqrt((x^2+x+1))*1/(1+x-x^2)',
  '1*1/sqrt((x^2-3))*1/(2*x^2+1)',
  '1*sqrt((3*x-x^2))*1/(4-x^2)',
  '1*sqrt((3-x)/(x+1))',
  '1*sqrt((4-x^2))*1/(3-x)',
  '1*sqrt((x+4)/(x-2))',
  '1*sqrt((x-2)/(x+4))',
  '1*sqrt(x/(x+1))',
  '1*sqrt(x/(x+4))',
  '1/(1+sqrt((1+x-x^2)))',
  '1/(1+sqrt((3-x)))',
  '1/(1+sqrt((x+4)))',
  '1/(1+sqrt((x-2)))',
  '1/(1+sqrt((x^2+1)))',
  '1/(1+sqrt((x^2+2*x+5)))',
  '1/(1+x-x^2)^4',
  '1/(2*x^2+1)^4',
  '1/(2+sqrt((2*x+1)))',
  '1/(2+sqrt((4-x^2)))',
  '1/(2+sqrt((x+4)))',
  '1/(2+sqrt((x^2+1)))',
  '1/(sqrt((3-x))+sqrt((x-2)))',
  '1/(sqrt((x+1))+sqrt((2*x+1)))',
  '1/(sqrt((x+1))+sqrt((x-2)))',
  '1/(sqrt((x+4))+sqrt((2*x+1)))',
  '1/(sqrt((x-2))+sqrt((x+1)))',
  '1/(sqrt((x-2))+sqrt((x+4)))',
  '1/(sqrt(x)+sqrt((x+1)))',
  '1/(sqrt(x)+sqrt((x+4)))',
  '1/(sqrt(x)+sqrt((x-2)))',
  '1/(x+sqrt((x^2+2*x+5)))',
  '1/(x+sqrt((x^2+x+1)))',
  '1/(x^2+x+1)^4',
  '1/(x^5+3)',
  '1/(x^6-2)',
  '1/(x^7+1)',
  '1/(x^8+3)',
  '1/(x^9+3)',
  'x*(x^2+1)^(-3/2)*1/(2*x^2+1)',
  'x*(x^2+x+1)^(-3/2)*1/(4-x^2)',
  'x*(x^2-3)^(3/2)*1/(x+4)',
  'x*1/sqrt((1+x-x^2))*1/x',
  'x*1/sqrt((2*x^2+1))*1/(x+1)',
  'x*1/sqrt((4-x^2))*1/(x^2+1)',
  'x*1/sqrt((x^2+2*x+5))*1/(3-x)',
  'x*1/sqrt((x^2+2*x+5))*1/x',
  'x*sqrt((2*x+1)/(x+1))',
  'x*sqrt((3-x)/(x+1))',
  'x*sqrt((3-x)/x)',
  'x*sqrt((x-2)/(x+4))',
  'x*sqrt(x/(x+1))',
  'x*sqrt(x/(x-2))',
  'x/(1+sqrt((x^2+1)))',
  'x/(1+sqrt((x^2-3)))',
  'x/(2*x^2+1)^2',
  'x/(2+sqrt((2*x+1)))',
  'x/(2+sqrt((3*x-x^2)))',
  'x/(4-x^2)^4',
  'x/(sqrt((2*x+1))+sqrt((3-x)))',
  'x/(sqrt((3-x))+sqrt((x-2)))',
  'x/(sqrt((3-x))+sqrt(x))',
  'x/(sqrt((x+4))+sqrt((2*x+1)))',
  'x/(sqrt((x+4))+sqrt((x+1)))',
  'x/(sqrt((x+4))+sqrt((x-2)))',
  'x/(sqrt((x-2))+sqrt((x+1)))',
  'x/(sqrt(x)+sqrt((2*x+1)))',
  'x/(x+sqrt((2*x^2+1)))',
  'x/(x+sqrt((4-x^2)))',
  'x/(x^2+1)^2',
  'x/(x^2+1)^3',
  'x/(x^2+1)^4',
  'x/(x^2-3)^3',
  'x/(x^5+1)',
  'x/(x^5-1)',
  'x/(x^6+1)',
  'x/(x^6-2)',
  'x/(x^7+1)',
  'x/(x^7-2)',
  'x^2*(1+x-x^2)^(3/2)*1/(2*x+1)',
  'x^2*(3*x-x^2)^(3/2)*1/x',
  'x^2*(4-x^2)^(3/2)*1/x',
  'x^2*(x^2+1)^(-3/2)*1/(4-x^2)',
  'x^2*(x^2+2*x+5)^(-3/2)*1/(2*x+1)',
  'x^2*(x^2+2*x+5)^(-3/2)*1/(3-x)',
  'x^2*(x^2+2*x+5)^(-3/2)*1/(x+1)',
  'x^2*(x^2+x+1)^(-3/2)*1/(3-x)',
  'x^2*(x^2+x+1)^(-3/2)*1/(x-2)',
  'x^2*1/sqrt((4-x^2))*1/(2*x+1)',
  'x^2*1/sqrt((x^2+2*x+5))*1/(2*x+1)',
  'x^2*1/sqrt((x^2+x+1))*1/x',
  'x^2*sqrt((2*x+1)/(x+1))',
  'x^2*sqrt((2*x+1)/x)',
  'x^2*sqrt((2*x^2+1))*1/(3-x)',
  'x^2*sqrt((3*x-x^2))*1/(1+x-x^2)',
  'x^2*sqrt((4-x^2))*1/(x-2)',
  'x^2*sqrt((4-x^2))*1/(x^2+1)',
  'x^2*sqrt((x+1)/(3-x))',
  'x^2*sqrt((x+4)/(x+1))',
  'x^2*sqrt((x+4)/x)',
  'x^2*sqrt((x-2)/(2*x+1))',
  'x^2*sqrt((x-2)/(x+1))',
  'x^2*sqrt(x/(2*x+1))',
  'x^2*sqrt(x/(3-x))',
  'x^2*sqrt(x/(x+1))',
  'x^2*sqrt(x/(x-2))',
  'x^2/(1+sqrt((3-x)))',
  'x^2/(1+sqrt((x^2+2*x+5)))',
  'x^2/(1+x-x^2)^2',
  'x^2/(2+sqrt((x^2+1)))',
  'x^2/(4-x^2)^2',
  'x^2/(sqrt((2*x+1))+sqrt((x-2)))',
  'x^2/(sqrt((3-x))+sqrt(x))',
  'x^2/(sqrt((x+1))+sqrt((x+4)))',
  'x^2/(sqrt((x+1))+sqrt((x-2)))',
  'x^2/(sqrt((x+4))+sqrt((x+1)))',
  'x^2/(sqrt((x-2))+sqrt((2*x+1)))',
  'x^2/(sqrt((x-2))+sqrt((x+1)))',
  'x^2/(sqrt(x)+sqrt((3-x)))',
  'x^2/(sqrt(x)+sqrt((x-2)))',
  'x^2/(x+sqrt((x^2+x+1)))',
  'x^2/(x^2+1)^2',
  'x^2/(x^2+1)^3',
  'x^2/(x^2+1)^4',
  'x^2/(x^2+x+1)^2',
  'x^2/(x^2-3)^4',
  'x^2/(x^5-2)',
  'x^2/(x^7+3)',
  'x^2/(x^8+3)',
  'x^2/(x^9-2)',
];
const at = (f: string, x: number) =>
  parseNumber(run(`float(eval(${f},x,${x},a,7/5))`) as string);
integrands.forEach((f) =>
  setup_test(() =>
    test(`integral(${f},x)`, (t) => {
      run('maxFixedPrintoutDigits=15');
      run('assume(a,positive)');
      const F = run(`integral(${f},x)`) as string;
      t.is(false, /Stop|integral\(/.test(F), F);
      let checked = 0;
      for (const x of [-2.3, -1.4, -0.35, 0.2, 0.45, 0.8, 1.3, 2.1, 3.7]) {
        const value = at(f, x); // NaN where f is complex
        if (checked === 4 || !(Math.abs(value) < 30)) {
          continue;
        }
        // as one expression: the branches of a complex F cancel
        const slope = at(`(${F}-eval(${F},x,x-1/5000))`, x + 1e-4) / 2e-4;
        const close = Math.abs(slope - value) < 1e-4 * Math.max(1, Math.abs(value));
        t.is(true, close, `x = ${x}: f is ${value}, the derivative of ${F} ${slope}`);
        checked++;
      }
      t.is(true, checked > 0, 'no real point');
    })
  )
);

// ---- max, min and abs: kinks inside the interval. defint and the
// differences of the antiderivative, which must be continuous, against
// Simpson's rule on a fine grid
function simpson(f: (x: number) => number, a: number, b: number): number {
  const n = 20000;
  const h = (b - a) / n;
  let sum = f(a) + f(b);
  for (let k = 1; k < n; k++) {
    sum += (k % 2 ? 4 : 2) * f(a + k * h);
  }
  return (sum * h) / 3;
}

function checkKinks(f: string, a: string, b: string, antiderivative = true) {
  setup_test(() =>
    test(`max, min, abs: ${f} from ${a} to ${b}`, (t) => {
      run('e=exp(1)');
      const value = (s: string, x = 0) => compileJs(s, ['x'])(x) as number;
      const js = compileJs(f, ['x']);
      const tolerance = /sgn/.test(f) ? 1e-3 : 1e-5; // Simpson's rule at a jump
      const [lo, hi] = [value(a), value(b)];
      const check = (found: number, from: number, to: number, message: string) => {
        const expected = simpson(js, from, to);
        t.is(true, Math.abs(found - expected) < tolerance * Math.max(1, Math.abs(expected)), `${found}, not ${expected}: ${message}`);
      };
      const D = run(`defint(${f},x,${a},${b})`) as string;
      t.is(false, /Stop|nil|defint/.test(D), D);
      check(value(D), lo, hi, D);
      if (antiderivative) {
        const F = run(`integral(${f},x)`) as string;
        t.is(false, /Stop|nil|integral/.test(F), F);
        [0.21, 0.48, 0.83, 1].forEach((s) => {
          const x = lo + s * (hi - lo);
          check(value(F, x) - value(F, lo), lo, x, F);
        });
      }
    })
  );
}

// the same with floor, ceiling and round, which jump at multiples of cell only
function checkSteps(f: string, a: string, b: string, cell = 1 / 12) {
  setup_test(() =>
    test(`steps: ${f} from ${a} to ${b}`, (t) => {
      run('e=exp(1)');
      const value = (s: string, x = 0) => compileJs(s, ['x'])(x) as number;
      const js = compileJs(f, ['x']);
      const between = (from: number, to: number) => {
        const ends = [from, to];
        for (let k = Math.ceil(from / cell); k * cell < to; k++) {
          ends.push(k * cell);
        }
        ends.sort((u, v) => u - v);
        // no jump between two ends, the midpoints never meet one
        let sum = 0;
        for (let i = 0; i + 1 < ends.length; i++) {
          const h = (ends[i + 1] - ends[i]) / 100;
          for (let k = 0; k < 100; k++) {
            sum += js(ends[i] + (k + 0.5) * h) * h;
          }
        }
        return sum;
      };
      const check = (found: number, from: number, to: number, message: string) => {
        const expected = between(from, to);
        t.is(true, Math.abs(found - expected) < 1e-5 * Math.max(1, Math.abs(expected)), `${found}, not ${expected}: ${message}`);
      };
      const [lo, hi] = [value(a), value(b)];
      const F = run(`integral(${f},x)`) as string;
      t.is(false, /Stop|nil|integral/.test(F), F);
      [0.07, 0.21, 0.48, 0.83, 1].forEach((s) => {
        const x = lo + s * (hi - lo);
        check(value(F, x) - value(F, lo), lo, x, F);
      });
      const D = run(`defint(${f},x,${a},${b})`) as string;
      t.is(false, /Stop|nil|defint/.test(D), D);
      check(value(D), lo, hi, D);
      const G = run(`defint(${f},x,${a},c)`) as string; // F(c)-F(a)
      t.is(false, /Stop|nil|defint/.test(G), G);
      check(compileJs(G, ['c'])(hi) as number, lo, hi, G);
    })
  );
}

[
  'floor(x)', 'ceiling(x)', 'round(x)', 'floor(-x)', 'ceiling(1/2-3*x)', 'round(1-2*x)', 'x*floor(x)', 'x-floor(x)', '(x-floor(x))^2', 'floor(2*x+1/2)*x^2',
  'floor(x)*ceiling(x)*x', 'floor(x)*floor(-x)', 'floor(x)^2*round(x-1/2)', 'floor(x)+floor(x/2)', 'x*round(x/3)-ceiling(x)/2',
  '2^floor(x)', '(-1)^floor(x)', '(-1)^floor(2*x)*x', 'exp(x)*floor(x)', 'exp(floor(x)-x)', 'sin(x)*floor(x)', 'cos(3*x)*round(x)', 'sin(floor(x))', 'sin(x-floor(x))',
  'abs(x-floor(x)-1/2)', 'sgn(x-floor(x)-1/3)', 'floor(x)*cos(x)*exp(-x)',
].forEach((f) => checkSteps(f, '-5/2', '10/3'));
['mod(x,2)', 'x*mod(x,3/2)', 'mod(1-2*x,3)', 'mod(x,-1)^2', 'exp(-x)*mod(x,1)', 'abs(mod(x,1)-1/2)', 'mod(x,1)*sin(x)'].forEach((f) => checkSteps(f, '-5/2', '10/3'));
['(-1)^floor(x/pi)*sin(x)', '(-1)^round(x/pi)*cos(x)', 'floor(2*x/pi)*cos(x)'].forEach((f) => checkSteps(f, '-5', '8', Math.PI / 12));
// abs and sgn of sin and cos
[
  'abs(sin(x))', 'sgn(sin(x))', 'abs(cos(x))', 'sgn(cos(x))', 'x*abs(sin(x))', 'x^2*sgn(cos(x))', 'exp(-x)*abs(sin(x))', 'abs(sin(x))^3', 'abs(sin(x))*sin(x)', 'abs(sin(x))*cos(x)', 'sgn(sin(x))*cos(x)',
  'abs(sin(x))*sin(2*x)', 'abs(sin(x))+abs(cos(2*x))', 'max(sin(x),0)', 'min(cos(x),0)', 'abs(sin(2*x+pi/3))', 'sgn(cos(pi/4-3*x))', 'abs(x)*abs(sin(x))', 'floor(x/pi)*abs(sin(x))', 'x*max(cos(x/2),0)', 'sgn(sin(x))*exp(x)*cos(2*x)',
].forEach((f) => checkSteps(f, '-5', '8', Math.PI / 36));
// more jumps than defint cuts at
['floor(x)', 'x-floor(x)', 'exp(-x/100)*floor(x)', '(-1)^floor(x)*x', 'abs(sin(pi*x))', 'x*sgn(cos(pi*x))'].forEach((f) => checkSteps(f, '-1/2', '250'));

const random = randomNumbers(20261222);
const pick = <T>(of: T[]): T => of[Math.floor(random() * of.length)];
// no irreducible cubics between them: Cardano's formula has complex parts
const polynomials = ['x', '1', '0', '-x', 'x^2', '2-x', 'x^2-1', '1-x^2', '2*x+1', '1/2', 'x/3', 'x^2-x-1'];
const extremum = (of: string[]) => `${pick(['max', 'min'])}(${pick(of)},${pick(of)})`;
for (let k = 0; k < 20; k++) {
  checkKinks(extremum(polynomials), '-2', '5/2');
  checkKinks(`(${pick(polynomials)})*${extremum(polynomials)}`, '-3/2', '2');
}
for (let k = 0; k < 15; k++) {
  checkKinks(`${pick(['max', 'min'])}(${pick(polynomials)},${extremum(polynomials)})`, '-2', '2');
  checkKinks(`${extremum(polynomials)}+${extremum(polynomials)}`, '-2', '2');
}
['max(exp(x),2)^2', 'min(2*exp(-x),1)*x', 'max(x^3,x)', 'min(x^3,1)+max(x,0)'].forEach((f) => checkKinks(f, '-1', '2'));
// with a pole outside of the interval there is no continuous antiderivative
['max(1/(x+4),x)', 'max(x,1/(x+3/2))'].forEach((f) => checkKinks(f, '-1', '2', false));
const waves = ['sin(x)', 'cos(x)', '1/2', 'sin(2*x)', '0', '-cos(x)', 'cos(3*x)', 'sin(x)^2', '-1/3'];
for (let k = 0; k < 25; k++) {
  const [u, v] = [pick(waves), pick(waves.slice(0, 2))];
  checkKinks(pick([`max(${u},${v})`, `min(${u},${v})`, `abs(${u}-${v})`]), '-1', '3*pi/2', false);
}

// abs and sgn of anything else, in one another
[
  'abs(abs(x)-1)', 'x*abs(abs(x)-1)', 'abs(abs(abs(x)-2)-1)', 'abs(x^2-2)', 'abs(x^3-x)', 'sgn(x^2-1)', 'sgn(abs(x)-1)', 'exp(-abs(x))', 'exp(-2*abs(x-1))*x',
  'sqrt(abs(x))', '1/(1+abs(x))', 'x/(1+abs(x))', 'log(1+abs(x))', 'sin(abs(x))', 'cos(abs(x)-1)', 'abs(x)*exp(-abs(x))', 'abs(arctan(x))', 'abs(x^2-1)*exp(x)',
  'abs(exp(x)-2)', 'abs(x^2-1)+abs(abs(x)-1)', 'abs(x-1)*abs(abs(x)-1)', 'abs(x)^(1/3)', 'abs(x^2-x-1)*sgn(x)',
].forEach((f) => checkKinks(f, '-5/2', '7/3'));
['abs(log(x))', 'sgn(log(x))*x', 'abs(log(x)-1/2)', 'abs(sqrt(x)-1)', 'abs(x*log(x))'].forEach((f) => checkKinks(f, '1/3', '4'));
['floor(x)*abs(x)', 'floor(x)*sgn(x-1/2)', 'abs(x-1/3)*round(x)', 'floor(2*x)*abs(x^2-1)'].forEach((f) => checkSteps(f, '-5/2', '10/3'));
const nested = (depth: number): string =>
  depth === 0
    ? `(${pick(polynomials.filter((p) => /x/.test(p)))})`
    : pick([
        () => `abs(${nested(depth - 1)}-${pick(['1', '2', '1/2'])})`,
        () => `abs(${nested(depth - 1)}-${pick(['1', '2', '1/2'])})`,
        () => `(${nested(depth - 1)}${pick(['+', '-'])}${nested(depth - 1)})`,
        () => `sgn(${nested(depth - 1)})*${nested(0)}`,
      ])();
for (let k = 0; k < 25; k++) {
  checkKinks(nested(1 + (k % 3)), '-2', '5/2');
}
