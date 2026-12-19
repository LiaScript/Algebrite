"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.make_hashed_itab = exports.hasUnknownFunction = exports.integral = exports.realLogs = exports.Eval_integral = void 0;
const defs_1 = require("../runtime/defs");
const find_1 = require("../runtime/find");
const run_1 = require("../runtime/run");
const symbol_1 = require("../runtime/symbol");
const misc_1 = require("../sources/misc");
const abs_1 = require("./abs");
const add_1 = require("./add");
const at_1 = require("./at");
const assume_1 = require("./assume");
const fourier_1 = require("./fourier");
const integral_steps_1 = require("./integral_steps");
const log_1 = require("./log");
const bignum_1 = require("./bignum");
const derivative_1 = require("./derivative");
const decimals_1 = require("./decimals");
const eval_1 = require("./eval");
const float_1 = require("./float");
const guess_1 = require("./guess");
const denominator_1 = require("./denominator");
const expand_1 = require("./expand");
const integral_algebraic_1 = require("./integral_algebraic");
const is_1 = require("./is");
const list_1 = require("./list");
const piecewise_1 = require("./piecewise");
const mod_1 = require("./mod");
const multiply_1 = require("./multiply");
const numerator_1 = require("./numerator");
const partition_1 = require("./partition");
const scan_1 = require("./scan");
const simplify_1 = require("./simplify");
const soft_builtins_1 = require("./soft_builtins");
const transform_1 = require("./transform");
const quantity_1 = require("./quantity");
const integral_heuristic_1 = require("./integral_heuristic");
/*
 Table of integrals

The symbol f is just a dummy symbol for creating a list f(A,B,C,C,...) where

  A  is the template expression

  B  is the result expression

  C  is an optional list of conditional expressions
*/
const itab = [
    // 1
    'f(a,a*x)',
    // 9 (need a caveat for 7 so we can put 9 after 7)
    'f(1/x,log(-x),and(number(x<0),x<0))',
    'f(1/x,log(x))',
    // 7
    'f(x^a,x^(a+1)/(a+1))',
    // five specialisations of case 7 for speed.
    // Covers often-occurring exponents: each of
    // these case ends up in a dedicated entry, so we
    // only have to do one sure-shot match.
    'f(x^(-2),-x^(-1))',
    'f(x^(-1/2),2*x^(1/2))',
    'f(x^(1/2),2/3*x^(3/2))',
    'f(x,x^2/2)',
    'f(x^2,x^3/3)',
    // 12
    'f(exp(a*x),1/a*exp(a*x))',
    'f(exp(a*x+b),1/a*exp(a*x+b))',
    'f(x*exp(a*x^2),exp(a*x^2)/(2*a))',
    'f(x*exp(a*x^2+b),exp(a*x^2+b)/(2*a))',
    // 14
    'f(log(a*x),x*log(a*x)-x)',
    // 15
    'f(a^x,a^x/log(a),a>0)',
    // 16
    'f(1/(a+x^2),1/sqrt(a)*arctan(x/sqrt(a)),a>0)',
    // 17
    'f(1/(a-x^2),1/sqrt(a)*arctanh(x/sqrt(a)),a>0)',
    // 19
    'f(1/sqrt(a-x^2),arcsin(x/(sqrt(a))),a>0)',
    'f(1/sqrt(a-x^2),-i*log(x+sqrt(x^2-a)),a<0)',
    // 20
    'f(1/sqrt(a+x^2),log(x+sqrt(a+x^2)))',
    // 27
    'f(1/(a+b*x),1/b*log(a+b*x))',
    // 28
    'f(1/(a+b*x)^2,-1/(b*(a+b*x)))',
    // 29
    'f(1/(a+b*x)^3,-1/(2*b)*1/(a+b*x)^2)',
    // 30
    'f(x/(a+b*x),x/b-a*log(a+b*x)/b/b)',
    // 31
    'f(x/(a+b*x)^2,1/b^2*(log(a+b*x)+a/(a+b*x)))',
    // 33
    'f(x^2/(a+b*x),x^2/(2*b)-a*x/b^2+a^2*log(a+b*x)/b^3)',
    // 34
    'f(x^2/(a+b*x)^2,1/b^3*(a+b*x-2*a*log(a+b*x)-a^2/(a+b*x)))',
    // 35
    'f(x^2/(a+b*x)^3,1/b^3*(log(a+b*x)+2*a/(a+b*x)-1/2*a^2/(a+b*x)^2))',
    // 37
    'f(1/x*1/(a+b*x),-1/a*log((a+b*x)/x))',
    // 38
    'f(1/x*1/(a+b*x)^2,1/a*1/(a+b*x)-1/a^2*log((a+b*x)/x))',
    // 39
    'f(1/x*1/(a+b*x)^3,1/a^3*(1/2*((2*a+b*x)/(a+b*x))^2+log(x/(a+b*x))))',
    // 40
    'f(1/x^2*1/(a+b*x),-1/(a*x)+b/a^2*log((a+b*x)/x))',
    // 41
    'f(1/x^3*1/(a+b*x),(2*b*x-a)/(2*a^2*x^2)+b^2/a^3*log(x/(a+b*x)))',
    // 42
    'f(1/x^2*1/(a+b*x)^2,-(a+2*b*x)/(a^2*x*(a+b*x))+2*b/a^3*log((a+b*x)/x))',
    // 60
    'f(1/(a+b*x^2),1/sqrt(a*b)*arctan(x*sqrt(a*b)/a),a*b>0)',
    // 61
    'f(1/(a+b*x^2),1/(2*sqrt(-a*b))*log((a+x*sqrt(-a*b))/(a-x*sqrt(-a*b))),a*b<0)',
    // 62 is the same as 60
    // monic quadratic with a linear term, by completing the square
    // (only a and b are pattern variables, so the leading coefficient is 1)
    'f(1/(x^2+a*x+b),2/sqrt(4*b-a^2)*arctan((2*x+a)/sqrt(4*b-a^2)),4*b-a^2>0)',
    'f(1/(x^2+a*x+b),log((2*x+a-sqrt(a^2-4*b))/(2*x+a+sqrt(a^2-4*b)))/sqrt(a^2-4*b),and(not(number(a^2-4*b)),a^2-4*b>0))',
    'f(x/(x^2+a*x+b),1/2*log(x^2+a*x+b)-a/sqrt(4*b-a^2)*arctan((2*x+a)/sqrt(4*b-a^2)),4*b-a^2>0)',
    'f(x/(x^2+a*x+b),1/2*log(x^2+a*x+b)-a/(2*sqrt(a^2-4*b))*log((2*x+a-sqrt(a^2-4*b))/(2*x+a+sqrt(a^2-4*b))),and(not(number(a^2-4*b)),a^2-4*b>0))',
    // 63
    'f(x/(a+b*x^2),1/2*1/b*log(a+b*x^2))',
    //64
    'f(x^2/(a+b*x^2),x/b-a/b*integral(1/(a+b*x^2),x))',
    //65
    'f(1/(a+b*x^2)^2,x/(2*a*(a+b*x^2))+1/2*1/a*integral(1/(a+b*x^2),x))',
    //66 is covered by 61
    //70
    'f(1/x*1/(a+b*x^2),1/2*1/a*log(x^2/(a+b*x^2)))',
    //71
    'f(1/x^2*1/(a+b*x^2),-1/(a*x)-b/a*integral(1/(a+b*x^2),x))',
    //74: with numbers c = (a/b)^(1/3) is taken real, and there is one log
    // per factor of x^3+c^3 = (x+c)*(x^2-c*x+c^2)
    'f(1/(a+b*x^3),(a/b)^(1/3)/(3*a)*(log(x+(a/b)^(1/3))-1/2*log(x^2-(a/b)^(1/3)*x+(a/b)^(2/3))+sqrt(3)*arctan((2*x-(a/b)^(1/3))/((a/b)^(1/3)*sqrt(3)))),and(number(a*b>0),a*b>0))',
    'f(1/(a+b*x^3),-(-a/b)^(1/3)/(3*a)*(log(x-(-a/b)^(1/3))-1/2*log(x^2+(-a/b)^(1/3)*x+(-a/b)^(2/3))-sqrt(3)*arctan((2*x+(-a/b)^(1/3))/((-a/b)^(1/3)*sqrt(3)))),and(number(a*b<0),a*b<0))',
    'f(1/(a+b*x^3),1/3*1/a*(a/b)^(1/3)*(1/2*log(((a/b)^(1/3)+x)^3/(a+b*x^3))+sqrt(3)*arctan((2*x-(a/b)^(1/3))*(a/b)^(-1/3)/sqrt(3))))',
    //76
    'f(x^2/(a+b*x^3),1/3*1/b*log(a+b*x^3))',
    // float(defint(1/(2+3*X^4),X,0,pi)) gave wrong result.
    // Also, the tests related to the indefinite integral
    // fail since we rationalise expressions "better", so I'm thinking
    // to take this out completely as it seemed to give the
    // wrong results in the first place.
    //77
    //"f(1/(a+b*x^4),1/2*1/a*(a/b/4)^(1/4)*(1/2*log((x^2+2*(a/b/4)^(1/4)*x+2*(a/b/4)^(1/2))/(x^2-2*(a/b/4)^(1/4)*x+2*(a/b/4)^(1/2)))+arctan(2*(a/b/4)^(1/4)*x/(2*(a/b/4)^(1/2)-x^2))),or(not(number(a*b)),a*b>0))",
    //78
    //"f(1/(a+b*x^4),1/2*(-a/b)^(1/4)/a*(1/2*log((x+(-a/b)^(1/4))/(x-(-a/b)^(1/4)))+arctan(x*(-a/b)^(-1/4))),or(not(number(a*b)),a*b<0))",
    //79
    'f(x/(a+b*x^4),1/2*sqrt(b/a)/b*arctan(x^2*sqrt(b/a)),a*b>0)',
    //80
    'f(x/(a+b*x^4),1/4*sqrt(-b/a)/b*log((x^2-sqrt(-a/b))/(x^2+sqrt(-a/b))),a*b<0)',
    // float(defint(X^2/(2+3*X^4),X,0,pi)) gave wrong result.
    // Also, the tests related to the indefinite integral
    // fail since we rationalise expressions "better", so I'm thinking
    // to take this out completely as it seemed to give the
    // wrong results in the first place.
    //81
    //"f(x^2/(a+b*x^4),1/4*1/b*(a/b/4)^(-1/4)*(1/2*log((x^2-2*(a/b/4)^(1/4)*x+2*sqrt(a/b/4))/(x^2+2*(a/b/4)^(1/4)*x+2*sqrt(a/b/4)))+arctan(2*(a/b/4)^(1/4)*x/(2*sqrt(a/b/4)-x^2))),or(not(number(a*b)),a*b>0))",
    //82
    //"f(x^2/(a+b*x^4),1/4*1/b*(-a/b)^(-1/4)*(log((x-(-a/b)^(1/4))/(x+(-a/b)^(1/4)))+2*arctan(x*(-a/b)^(-1/4))),or(not(number(a*b)),a*b<0))",
    //83
    'f(x^3/(a+b*x^4),1/4*1/b*log(a+b*x^4))',
    //124
    'f(sqrt(a+b*x),2/3*1/b*(a+b*x)^(3/2))',
    //125
    'f(x*sqrt(a+b*x),-2*(2*a-3*b*x)*(a+b*x)^(3/2)/15/b^2)',
    //126
    'f(x^2*sqrt(a+b*x),2*(8*a^2-12*a*b*x+15*b^2*x^2)*(a+b*x)^(3/2)/105/b^3)',
    //128
    'f(sqrt(a+b*x)/x,2*sqrt(a+b*x)+a*integral(1/x*1/sqrt(a+b*x),x))',
    //129
    'f(sqrt(a+b*x)/x^2,-sqrt(a+b*x)/x+b/2*integral(1/x*1/sqrt(a+b*x),x))',
    //131
    'f(1/sqrt(a+b*x),2*sqrt(a+b*x)/b)',
    //132
    'f(x/sqrt(a+b*x),-2/3*(2*a-b*x)*sqrt(a+b*x)/b^2)',
    //133
    'f(x^2/sqrt(a+b*x),2/15*(8*a^2-4*a*b*x+3*b^2*x^2)*sqrt(a+b*x)/b^3)',
    //135: (s-sqrt(a))/(s+sqrt(a)) = (s-sqrt(a))^2/(b*x) with s = sqrt(a+b*x);
    // abs(x) keeps the log real on both sides of 0
    'f(1/x*1/sqrt(a+b*x),1/sqrt(a)*log((sqrt(a+b*x)-sqrt(a))^2/abs(x)),a>0)',
    //136
    'f(1/x*1/sqrt(a+b*x),2/sqrt(-a)*arctan(sqrt(-(a+b*x)/a)),a<0)',
    //137
    'f(1/x^2*1/sqrt(a+b*x),-sqrt(a+b*x)/a/x-1/2*b/a*integral(1/x*1/sqrt(a+b*x),x))',
    //156
    'f(sqrt(x^2+a),1/2*(x*sqrt(x^2+a)+a*log(x+sqrt(x^2+a))))',
    //157
    'f(1/sqrt(x^2+a),log(x+sqrt(x^2+a)))',
    //158
    'f(1/x*1/sqrt(x^2+a),arctan(sqrt(x^2+a)/sqrt(-a))/sqrt(-a),a<0)',
    //159
    'f(1/x*1/sqrt(x^2+a),-1/sqrt(a)*log((sqrt(a)+sqrt(x^2+a))/x),a>0)',
    //160
    'f(sqrt(x^2+a)/x,sqrt(x^2+a)-sqrt(a)*log((sqrt(a)+sqrt(x^2+a))/x),a>0)',
    //161
    'f(sqrt(x^2+a)/x,sqrt(x^2+a)-sqrt(-a)*arctan(sqrt(x^2+a)/sqrt(-a)),a<0)',
    //162
    'f(x/sqrt(x^2+a),sqrt(x^2+a))',
    //163
    'f(x*sqrt(x^2+a),1/3*(x^2+a)^(3/2))',
    //164 need an unexpanded version?
    'f(sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/4*(x*(x^2+a^(1/3))^(3/2)+3/2*a^(1/3)*x*sqrt(x^2+a^(1/3))+3/2*a^(2/3)*log(x+sqrt(x^2+a^(1/3)))))',
    // match doesn't work for the following
    'f(sqrt(-a+x^6-3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/4*(x*(x^2-a^(1/3))^(3/2)-3/2*a^(1/3)*x*sqrt(x^2-a^(1/3))+3/2*a^(2/3)*log(x+sqrt(x^2-a^(1/3)))))',
    //165
    'f(1/sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),x/a^(1/3)/sqrt(x^2+a^(1/3)))',
    //166
    'f(x/sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),-1/sqrt(x^2+a^(1/3)))',
    //167
    'f(x*sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/5*(x^2+a^(1/3))^(5/2))',
    //168
    'f(x^2*sqrt(x^2+a),1/4*x*(x^2+a)^(3/2)-1/8*a*x*sqrt(x^2+a)-1/8*a^2*log(x+sqrt(x^2+a)))',
    //169
    'f(x^3*sqrt(x^2+a),(1/5*x^2-2/15*a)*(x^2+a)^(3/2),and(number(a>0),a>0))',
    //170
    'f(x^3*sqrt(x^2+a),(x^2+a)^(5/2)/5-a*(x^2+a)^(3/2)/3,and(number(a<0),a<0))',
    //171
    'f(x^2/sqrt(x^2+a),1/2*x*sqrt(x^2+a)-1/2*a*log(x+sqrt(x^2+a)))',
    //172
    'f(x^3/sqrt(x^2+a),1/3*(x^2+a)^(3/2)-a*sqrt(x^2+a))',
    //173
    'f(1/x^2*1/sqrt(x^2+a),-sqrt(x^2+a)/a/x)',
    //174
    'f(1/x^3*1/sqrt(x^2+a),-1/2*sqrt(x^2+a)/a/x^2+1/2*log((sqrt(a)+sqrt(x^2+a))/x)/a^(3/2),a>0)',
    //175
    'f(1/x^3*1/sqrt(x^2-a),1/2*sqrt(x^2-a)/a/x^2+1/2*1/(a^(3/2))*arctan(sqrt(x^2-a)/a^(1/2)),a>0)',
    //176+
    'f(x^2*sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/6*x*(x^2+a^(1/3))^(5/2)-1/24*a^(1/3)*x*(x^2+a^(1/3))^(3/2)-1/16*a^(2/3)*x*sqrt(x^2+a^(1/3))-1/16*a*log(x+sqrt(x^2+a^(1/3))),a>0)',
    //176-
    'f(x^2*sqrt(-a-3*a^(1/3)*x^4+3*a^(2/3)*x^2+x^6),1/6*x*(x^2-a^(1/3))^(5/2)+1/24*a^(1/3)*x*(x^2-a^(1/3))^(3/2)-1/16*a^(2/3)*x*sqrt(x^2-a^(1/3))+1/16*a*log(x+sqrt(x^2-a^(1/3))),a>0)',
    //177+
    'f(x^3*sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/7*(x^2+a^(1/3))^(7/2)-1/5*a^(1/3)*(x^2+a^(1/3))^(5/2),a>0)',
    //177-
    'f(x^3*sqrt(-a-3*a^(1/3)*x^4+3*a^(2/3)*x^2+x^6),1/7*(x^2-a^(1/3))^(7/2)+1/5*a^(1/3)*(x^2-a^(1/3))^(5/2),a>0)',
    //196
    'f(1/(x-a)/sqrt(x^2-a^2),-sqrt(x^2-a^2)/a/(x-a))',
    //197
    'f(1/(x+a)/sqrt(x^2-a^2),sqrt(x^2-a^2)/a/(x+a))',
    //200+
    'f(sqrt(a-x^2),1/2*(x*sqrt(a-x^2)+a*arcsin(x/sqrt(abs(a)))))',
    //201    (seems to be handled somewhere else)
    //202: abs(x), like the other logs, is real for x < 0 as well
    'f(1/x*1/sqrt(a-x^2),-1/sqrt(a)*log((sqrt(a)+sqrt(a-x^2))/abs(x)),a>0)',
    //203
    'f(sqrt(a-x^2)/x,sqrt(a-x^2)-sqrt(a)*log((sqrt(a)+sqrt(a-x^2))/abs(x)),a>0)',
    //204
    'f(x/sqrt(a-x^2),-sqrt(a-x^2))',
    //205
    'f(x*sqrt(a-x^2),-1/3*(a-x^2)^(3/2))',
    //210
    'f(x^2*sqrt(a-x^2),-x/4*(a-x^2)^(3/2)+1/8*a*(x*sqrt(a-x^2)+a*arcsin(x/sqrt(a))),a>0)',
    //211
    'f(x^3*sqrt(a-x^2),(-1/5*x^2-2/15*a)*(a-x^2)^(3/2),a>0)',
    //214
    'f(x^2/sqrt(a-x^2),-x/2*sqrt(a-x^2)+a/2*arcsin(x/sqrt(a)),a>0)',
    //215
    'f(1/x^2*1/sqrt(a-x^2),-sqrt(a-x^2)/a/x,a>0)',
    //216
    'f(sqrt(a-x^2)/x^2,-sqrt(a-x^2)/x-arcsin(x/sqrt(a)),a>0)',
    //217
    'f(sqrt(a-x^2)/x^3,-1/2*sqrt(a-x^2)/x^2+1/2*log((sqrt(a)+sqrt(a-x^2))/abs(x))/sqrt(a),a>0)',
    //218
    'f(sqrt(a-x^2)/x^4,-1/3*(a-x^2)^(3/2)/a/x^3,a>0)',
    // 273
    'f(sqrt(a*x^2+b),x*sqrt(a*x^2+b)/2+b*log(x*sqrt(a)+sqrt(a*x^2+b))/2/sqrt(a),and(number(a>0),a>0))',
    // 274
    'f(sqrt(a*x^2+b),x*sqrt(a*x^2+b)/2+b*arcsin(x*sqrt(-a/b))/2/sqrt(-a),and(number(a<0),a<0))',
    // a*x^2+b under a root: log or arcsin by the sign of a, which must be known
    'f(1/sqrt(a*x^2+b),log(x*sqrt(a)+sqrt(a*x^2+b))/sqrt(a),and(number(a>0),a>0))',
    'f(1/sqrt(a*x^2+b),arcsin(x*sqrt(-a/b))/sqrt(-a),and(number(a<0),a<0))',
    'f(x/sqrt(a*x^2+b),sqrt(a*x^2+b)/a)',
    'f(x*sqrt(a*x^2+b),(a*x^2+b)^(3/2)/(3*a))',
    'f(1/(a*x^2+b)^(3/2),x/(b*sqrt(a*x^2+b)))',
    'f(x/(a*x^2+b)^(3/2),-1/(a*sqrt(a*x^2+b)))',
    // 290
    'f(sin(a*x),-cos(a*x)/a)',
    // 291
    'f(cos(a*x),sin(a*x)/a)',
    // 292
    'f(tan(a*x),-log(cos(a*x))/a)',
    // 293
    'f(1/tan(a*x),log(sin(a*x))/a)',
    // 294
    'f(1/cos(a*x),log(tan(pi/4+a*x/2))/a)',
    // 295
    'f(1/sin(a*x),log(tan(a*x/2))/a)',
    // 296
    'f(sin(a*x)^2,x/2-sin(2*a*x)/(4*a))',
    // 297
    'f(sin(a*x)^3,-cos(a*x)*(sin(a*x)^2+2)/(3*a))',
    // 298
    'f(sin(a*x)^4,3/8*x-sin(2*a*x)/(4*a)+sin(4*a*x)/(32*a))',
    // 302
    'f(cos(a*x)^2,x/2+sin(2*a*x)/(4*a))',
    // 303
    'f(cos(a*x)^3,sin(a*x)*(cos(a*x)^2+2)/(3*a))',
    // 304
    'f(cos(a*x)^4,3/8*x+sin(2*a*x)/(4*a)+sin(4*a*x)/(32*a))',
    // 308
    'f(1/sin(a*x)^2,-1/(a*tan(a*x)))',
    // 312
    'f(1/cos(a*x)^2,tan(a*x)/a)',
    // 318
    'f(sin(a*x)*cos(a*x),sin(a*x)^2/(2*a))',
    // 320
    'f(sin(a*x)^2*cos(a*x)^2,-sin(4*a*x)/(32*a)+x/8)',
    // 326
    'f(sin(a*x)/cos(a*x)^2,1/(a*cos(a*x)))',
    // 327
    'f(sin(a*x)^2/cos(a*x),(log(tan(pi/4+a*x/2))-sin(a*x))/a)',
    // 328
    'f(cos(a*x)/sin(a*x)^2,-1/(a*sin(a*x)))',
    // 329
    'f(1/(sin(a*x)*cos(a*x)),log(tan(a*x))/a)',
    // 330
    'f(1/(sin(a*x)*cos(a*x)^2),(1/cos(a*x)+log(tan(a*x/2)))/a)',
    // 331
    'f(1/(sin(a*x)^2*cos(a*x)),(log(tan(pi/4+a*x/2))-1/sin(a*x))/a)',
    // 333
    'f(1/(sin(a*x)^2*cos(a*x)^2),-2/(a*tan(2*a*x)))',
    // 335
    'f(sin(a+b*x),-cos(a+b*x)/b)',
    // 336
    'f(cos(a+b*x),sin(a+b*x)/b)',
    // 337+ (with the addition of b)
    'f(1/(b+b*sin(a*x)),-tan(pi/4-a*x/2)/a/b)',
    // 337- (with the addition of b)
    'f(1/(b-b*sin(a*x)),tan(pi/4+a*x/2)/a/b)',
    // 338 (with the addition of b)
    'f(1/(b+b*cos(a*x)),tan(a*x/2)/a/b)',
    // 339 (with the addition of b)
    'f(1/(b-b*cos(a*x)),-1/tan(a*x/2)/a/b)',
    // 340
    'f(1/(a+b*sin(x)),1/sqrt(b^2-a^2)*log((a*tan(x/2)+b-sqrt(b^2-a^2))/(a*tan(x/2)+b+sqrt(b^2-a^2))),b^2-a^2)',
    // 341
    'f(1/(a+b*cos(x)),1/sqrt(b^2-a^2)*log((sqrt(b^2-a^2)*tan(x/2)+a+b)/(sqrt(b^2-a^2)*tan(x/2)-a-b)),b^2-a^2)',
    // 389
    'f(x*sin(a*x),sin(a*x)/a^2-x*cos(a*x)/a)',
    // 390
    'f(x^2*sin(a*x),2*x*sin(a*x)/a^2-(a^2*x^2-2)*cos(a*x)/a^3)',
    // 393
    'f(x*cos(a*x),cos(a*x)/a^2+x*sin(a*x)/a)',
    // 394
    'f(x^2*cos(a*x),2*x*cos(a*x)/a^2+(a^2*x^2-2)*sin(a*x)/a^3)',
    // 441
    'f(arcsin(a*x),x*arcsin(a*x)+sqrt(1-a^2*x^2)/a)',
    // 442
    'f(arccos(a*x),x*arccos(a*x)-sqrt(1-a^2*x^2)/a)',
    // 443
    'f(arctan(a*x),x*arctan(a*x)-1/2*log(1+a^2*x^2)/a)',
    // 485 (with addition of a)
    // however commenting out since it's a duplicate of 14
    // "f(log(a*x),x*log(a*x)-x)",
    // 486 (with addition of a)
    'f(x*log(a*x),x^2*log(a*x)/2-x^2/4)',
    // 487 (with addition of a)
    'f(x^2*log(a*x),x^3*log(a*x)/3-1/9*x^3)',
    // 489
    'f(log(x)^2,x*log(x)^2-2*x*log(x)+2*x)',
    // 493 (with addition of a)
    'f(1/x*1/(a+log(x)),log(a+log(x)))',
    // log(a*x) no longer splits into log(a)+log(x) without a sign
    'f(1/x*1/log(a*x),log(log(a*x)))',
    // 499
    'f(log(a*x+b),(a*x+b)*log(a*x+b)/a-x)',
    // 500
    'f(log(a*x+b)/x^2,a/b*log(x)-(a*x+b)*log(a*x+b)/b/x)',
    // 554
    'f(sinh(x),cosh(x))',
    // 555
    'f(cosh(x),sinh(x))',
    // 556
    'f(tanh(x),log(cosh(x)))',
    // 560
    'f(x*sinh(x),x*cosh(x)-sinh(x))',
    // 562
    'f(x*cosh(x),x*sinh(x)-cosh(x))',
    // 566
    'f(sinh(x)^2,sinh(2*x)/4-x/2)',
    // 569
    'f(tanh(x)^2,x-tanh(x))',
    // 572
    'f(cosh(x)^2,sinh(2*x)/4+x/2)',
    // ?
    'f(x^3*exp(a*x^2),exp(a*x^2)*(x^2/a-1/(a^2))/2)',
    // ?
    'f(x^3*exp(a*x^2+b),exp(a*x^2)*exp(b)*(x^2/a-1/(a^2))/2)',
    // ?
    'f(exp(a*x^2),-i*sqrt(pi)*erf(i*sqrt(a)*x)/sqrt(a)/2)',
    // ?
    'f(erf(a*x),x*erf(a*x)+exp(-a^2*x^2)/a/sqrt(pi))',
    // these are needed for the surface integral in the manual
    'f(x^2*(1-x^2)^(3/2),(x*sqrt(1-x^2)*(-8*x^4+14*x^2-3)+3*arcsin(x))/48)',
    'f(x^2*(1-x^2)^(5/2),(x*sqrt(1-x^2)*(48*x^6-136*x^4+118*x^2-15)+15*arcsin(x))/384)',
    'f(x^4*(1-x^2)^(3/2),(-x*sqrt(1-x^2)*(16*x^6-24*x^4+2*x^2+3)+3*arcsin(x))/128)',
    'f(x*exp(a*x),exp(a*x)*(a*x-1)/(a^2))',
    'f(x*exp(a*x+b),exp(a*x+b)*(a*x-1)/(a^2))',
    'f(x^2*exp(a*x),exp(a*x)*(a^2*x^2-2*a*x+2)/(a^3))',
    'f(x^2*exp(a*x+b),exp(a*x+b)*(a^2*x^2-2*a*x+2)/(a^3))',
    'f(x^3*exp(a*x),exp(a*x)*x^3/a-3/a*integral(x^2*exp(a*x),x))',
    'f(x^3*exp(a*x+b),exp(a*x+b)*x^3/a-3/a*integral(x^2*exp(a*x+b),x))',
];
function Eval_integral(p1) {
    return at_1.evalAtValue(p1, (p) => float_1.evalExactly(evalIntegral, p));
}
exports.Eval_integral = Eval_integral;
function evalIntegral(p1) {
    misc_1.checkArgCount(p1, 1, Infinity);
    let n = 0;
    // evaluate 1st arg to get function F
    let F = eval_1.Eval(defs_1.cadr(p1));
    if (decimals_1.hasDouble(F)) {
        // out of a variable, a=0.5
        return float_1.evalExactly(evalIntegral, list_1.makeList(defs_1.car(p1), F, ...p1.tail().slice(1)));
    }
    p1 = defs_1.cdr(p1);
    // evaluate 2nd arg and then...
    // example    result of 2nd arg  what to do
    //
    // integral(f)    nil      guess X, N = nil
    // integral(f,2)  2      guess X, N = 2
    // integral(f,x)  x      X = x, N = nil
    // integral(f,x,2)  x      X = x, N = 2
    // integral(f,x,y)  x      X = x, N = y
    p1 = defs_1.cdr(p1);
    const p2 = eval_1.Eval(defs_1.car(p1));
    let N, X;
    if (p2 === symbol_1.symbol(defs_1.NIL)) {
        X = guess_1.guess(F);
        N = symbol_1.symbol(defs_1.NIL);
    }
    else if (defs_1.isNumericAtom(p2)) {
        X = guess_1.guess(F);
        N = p2;
    }
    else {
        X = p2;
        p1 = defs_1.cdr(p1);
        N = eval_1.Eval(defs_1.car(p1));
    }
    while (true) {
        // N might be a symbol instead of a number
        if (defs_1.isNumericAtom(N)) {
            n = bignum_1.nativeInt(N);
            if (isNaN(n)) {
                run_1.stop('nth integral: check n');
            }
        }
        else {
            n = 1;
        }
        let temp = F;
        if (n >= 0) {
            for (let i = 0; i < n; i++) {
                // with log already in the integrand it isn't real for u < 0 anyway
                const I = integral(temp, X);
                if (integral_heuristic_1.isFinalForm(I)) {
                    temp = I; // real logs already, rewriting would expand it
                    continue;
                }
                const G = withoutConstant(I, X);
                temp = find_1.Find(temp, symbol_1.symbol(defs_1.LOG)) ? G : integral_heuristic_1.realRootLogs(realLogs(G, X), X);
            }
        }
        else {
            n = -n;
            for (let i = 0; i < n; i++) {
                temp = derivative_1.derivative(temp, X);
            }
        }
        F = temp;
        // if N is nil then arglist is exhausted
        if (N === symbol_1.symbol(defs_1.NIL)) {
            break;
        }
        // otherwise...
        // N    arg1    what to do
        //
        // number  nil    break
        // number  number    N = arg1, continue
        // number  symbol    X = arg1, N = arg2, continue
        //
        // symbol  nil    X = N, N = nil, continue
        // symbol  number    X = N, N = arg1, continue
        // symbol  symbol    X = N, N = arg1, continue
        if (defs_1.isNumericAtom(N)) {
            p1 = defs_1.cdr(p1);
            N = eval_1.Eval(defs_1.car(p1));
            if (N === symbol_1.symbol(defs_1.NIL)) {
                break; // arglist exhausted
            }
            if (!defs_1.isNumericAtom(N)) {
                X = N;
                p1 = defs_1.cdr(p1);
                N = eval_1.Eval(defs_1.car(p1));
            }
        }
        else {
            X = N;
            p1 = defs_1.cdr(p1);
            N = eval_1.Eval(defs_1.car(p1));
        }
    }
    return F;
}
// simplify can leave a number behind (1/(2*cos(x)^2)-1/2 for tan(x)^2/2), the
// logs a log(2)/7^(1/2): constants of integration
function withoutConstant(F, X) {
    return defs_1.isadd(F)
        ? F.tail()
            .filter((t) => find_1.Find(t, X) || !defs_1.isdouble(float_1.zzfloat(t)))
            .reduce(add_1.add, defs_1.Constants.zero)
        : F;
}
// A term c*log(u) with c free of X and u real (not known positive) becomes
// c*log(abs(u)): d/dX log|u| = u'/u as well, so it is still an
// antiderivative, and the real one where u < 0. Only such terms: in
// x*log(x) the log can't change.
function realLogs(F, X) {
    const terms = defs_1.isadd(F) ? F.tail() : [F];
    return terms.reduce((acc, t) => add_1.add(acc, realLogTerm(t, X)), defs_1.Constants.zero);
}
exports.realLogs = realLogs;
function realLogTerm(t, X) {
    const factors = defs_1.ismultiply(t) ? t.tail() : [t];
    const withX = factors.filter((f) => find_1.Find(f, X));
    const log = withX[0];
    if (withX.length !== 1 || defs_1.car(log) !== symbol_1.symbol(defs_1.LOG)) {
        return t;
    }
    const u = defs_1.cadr(log);
    if (assume_1.isReal(u) !== true || assume_1.isPositive(u)) {
        return t;
    }
    const c = factors.filter((f) => f !== log).reduce(multiply_1.multiply, defs_1.Constants.one);
    return multiply_1.multiply(c, log_1.logarithm(abs_1.abs(u)));
}
function integral(F, X, depth = 0) {
    const q = quantity_1.mapQuantity(F, (magnitude) => integral(magnitude, X, depth));
    if (q) {
        return q;
    }
    F = mod_1.modAsFloor(F, X);
    // max(x,1) as cases where the break points are numbers, else with abs
    if (piecewise_1.hasExtremum(F, X) && !piecewise_1.hasPiecewise(F)) {
        return piecewise_1.piecewiseIntegral(piecewise_1.extremaAsCases(F, X), X) || integral(piecewise_1.extremaAsAbs(F, X), X, depth);
    }
    // the continuous antiderivative, or unevaluated (no Stop) when the break
    // points are not known
    if (piecewise_1.hasPiecewise(F)) {
        return piecewise_1.piecewiseIntegral(F, X) || list_1.makeList(symbol_1.symbol(defs_1.INTEGRAL), F, X);
    }
    // nothing below knows that floor(x) jumps
    if (fourier_1.steps(F, X).length) {
        const I = integral_steps_1.stepIntegral(F, X, depth);
        if (I || !defs_1.isadd(F)) {
            return I || kinkIntegral(F, X, depth) || openOrStop(F, X, depth);
        }
    }
    const real = integral_heuristic_1.realTrigReciprocal(F, X, depth);
    if (real !== undefined) {
        return real;
    }
    // (x^2+1)/(x^3+x+1) as a whole: term by term repeats the Cardano root
    const cubic = defs_1.isadd(F) && !is_1.ispolyexpandedform(F, X)
        ? integral_heuristic_1.cubicDenominator(F, X) || integral_heuristic_1.biquadraticDenominator(F, X, depth)
        : undefined;
    if (cubic !== undefined) {
        return cubic;
    }
    let integ;
    if (defs_1.isadd(F)) {
        try {
            integ = integral_of_sum(F, X, depth);
            if (integral_heuristic_1.isFinalForm(integ)) {
                return integ; // simplify would need seconds for long sums of roots
            }
        }
        catch (e) {
            const P = productRule(F, X, depth);
            if (P === undefined) {
                throw e;
            }
            integ = P;
        }
    }
    else if (defs_1.ismultiply(F)) {
        integ = integral_of_product(F, X);
    }
    else {
        integ = integral_of_form(F, X);
    }
    if (find_1.Find(integ, symbol_1.symbol(defs_1.INTEGRAL))) {
        const open = depth === 0 ? integralOfUnknown(F, X, integ) : undefined;
        if (open !== undefined) {
            return open;
        }
        // a rational function the table does not cover: integrate its partial
        // fractions term by term
        if (isrationalfunction(F, X)) {
            const B = integral_algebraic_1.binomialDenominator(F, X);
            if (B !== undefined) {
                return B;
            }
            const G = expand_1.apart(F, X);
            if (!misc_1.equal(G, F)) {
                return integral(G, X, depth);
            }
        }
        const H = integral_heuristic_1.heuristicIntegral(F, X, depth);
        if (H === undefined) {
            const I = integral_steps_1.waveIntegral(F, X, depth) || kinkIntegral(F, X, depth);
            if (I) {
                return I;
            }
            return openOrStop(F, X, depth);
        }
        if (integral_heuristic_1.isFinalForm(H)) {
            return H;
        }
        integ = H;
    }
    // polish then normalize
    return eval_1.Eval(simplify_1.simplify(integ));
}
exports.integral = integral;
// abs and sgn that nothing else can handle, at the top only: the function of
// abs(g) with one formula, or the cases between the kinks
function kinkIntegral(F, X, depth) {
    if (depth > 0 || (!find_1.Find(F, symbol_1.symbol(defs_1.ABS)) && !find_1.Find(F, symbol_1.symbol(defs_1.SGN)))) {
        return undefined;
    }
    try {
        return integral_heuristic_1.ofAbsLinear(F, X, depth) || piecewise_1.casesIntegral(F, X);
    }
    catch (e) {
        run_1.check_esc_flag();
        return undefined;
    }
}
// no antiderivative found
function openOrStop(F, X, depth) {
    if (depth === 0 && hasUnknownFunction(F, X)) {
        const [c, G] = defs_1.ismultiply(F) ? partition_1.partition(F, X) : [defs_1.Constants.one, F];
        return multiply_1.multiply(c, list_1.makeList(symbol_1.symbol(defs_1.INTEGRAL), G, X));
    }
    return run_1.stop('integral: sorry, could not find a solution');
}
// f(x) with f neither a builtin nor defined, somewhere in F and dependent on
// X: its integral stays integral(f(x),x). Only at the top (depth 0), since
// for the heuristics such a part means that their way leads nowhere.
function hasUnknownFunction(F, X) {
    if (!defs_1.iscons(F) || !find_1.Find(F, X)) {
        return false;
    }
    const f = defs_1.car(F);
    return ((defs_1.issymbol(f) &&
        symbol_1.is_usr_symbol(f) &&
        symbol_1.get_binding(f) === f &&
        f !== symbol_1.symbol(defs_1.SYMBOL_D) &&
        !soft_builtins_1.softBuiltin(f.printname)) ||
        F.tail().some((p) => hasUnknownFunction(p, X)));
}
exports.hasUnknownFunction = hasUnknownFunction;
// a sum integrated term by term, with unevaluated integrals in it: the
// product rule may do better, otherwise it is the answer
function integralOfUnknown(F, X, integ) {
    if (!defs_1.isadd(F) || !hasUnknownFunction(F, X)) {
        return undefined;
    }
    try {
        return productRule(F, X, 0) || integ;
    }
    catch (e) {
        return integ;
    }
}
// f'*g+f*g' = (f*g)': a term with a factor d(B,X) proposes the product P
// with B in its place; P is taken when F-P' has fewer terms than F
function productRule(F, X, depth) {
    const terms = defs_1.isadd(F) ? F.tail() : [F];
    for (const term of terms) {
        const factors = defs_1.ismultiply(term) ? term.tail() : [term];
        const D = factors.find((f) => defs_1.car(f) === symbol_1.symbol(defs_1.DERIVATIVE) && misc_1.equal(defs_1.caddr(f), X));
        if (!D) {
            continue;
        }
        const P = factors.reduce((acc, f) => multiply_1.multiply(acc, f === D ? defs_1.cadr(D) : f), defs_1.Constants.one);
        const rest = eval_1.Eval(add_1.add(F, multiply_1.multiply(defs_1.Constants.negOne, derivative_1.derivative(P, X))));
        if ((defs_1.isadd(rest) ? rest.tail().length : 1) < terms.length) {
            return add_1.add(P, integral(rest, X, depth + 1));
        }
    }
    return undefined;
}
function isrationalfunction(F, X) {
    const ispoly = (p) => !find_1.Find(p, X) || is_1.ispolyfactoredorexpandedform(p, X);
    return ispoly(numerator_1.numerator(F)) && ispoly(denominator_1.denominator(F));
}
function integral_of_sum(F, X, depth) {
    const parts = F.tail().map((t) => integral(t, X, depth));
    const isFinal = depth === 0 && parts.some(integral_heuristic_1.isFinalForm);
    const sum = parts
        .map((p) => (isFinal && !integral_heuristic_1.isFinalForm(p) ? realLogs(p, X) : p))
        .reduce(add_1.add, defs_1.Constants.zero);
    return isFinal ? integral_heuristic_1.finished(sum) : sum;
}
function integral_of_product(F, X) {
    const [constantExpr, variableExpr] = partition_1.partition(F, X);
    return multiply_1.multiply(constantExpr, integral_of_form(variableExpr, X)); // multiply constant part
}
function integral_of_form(F, X) {
    const hc = italu_hashcode(F, X).toFixed(6);
    const tab = hashed_itab[hc];
    if (!tab) {
        return list_1.makeList(symbol_1.symbol(defs_1.INTEGRAL), F, X);
    }
    const [p3, _] = transform_1.transform(F, X, tab, false);
    if (p3 === symbol_1.symbol(defs_1.NIL)) {
        return list_1.makeList(symbol_1.symbol(defs_1.INTEGRAL), F, X);
    }
    return p3;
}
// Implementation of hash codes based on ITALU (An Integral Table Look-Up)
// https://ntrs.nasa.gov/archive/nasa/casi.ntrs.nasa.gov/19680004891.pdf
// see Appendix A, page 153
// The first two values are from the ITALU paper.
// The others are just arbitrary constants.
const hashcode_values = {
    'x': 0.95532,
    'constexp': 1.43762,
    'constant': 1.14416593629414332,
    'constbase': 1.20364122304218824,
    'sin': 1.73305482518303221,
    'arcsin': 1.6483368529465804,
    'cos': 1.058672123686340116,
    'arccos': 1.8405225918106694,
    'tan': 1.12249437762925064,
    'arctan': 1.1297397925394962,
    'sinh': 1.8176164926060078,
    'cosh': 1.9404934661708022,
    'tanh': 1.6421307715103121,
    'log': 1.47744370135492387,
    'erf': 1.0825269225702916,
};
function italu_hashcode(u, x) {
    if (defs_1.issymbol(u)) {
        if (misc_1.equal(u, x)) {
            return hashcode_values.x;
        }
        else {
            return hashcode_values.constant;
        }
    }
    else if (defs_1.iscons(u)) {
        const sym = defs_1.car(u);
        switch (defs_1.issymbol(sym) && sym.printname) {
            case defs_1.ADD:
                return hash_addition(defs_1.cdr(u), x);
            case defs_1.MULTIPLY:
                return hash_multiplication(defs_1.cdr(u), x);
            case defs_1.POWER:
                return hash_power(defs_1.cadr(u), defs_1.caddr(u), x);
            case defs_1.EXP:
                return hash_power(symbol_1.symbol(defs_1.E), defs_1.cadr(u), x);
            case defs_1.SQRT:
                var half = bignum_1.double(0.5);
                return hash_power(defs_1.cadr(u), half, x);
            default:
                return hash_function(u, x);
        }
    }
    return hashcode_values.constant;
}
function hash_function(u, x) {
    if (!find_1.Find(defs_1.cadr(u), x)) {
        return hashcode_values.constant;
    }
    const name = defs_1.car(u);
    const arg_hash = italu_hashcode(defs_1.cadr(u), x);
    const base = hashcode_values[name.printname];
    if (!base) {
        return NaN; // no table entry has this function, integral() stops
    }
    return Math.pow(base, arg_hash);
}
function hash_addition(terms, x) {
    const term_set = {};
    while (defs_1.iscons(terms)) {
        const term = defs_1.car(terms);
        terms = defs_1.cdr(terms);
        let term_hash = 0;
        if (find_1.Find(term, x)) {
            term_hash = italu_hashcode(term, x);
        }
        else {
            // The original algorithm would skip this,
            // but recording that it was present helps
            // prevent collisions.
            term_hash = hashcode_values.constant;
        }
        term_set[term_hash.toFixed(6)] = true;
    }
    let sum = 0;
    for (let k of Object.keys(term_set || {})) {
        const v = term_set[k];
        sum = sum + Number(k);
    }
    return sum;
}
function hash_multiplication(terms, x) {
    let product = 1;
    if (defs_1.iscons(terms)) {
        [...terms].forEach((term) => {
            if (find_1.Find(term, x)) {
                product = product * italu_hashcode(term, x);
            }
        });
    }
    return product;
}
function hash_power(base, power, x) {
    let base_hash = hashcode_values.constant;
    let exp_hash = hashcode_values.constexp;
    if (find_1.Find(base, x)) {
        base_hash = italu_hashcode(base, x);
    }
    if (find_1.Find(power, x)) {
        exp_hash = italu_hashcode(power, x);
    }
    else {
        // constant to constant = constant
        if (base_hash === hashcode_values.constant) {
            return hashcode_values.constant;
        }
        if (is_1.isminusone(power)) {
            exp_hash = -1;
        }
        else if (is_1.isoneovertwo(power)) {
            exp_hash = 0.5;
        }
        else if (is_1.isminusoneovertwo(power)) {
            exp_hash = -0.5;
        }
        else if (is_1.equalq(power, 2, 1)) {
            exp_hash = 2;
        }
        else if (is_1.equalq(power, -2, 1)) {
            exp_hash = -2;
        }
    }
    return Math.pow(base_hash, exp_hash);
}
function make_hashed_itab() {
    const tab = {};
    for (let s of Array.from(itab)) {
        const f = scan_1.scan_meta(s);
        const u = defs_1.cadr(f);
        const h = italu_hashcode(u, symbol_1.symbol(defs_1.METAX));
        const key = h.toFixed(6);
        if (!tab[key]) {
            tab[key] = [];
        }
        tab[key].push(s);
    }
    console.log(`hashed_itab = ${JSON.stringify(tab, null, 2)}`);
    return tab;
}
exports.make_hashed_itab = make_hashed_itab;
// pre-calculated hashed integral table.
// in case the integral table is changed, use this
//   Algebrite.make_hashed_itab()
// and copy the resulting JSON in here.
var hashed_itab = {
    '1.144166': ['f(a,a*x)'],
    '1.046770': [
        'f(1/x,log(-x),and(number(x<0),x<0))',
        'f(1/x,log(x))',
    ],
    '0.936400': ['f(x^a,x^(a+1)/(a+1))'],
    '1.095727': ['f(x^(-2),-x^(-1))'],
    '1.023118': ['f(x^(-1/2),2*x^(1/2))'],
    '0.977405': ['f(x^(1/2),2/3*x^(3/2))'],
    '0.955320': ['f(x,x^2/2)'],
    '0.912636': ['f(x^2,x^3/3)'],
    '1.137302': [
        'f(exp(a*x),1/a*exp(a*x))',
        'f(a^x,a^x/log(a),a>0)',
    ],
    '1.326774': ['f(exp(a*x+b),1/a*exp(a*x+b))'],
    '1.080259': ['f(x*exp(a*x^2),exp(a*x^2)/(2*a))'],
    '1.260228': ['f(x*exp(a*x^2+b),exp(a*x^2+b)/(2*a))'],
    '1.451902': ['f(log(a*x),x*log(a*x)-x)'],
    '0.486192': [
        'f(1/(a+x^2),1/sqrt(a)*arctan(x/sqrt(a)),a>0)',
        'f(1/(a-x^2),1/sqrt(a)*arctanh(x/sqrt(a)),a>0)',
        'f(1/(a+b*x^2),1/sqrt(a*b)*arctan(x*sqrt(a*b)/a),a*b>0)',
        'f(1/(a+b*x^2),1/(2*sqrt(-a*b))*log((a+x*sqrt(-a*b))/(a-x*sqrt(-a*b))),a*b<0)',
    ],
    '0.697274': [
        'f(1/sqrt(a-x^2),arcsin(x/(sqrt(a))),a>0)',
        'f(1/sqrt(a-x^2),-i*log(x+sqrt(x^2-a)),a<0)',
        'f(1/sqrt(a+x^2),log(x+sqrt(a+x^2)))',
        'f(1/sqrt(x^2+a),log(x+sqrt(x^2+a)))',
        'f(1/sqrt(a*x^2+b),log(x*sqrt(a)+sqrt(a*x^2+b))/sqrt(a),and(number(a>0),a>0))',
        'f(1/sqrt(a*x^2+b),arcsin(x*sqrt(-a/b))/sqrt(-a),and(number(a<0),a<0))',
    ],
    '0.476307': ['f(1/(a+b*x),1/b*log(a+b*x))'],
    '0.226868': ['f(1/(a+b*x)^2,-1/(b*(a+b*x)))'],
    '2.904531': ['f(1/(a+b*x)^3,-1/(2*b)*1/(a+b*x)^2)'],
    '0.455026': ['f(x/(a+b*x),x/b-a*log(a+b*x)/b/b)'],
    '0.216732': ['f(x/(a+b*x)^2,1/b^2*(log(a+b*x)+a/(a+b*x)))'],
    '0.434695': [
        'f(x^2/(a+b*x),x^2/(2*b)-a*x/b^2+a^2*log(a+b*x)/b^3)',
    ],
    '0.207048': ['f(x^2/(a+b*x)^2,1/b^3*(a+b*x-2*a*log(a+b*x)-a^2/(a+b*x)))'],
    '2.650781': [
        'f(x^2/(a+b*x)^3,1/b^3*(log(a+b*x)+2*a/(a+b*x)-1/2*a^2/(a+b*x)^2))',
    ],
    '0.498584': ['f(1/x*1/(a+b*x),-1/a*log((a+b*x)/x))'],
    '0.237479': ['f(1/x*1/(a+b*x)^2,1/a*1/(a+b*x)-1/a^2*log((a+b*x)/x))'],
    '3.040375': [
        'f(1/x*1/(a+b*x)^3,1/a^3*(1/2*((2*a+b*x)/(a+b*x))^2+log(x/(a+b*x))))',
    ],
    '0.521902': ['f(1/x^2*1/(a+b*x),-1/(a*x)+b/a^2*log((a+b*x)/x))'],
    '0.446014': [
        'f(1/x^3*1/(a+b*x),(2*b*x-a)/(2*a^2*x^2)+b^2/a^3*log(x/(a+b*x)))',
    ],
    '0.248586': [
        'f(1/x^2*1/(a+b*x)^2,-(a+2*b*x)/(a^2*x*(a+b*x))+2*b/a^3*log((a+b*x)/x))',
    ],
    '0.464469': ['f(x/(a+b*x^2),1/2*1/b*log(a+b*x^2))'],
    '0.443716': ['f(x^2/(a+b*x^2),x/b-a/b*integral(1/(a+b*x^2),x))'],
    '0.236382': [
        'f(1/(a+b*x^2)^2,x/(2*a*(a+b*x^2))+1/2*1/a*integral(1/(a+b*x^2),x))',
    ],
    '0.508931': ['f(1/x*1/(a+b*x^2),1/2*1/a*log(x^2/(a+b*x^2)))'],
    '0.532733': ['f(1/x^2*1/(a+b*x^2),-1/(a*x)-b/a*integral(1/(a+b*x^2),x))'],
    '0.480638': [
        'f(1/(a+b*x^3),(a/b)^(1/3)/(3*a)*(log(x+(a/b)^(1/3))-1/2*log(x^2-(a/b)^(1/3)*x+(a/b)^(2/3))+sqrt(3)*arctan((2*x-(a/b)^(1/3))/((a/b)^(1/3)*sqrt(3)))),and(number(a*b>0),a*b>0))',
        'f(1/(a+b*x^3),-(-a/b)^(1/3)/(3*a)*(log(x-(-a/b)^(1/3))-1/2*log(x^2+(-a/b)^(1/3)*x+(-a/b)^(2/3))-sqrt(3)*arctan((2*x+(-a/b)^(1/3))/((-a/b)^(1/3)*sqrt(3)))),and(number(a*b<0),a*b<0))',
        'f(1/(a+b*x^3),1/3*1/a*(a/b)^(1/3)*(1/2*log(((a/b)^(1/3)+x)^3/(a+b*x^3))+sqrt(3)*arctan((2*x-(a/b)^(1/3))*(a/b)^(-1/3)/sqrt(3))))',
    ],
    '0.438648': ['f(x^2/(a+b*x^3),1/3*1/b*log(a+b*x^3))'],
    '0.459164': [
        'f(x/(a+b*x^4),1/2*sqrt(b/a)/b*arctan(x^2*sqrt(b/a)),a*b>0)',
        'f(x/(a+b*x^4),1/4*sqrt(-b/a)/b*log((x^2-sqrt(-a/b))/(x^2+sqrt(-a/b))),a*b<0)',
    ],
    '0.450070': ['f(x^3/(a+b*x^4),1/4*1/b*log(a+b*x^4))'],
    '1.448960': ['f(sqrt(a+b*x),2/3*1/b*(a+b*x)^(3/2))'],
    '1.384221': ['f(x*sqrt(a+b*x),-2*(2*a-3*b*x)*(a+b*x)^(3/2)/15/b^2)'],
    '1.322374': [
        'f(x^2*sqrt(a+b*x),2*(8*a^2-12*a*b*x+15*b^2*x^2)*(a+b*x)^(3/2)/105/b^3)',
    ],
    '1.516728': [
        'f(sqrt(a+b*x)/x,2*sqrt(a+b*x)+a*integral(1/x*1/sqrt(a+b*x),x))',
    ],
    '1.587665': [
        'f(sqrt(a+b*x)/x^2,-sqrt(a+b*x)/x+b/2*integral(1/x*1/sqrt(a+b*x),x))',
    ],
    '0.690150': ['f(1/sqrt(a+b*x),2*sqrt(a+b*x)/b)'],
    '0.659314': ['f(x/sqrt(a+b*x),-2/3*(2*a-b*x)*sqrt(a+b*x)/b^2)'],
    '0.629856': [
        'f(x^2/sqrt(a+b*x),2/15*(8*a^2-4*a*b*x+3*b^2*x^2)*sqrt(a+b*x)/b^3)',
    ],
    '0.722428': [
        'f(1/x*1/sqrt(a+b*x),1/sqrt(a)*log((sqrt(a+b*x)-sqrt(a))^2/abs(x)),a>0)',
        'f(1/x*1/sqrt(a+b*x),2/sqrt(-a)*arctan(sqrt(-(a+b*x)/a)),a<0)',
    ],
    '0.756216': [
        'f(1/x^2*1/sqrt(a+b*x),-sqrt(a+b*x)/a/x-1/2*b/a*integral(1/x*1/sqrt(a+b*x),x))',
    ],
    '1.434156': [
        'f(sqrt(x^2+a),1/2*(x*sqrt(x^2+a)+a*log(x+sqrt(x^2+a))))',
        'f(sqrt(a-x^2),1/2*(x*sqrt(a-x^2)+a*arcsin(x/sqrt(abs(a)))))',
        'f(sqrt(a*x^2+b),x*sqrt(a*x^2+b)/2+b*log(x*sqrt(a)+sqrt(a*x^2+b))/2/sqrt(a),and(number(a>0),a>0))',
        'f(sqrt(a*x^2+b),x*sqrt(a*x^2+b)/2+b*arcsin(x*sqrt(-a/b))/2/sqrt(-a),and(number(a<0),a<0))',
    ],
    '0.729886': [
        'f(1/x*1/sqrt(x^2+a),arctan(sqrt(x^2+a)/sqrt(-a))/sqrt(-a),a<0)',
        'f(1/x*1/sqrt(x^2+a),-1/sqrt(a)*log((sqrt(a)+sqrt(x^2+a))/x),a>0)',
        'f(1/x*1/sqrt(a-x^2),-1/sqrt(a)*log((sqrt(a)+sqrt(a-x^2))/abs(x)),a>0)',
    ],
    '1.501230': [
        'f(sqrt(x^2+a)/x,sqrt(x^2+a)-sqrt(a)*log((sqrt(a)+sqrt(x^2+a))/x),a>0)',
        'f(sqrt(x^2+a)/x,sqrt(x^2+a)-sqrt(-a)*arctan(sqrt(x^2+a)/sqrt(-a)),a<0)',
        'f(sqrt(a-x^2)/x,sqrt(a-x^2)-sqrt(a)*log((sqrt(a)+sqrt(a-x^2))/abs(x)),a>0)',
    ],
    '0.666120': [
        'f(x/sqrt(x^2+a),sqrt(x^2+a))',
        'f(x/sqrt(a-x^2),-sqrt(a-x^2))',
        'f(x/sqrt(a*x^2+b),sqrt(a*x^2+b)/a)',
    ],
    '1.370077': [
        'f(x*sqrt(x^2+a),1/3*(x^2+a)^(3/2))',
        'f(x*sqrt(a-x^2),-1/3*(a-x^2)^(3/2))',
        'f(x*sqrt(a*x^2+b),(a*x^2+b)^(3/2)/(3*a))',
    ],
    '1.730087': [
        'f(sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/4*(x*(x^2+a^(1/3))^(3/2)+3/2*a^(1/3)*x*sqrt(x^2+a^(1/3))+3/2*a^(2/3)*log(x+sqrt(x^2+a^(1/3)))))',
        'f(sqrt(-a+x^6-3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/4*(x*(x^2-a^(1/3))^(3/2)-3/2*a^(1/3)*x*sqrt(x^2-a^(1/3))+3/2*a^(2/3)*log(x+sqrt(x^2-a^(1/3)))))',
    ],
    '0.578006': [
        'f(1/sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),x/a^(1/3)/sqrt(x^2+a^(1/3)))',
    ],
    '0.552180': [
        'f(x/sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),-1/sqrt(x^2+a^(1/3)))',
    ],
    '1.652787': [
        'f(x*sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/5*(x^2+a^(1/3))^(5/2))',
    ],
    '1.308862': [
        'f(x^2*sqrt(x^2+a),1/4*x*(x^2+a)^(3/2)-1/8*a*x*sqrt(x^2+a)-1/8*a^2*log(x+sqrt(x^2+a)))',
        'f(x^2*sqrt(a-x^2),-x/4*(a-x^2)^(3/2)+1/8*a*(x*sqrt(a-x^2)+a*arcsin(x/sqrt(a))),a>0)',
    ],
    '1.342944': [
        'f(x^3*sqrt(x^2+a),(1/5*x^2-2/15*a)*(x^2+a)^(3/2),and(number(a>0),a>0))',
        'f(x^3*sqrt(x^2+a),(x^2+a)^(5/2)/5-a*(x^2+a)^(3/2)/3,and(number(a<0),a<0))',
        'f(x^3*sqrt(a-x^2),(-1/5*x^2-2/15*a)*(a-x^2)^(3/2),a>0)',
        'f(sqrt(a-x^2)/x^3,-1/2*sqrt(a-x^2)/x^2+1/2*log((sqrt(a)+sqrt(a-x^2))/abs(x))/sqrt(a),a>0)',
        'f(sqrt(a-x^2)/x^4,-1/3*(a-x^2)^(3/2)/a/x^3,a>0)',
    ],
    '0.636358': [
        'f(x^2/sqrt(x^2+a),1/2*x*sqrt(x^2+a)-1/2*a*log(x+sqrt(x^2+a)))',
        'f(x^2/sqrt(a-x^2),-x/2*sqrt(a-x^2)+a/2*arcsin(x/sqrt(a)),a>0)',
    ],
    '0.652928': [
        'f(x^3/sqrt(x^2+a),1/3*(x^2+a)^(3/2)-a*sqrt(x^2+a))',
        'f(1/x^3*1/sqrt(x^2+a),-1/2*sqrt(x^2+a)/a/x^2+1/2*log((sqrt(a)+sqrt(x^2+a))/x)/a^(3/2),a>0)',
        'f(1/x^3*1/sqrt(x^2-a),1/2*sqrt(x^2-a)/a/x^2+1/2*1/(a^(3/2))*arctan(sqrt(x^2-a)/a^(1/2)),a>0)',
    ],
    '0.764022': [
        'f(1/x^2*1/sqrt(x^2+a),-sqrt(x^2+a)/a/x)',
        'f(1/x^2*1/sqrt(a-x^2),-sqrt(a-x^2)/a/x,a>0)',
    ],
    '1.578940': [
        'f(x^2*sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/6*x*(x^2+a^(1/3))^(5/2)-1/24*a^(1/3)*x*(x^2+a^(1/3))^(3/2)-1/16*a^(2/3)*x*sqrt(x^2+a^(1/3))-1/16*a*log(x+sqrt(x^2+a^(1/3))),a>0)',
        'f(x^2*sqrt(-a-3*a^(1/3)*x^4+3*a^(2/3)*x^2+x^6),1/6*x*(x^2-a^(1/3))^(5/2)+1/24*a^(1/3)*x*(x^2-a^(1/3))^(3/2)-1/16*a^(2/3)*x*sqrt(x^2-a^(1/3))+1/16*a*log(x+sqrt(x^2-a^(1/3))),a>0)',
    ],
    '1.620055': [
        'f(x^3*sqrt(a+x^6+3*a^(1/3)*x^4+3*a^(2/3)*x^2),1/7*(x^2+a^(1/3))^(7/2)-1/5*a^(1/3)*(x^2+a^(1/3))^(5/2),a>0)',
        'f(x^3*sqrt(-a-3*a^(1/3)*x^4+3*a^(2/3)*x^2+x^6),1/7*(x^2-a^(1/3))^(7/2)+1/5*a^(1/3)*(x^2-a^(1/3))^(5/2),a>0)',
    ],
    '0.332117': [
        'f(1/(x-a)/sqrt(x^2-a^2),-sqrt(x^2-a^2)/a/(x-a))',
        'f(1/(x+a)/sqrt(x^2-a^2),sqrt(x^2-a^2)/a/(x+a))',
    ],
    '1.571443': [
        'f(sqrt(a-x^2)/x^2,-sqrt(a-x^2)/x-arcsin(x/sqrt(a)),a>0)',
    ],
    '1.690994': ['f(sin(a*x),-cos(a*x)/a)'],
    '1.055979': ['f(cos(a*x),sin(a*x)/a)'],
    '1.116714': ['f(tan(a*x),-log(cos(a*x))/a)'],
    '0.895484': ['f(1/tan(a*x),log(sin(a*x))/a)'],
    '0.946989': ['f(1/cos(a*x),log(tan(pi/4+a*x/2))/a)'],
    '0.591368': ['f(1/sin(a*x),log(tan(a*x/2))/a)'],
    '2.859462': ['f(sin(a*x)^2,x/2-sin(2*a*x)/(4*a))'],
    '2.128050': [
        'f(sin(a*x)^3,-cos(a*x)*(sin(a*x)^2+2)/(3*a))',
        'f(sin(a*x)^4,3/8*x-sin(2*a*x)/(4*a)+sin(4*a*x)/(32*a))',
    ],
    '1.115091': ['f(cos(a*x)^2,x/2+sin(2*a*x)/(4*a))'],
    '1.081452': [
        'f(cos(a*x)^3,sin(a*x)*(cos(a*x)^2+2)/(3*a))',
        'f(cos(a*x)^4,3/8*x+sin(2*a*x)/(4*a)+sin(4*a*x)/(32*a))',
    ],
    '0.349716': ['f(1/sin(a*x)^2,-1/(a*tan(a*x)))'],
    '0.896788': ['f(1/cos(a*x)^2,tan(a*x)/a)'],
    '1.785654': ['f(sin(a*x)*cos(a*x),sin(a*x)^2/(2*a))'],
    '3.188560': ['f(sin(a*x)^2*cos(a*x)^2,-sin(4*a*x)/(32*a)+x/8)'],
    '1.516463': ['f(sin(a*x)/cos(a*x)^2,1/(a*cos(a*x)))'],
    '2.707879': ['f(sin(a*x)^2/cos(a*x),(log(tan(pi/4+a*x/2))-sin(a*x))/a)'],
    '0.369293': ['f(cos(a*x)/sin(a*x)^2,-1/(a*sin(a*x)))'],
    '0.560019': ['f(1/(sin(a*x)*cos(a*x)),log(tan(a*x))/a)'],
    '0.530332': ['f(1/(sin(a*x)*cos(a*x)^2),(1/cos(a*x)+log(tan(a*x/2)))/a)'],
    '0.331177': [
        'f(1/(sin(a*x)^2*cos(a*x)),(log(tan(pi/4+a*x/2))-1/sin(a*x))/a)',
    ],
    '0.313621': ['f(1/(sin(a*x)^2*cos(a*x)^2),-2/(a*tan(2*a*x)))'],
    '3.172365': ['f(sin(a+b*x),-cos(a+b*x)/b)'],
    '1.127162': ['f(cos(a+b*x),sin(a+b*x)/b)'],
    '0.352714': [
        'f(1/(b+b*sin(a*x)),-tan(pi/4-a*x/2)/a/b)',
        'f(1/(b-b*sin(a*x)),tan(pi/4+a*x/2)/a/b)',
        'f(1/(a+b*sin(x)),1/sqrt(b^2-a^2)*log((a*tan(x/2)+b-sqrt(b^2-a^2))/(a*tan(x/2)+b+sqrt(b^2-a^2))),b^2-a^2)',
    ],
    '0.454515': [
        'f(1/(b+b*cos(a*x)),tan(a*x/2)/a/b)',
        'f(1/(b-b*cos(a*x)),-1/tan(a*x/2)/a/b)',
        'f(1/(a+b*cos(x)),1/sqrt(b^2-a^2)*log((sqrt(b^2-a^2)*tan(x/2)+a+b)/(sqrt(b^2-a^2)*tan(x/2)-a-b)),b^2-a^2)',
    ],
    '1.615441': ['f(x*sin(a*x),sin(a*x)/a^2-x*cos(a*x)/a)'],
    '1.543263': ['f(x^2*sin(a*x),2*x*sin(a*x)/a^2-(a^2*x^2-2)*cos(a*x)/a^3)'],
    '1.008798': ['f(x*cos(a*x),cos(a*x)/a^2+x*sin(a*x)/a)'],
    '0.963724': ['f(x^2*cos(a*x),2*x*cos(a*x)/a^2+(a^2*x^2-2)*sin(a*x)/a^3)'],
    '1.611938': ['f(arcsin(a*x),x*arcsin(a*x)+sqrt(1-a^2*x^2)/a)'],
    '1.791033': ['f(arccos(a*x),x*arccos(a*x)-sqrt(1-a^2*x^2)/a)'],
    '1.123599': ['f(arctan(a*x),x*arctan(a*x)-1/2*log(1+a^2*x^2)/a)'],
    '1.387031': ['f(x*log(a*x),x^2*log(a*x)/2-x^2/4)'],
    '1.325058': ['f(x^2*log(a*x),x^3*log(a*x)/3-1/9*x^3)'],
    '2.108018': ['f(log(x)^2,x*log(x)^2-2*x*log(x)+2*x)'],
    '0.403214': ['f(1/x*1/(a+log(x)),log(a+log(x)))'],
    '0.720965': ['f(1/x*1/log(a*x),log(log(a*x)))'],
    '2.269268': ['f(log(a*x+b),(a*x+b)*log(a*x+b)/a-x)'],
    '2.486498': ['f(log(a*x+b)/x^2,a/b*log(x)-(a*x+b)*log(a*x+b)/b/x)'],
    '1.769733': ['f(sinh(x),cosh(x))'],
    '1.883858': ['f(cosh(x),sinh(x))'],
    '1.606140': ['f(tanh(x),log(cosh(x)))'],
    '1.690661': ['f(x*sinh(x),x*cosh(x)-sinh(x))'],
    '1.799688': ['f(x*cosh(x),x*sinh(x)-cosh(x))'],
    '3.131954': ['f(sinh(x)^2,sinh(2*x)/4-x/2)'],
    '2.579685': ['f(tanh(x)^2,x-tanh(x))'],
    '3.548923': ['f(cosh(x)^2,sinh(2*x)/4+x/2)'],
    '1.058866': ['f(x^3*exp(a*x^2),exp(a*x^2)*(x^2/a-1/(a^2))/2)'],
    '1.235270': ['f(x^3*exp(a*x^2+b),exp(a*x^2)*exp(b)*(x^2/a-1/(a^2))/2)'],
    '1.130783': ['f(exp(a*x^2),-i*sqrt(pi)*erf(i*sqrt(a)*x)/sqrt(a)/2)'],
    '1.078698': ['f(erf(a*x),x*erf(a*x)+exp(-a^2*x^2)/a/sqrt(pi))'],
    '2.573650': [
        'f(x^2*(1-x^2)^(3/2),(x*sqrt(1-x^2)*(-8*x^4+14*x^2-3)+3*arcsin(x))/48)',
        'f(x^2*(1-x^2)^(5/2),(x*sqrt(1-x^2)*(48*x^6-136*x^4+118*x^2-15)+15*arcsin(x))/384)',
    ],
    '2.640666': [
        'f(x^4*(1-x^2)^(3/2),(-x*sqrt(1-x^2)*(16*x^6-24*x^4+2*x^2+3)+3*arcsin(x))/128)',
    ],
    '1.086487': ['f(x*exp(a*x),exp(a*x)*(a*x-1)/(a^2))'],
    '1.267493': ['f(x*exp(a*x+b),exp(a*x+b)*(a*x-1)/(a^2))'],
    '1.037943': ['f(x^2*exp(a*x),exp(a*x)*(a^2*x^2-2*a*x+2)/(a^3))'],
    '1.210862': ['f(x^2*exp(a*x+b),exp(a*x+b)*(a^2*x^2-2*a*x+2)/(a^3))'],
    '1.064970': ['f(x^3*exp(a*x),exp(a*x)*x^3/a-3/a*integral(x^2*exp(a*x),x))'],
    '1.242392': [
        'f(x^3*exp(a*x+b),exp(a*x+b)*x^3/a-3/a*integral(x^2*exp(a*x+b),x))',
    ],
    '2.820017': ['f(1/(a*x^2+b)^(3/2),x/(b*sqrt(a*x^2+b)))'],
    '2.694019': ['f(x/(a*x^2+b)^(3/2),-1/(a*sqrt(a*x^2+b)))'],
    '0.331992': [
        'f(1/(x^2+a*x+b),2/sqrt(4*b-a^2)*arctan((2*x+a)/sqrt(4*b-a^2)),4*b-a^2>0)',
        'f(1/(x^2+a*x+b),log((2*x+a-sqrt(a^2-4*b))/(2*x+a+sqrt(a^2-4*b)))/sqrt(a^2-4*b),and(not(number(a^2-4*b)),a^2-4*b>0))',
    ],
    '0.317158': [
        'f(x/(x^2+a*x+b),1/2*log(x^2+a*x+b)-a/sqrt(4*b-a^2)*arctan((2*x+a)/sqrt(4*b-a^2)),4*b-a^2>0)',
        'f(x/(x^2+a*x+b),1/2*log(x^2+a*x+b)-a/(2*sqrt(a^2-4*b))*log((2*x+a-sqrt(a^2-4*b))/(2*x+a+sqrt(a^2-4*b))),and(not(number(a^2-4*b)),a^2-4*b>0))',
    ],
};
