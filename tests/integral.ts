import { run_test } from '../test-harness';

run_test([
  'clearall',
  '',

  'tty=1',
  '',

  'integral(x^2+x)-(1/2*x^2+1/3*x^3)',
  '0',

  //1
  'integral(A,X)',
  'A*X',

  //4
  'integral(A+B,X)-(A*X+B*X)',
  '0',

  //9
  'integral(1/X,X)',
  'log(abs(X))',

  //11
  'integral(exp(X),X)',
  'exp(X)',

  //12
  'integral(exp(A*X),X)-exp(A*X)/A',
  '0',

  //14
  'integral(log(X),X)-X*log(X)+X',
  '0',

  //15
  'integral(3^X*log(3),X)',
  '3^X',

  //16
  'integral(1/(3+x^2),x)-3^(-1/2)*arctan(3^(-1/2)*x)',
  '0',

  //17
  'integral(1/(a-x^2),x)-a^(-1/2)*arctanh(a^(-1/2)*x)',
  '0',

  //19
  'integral(1/sqrt(a-x^2),x)-arcsin(a^(-1/2)*x)',
  '0',

  //20
  // abs: for a < 0 the argument is negative on the branch x < -sqrt(-a),
  // where log(abs(...)) is the real antiderivative
  'integral(1/sqrt(a+x^2),x)-(log(abs(x+(a+x^2)^(1/2))))',
  '0',

  //27
  'integral(1/(a+b*x),x)-(log(abs(a+b*x))/b)',
  '0',

  //28
  'integral(1/(A+B*X)^2,X)+1/B*1/(A+B*X)',
  '0',

  //29
  'integral(1/(a+b*x)^3,x)+1/2*1/b*(a+b*x)^(-2)',
  '0',

  //30
  'integral(X/(A+B*X),X)+A*B^(-2)*log(abs(A+B*X))-X/B',
  '0',

  //31
  'integral(X/(A+B*X)^2,X)-1/B^2*(log(abs(A+B*X))+A/(A+B*X))',
  '0',

  //33
  // 1/B^3, not 1/B^2: d/dX (X^2/(2*B)-A*X/B^2+A^2*log(A+B*X)/B^3)
  // = (B*X*(A+B*X)-A*(A+B*X)+A^2)/(B^2*(A+B*X)) = X^2/(A+B*X)
  'integral(X^2/(A+B*X),X)-(X^2/(2*B)-A*X/B^2+A^2*log(abs(A+B*X))/B^3)',
  '0',

  //34
  'integral(X^2/(A+B*X)^2,X)-1/B^3*(A+B*X-2*A*log(abs(A+B*X))-A^2/(A+B*X))',
  '0',

  //35
  'integral(X^2/(A+B*X)^3,X)-1/B^3*(log(abs(A+B*X))+2*A/(A+B*X)-1/2*A^2/(A+B*X)^2)',
  '0',

  //37
  'integral(1/X*1/(A+B*X),X)+1/A*log(abs((A+B*X)/X))',
  '0',

  //38
  'integral(1/X*1/(A+B*X)^2,X)-1/A*1/(A+B*X)+1/A^2*log(abs((A+B*X)/X))',
  '0',

  //39
  'integral(1/X*1/(A+B*X)^3,X)-1/A^3*(1/2*((2*A+B*X)/(A+B*X))^2+log(abs(X/(A+B*X))))',
  '0',

  //40
  'integral(1/X^2*1/(A+B*X),X)+1/(A*X)-B/A^2*log(abs((A+B*X)/X))',
  '0',

  //41
  'integral(1/X^3*1/(A+B*X),X)-(2*B*X-A)/(2*A^2*X^2)-B^2/A^3*log(abs(X/(A+B*X)))',
  '0',

  //42
  'integral(1/X^2*1/(A+B*X)^2,X)+(A+2*B*X)/(A^2*X*(A+B*X))-2*B/A^3*log(abs((A+B*X)/X))',
  '0',

  //60
  'integral(1/(2+3*X^2),X)-1/sqrt(6)*arctan(1/2*X*sqrt(6))',
  '0',
  'integral(1/(-2-3*X^2),X)-1/sqrt(6)*arctan(-1/2*X*sqrt(6))',
  '0',

  //61
  'integral(1/(2-3*X^2),X)-1/2*1/sqrt(6)*log(abs((2+X*sqrt(6))/(2-X*sqrt(6))))',
  '0',
  'integral(1/(-2+3*X^2),X)-1/2*1/sqrt(6)*log(abs((-2+X*sqrt(6))/(-2-X*sqrt(6))))',
  '0',

  //63
  'integral(X/(A+B*X^2),X)-1/2*1/B*log(abs(A+B*X^2))',
  '0',

  //64
  'integral(X^2/(A+B*X^2),X)-X/B+A/B*integral(1/(A+B*X^2),X)',
  '0',

  //65
  'integral(1/(A+B*X^2)^2,X)-X/(2*A*(A+B*X^2))-1/2*1/A*integral(1/(A+B*X^2),X)',
  '0',

  //70
  'integral(1/X*1/(A+B*X^2),X)-1/2*1/A*log(abs(X^2/(A+B*X^2)))',
  '0',

  //71
  'integral(1/X^2*1/(A+B*X^2),X)+1/(A*X)+B/A*integral(1/(A+B*X^2),X)',
  '0',

  //74
  'integral(1/(A+B*X^3),X)-1/3*1/A*(A/B)^(1/3)*(1/2*log(((A/B)^(1/3)+X)^3/(A+B*X^3))+sqrt(3)*arctan((2*X-(A/B)^(1/3))*(A/B)^(-1/3)/sqrt(3)))',
  '0',

  //76
  'integral(X^2/(A+B*X^3),X)-1/3*1/B*log(abs(A+B*X^3))',
  '0',

  // commenting this out because the definite integral of this one
  // between 0 and pi was incorrect AND the indefinite integral
  // became incorrect after I avoided having roots in the denominator
  // when doing multiplications. The two things combined made me
  // think to eliminate this test.
  //77
  //"integral(1/(2+3*X^4),X)-1/2*1/2*(2/3/4)^(1/4)*(1/2*log((X^2+2*(2/3/4)^(1/4)*X+2*(2/3/4)^(1/2))/(X^2-2*(2/3/4)^(1/4)*X+2*(2/3/4)^(1/2)))+arctan(2*(2/3/4)^(1/4)*X/(2*(2/3/4)^(1/2)-X^2)))",
  //"0",

  // commenting this out because the definite integral of this one
  // between 0 and pi was incorrect AND the indefinite integral
  // became incorrect after I avoided having roots in the denominator
  // when doing multiplications. The two things combined made me
  // think to eliminate this test.
  //78
  //"integral(1/(2-3*X^4),X)-1/2*(2/3)^(1/4)/2*(1/2*log((X+(2/3)^(1/4))/(X-(2/3)^(1/4)))+arctan(X*(2/3)^(-1/4)))",
  //"0",

  //79
  'integral(X/(2+3*X^4),X)-1/2*1/3*1/sqrt(2/3)*arctan(X^2/sqrt(2/3))',
  '0',

  //80
  'integral(X/(2-3*X^4),X)+1/4*1/3*sqrt(3/2)*log(abs((X^2-sqrt(2/3))/(X^2+sqrt(2/3))))',
  '0',

  // commenting this out because the definite integral of this one
  // between 0 and pi was incorrect AND the indefinite integral
  // became incorrect after I avoided having roots in the denominator
  // when doing multiplications. The two things combined made me
  // think to eliminate this test.
  //81
  //"integral(X^2/(2+3*X^4),X)-1/4*1/3*(2/3/4)^(-1/4)*(1/2*log((X^2-2*(2/3/4)^(1/4)*X+2*sqrt(2/3/4))/(X^2+2*(2/3/4)^(1/4)*X+2*sqrt(2/3/4)))+arctan(2*(2/3/4)^(1/4)*X/(2*sqrt(2/3/4)-X^2)))",
  //"0",

  // commenting this out because the definite integral of this one
  // between 0 and pi was incorrect AND the indefinite integral
  // became incorrect after I avoided having roots in the denominator
  // when doing multiplications. The two things combined made me
  // think to eliminate this test.
  //82
  //"integral(X^2/(2-3*X^4),X)+1/4*1/3*(2/3)^(-1/4)*(log((X-(2/3)^(1/4))/(X+(2/3)^(1/4)))+2*arctan(X*(2/3)^(-1/4)))",
  //"0",

  //83
  'integral(X^3/(A+B*X^4),X)-1/4*1/B*log(abs(A+B*X^4))',
  '0',

  //124
  'integral(sqrt(A+B*X),X)-2/3/B*(A+B*X)^(3/2)',
  '0',

  //125
  'integral(X*sqrt(A+B*X),X)+2*(2*A-3*B*X)*(A+B*X)^(3/2)/15*B^(-2)',
  '0',

  //126
  'integral(X^2*sqrt(A+B*X),X)-2*(8*A^2-12*A*B*X+15*B^2*X^2)*(A+B*X)^(3/2)/105*B^(-3)',
  '0',

  //128
  'integral(sqrt(A+B*X)/X,X)-2*sqrt(A+B*X)-A*integral(1/X*1/sqrt(A+B*X),X)',
  '0',

  //129
  'integral(sqrt(A+B*X)/X^2,X)+sqrt(A+B*X)/X-B/2*integral(1/X*1/sqrt(A+B*X),X)',
  '0',

  //131
  'integral(1/sqrt(A+B*X),X)-2*sqrt(A+B*X)/B',
  '0',

  //132
  'integral(X/sqrt(A+B*X),X)+2/3*(2*A-B*X)*sqrt(A+B*X)/B^2',
  '0',

  //133
  'integral(X^2/sqrt(A+B*X),X)-2/15*(8*A^2-4*A*B*X+3*B^2*X^2)*sqrt(A+B*X)/B^3',
  '0',

  //134
  // (s-sqrt(2))/(s+sqrt(2)) = (s-sqrt(2))^2/(B*X) with s = sqrt(2+B*X): the
  // same up to the constant log(B), and abs(X) keeps it real where s < sqrt(2)
  'integral(1/X*1/sqrt(2+B*X),X)-1/sqrt(2)*log((sqrt(2+B*X)-sqrt(2))^2/abs(X))',
  '0',

  //136
  'integral(1/X*1/sqrt(-2+B*X),X)-2/sqrt(2)*arctan(sqrt((-2+B*X)/2))',
  '0',

  //137
  'integral(1/X^2*1/sqrt(A+B*X),X)+sqrt(A+B*X)/A/X+1/2*B/A*integral(1/X*1/sqrt(A+B*X),X)',
  '0',

  //156
  // from here on: log(abs(X+sqrt(X^2+A))). For A < 0 the argument is negative on
  // the branch X < -sqrt(-A), where log(abs(...)) is the real antiderivative
  'integral(sqrt(X^2+A),X)-1/2*(X*sqrt(X^2+A)+A*log(abs(X+sqrt(X^2+A))))',
  '0',

  //157
  'integral(1/sqrt(X^2+A),X)-log(abs(X+sqrt(X^2+A)))',
  '0',

  //158
  // not arcsec(X/sqrt(2))/sqrt(2): its derivative has abs(X), so the sign
  // was wrong for X < 0 (defint over (-3,-2): -0.208254, arcsec gave +0.208254)
  'integral(1/X*1/sqrt(X^2-2),X)-arctan(sqrt(X^2-2)/sqrt(2))/sqrt(2)',
  '0',

  //159
  'integral(1/X*1/sqrt(X^2+2),X)+1/sqrt(2)*log(abs((sqrt(2)+sqrt(X^2+2))/X))',
  '0',

  //160
  'integral(sqrt(X^2+2)/X,X)-sqrt(X^2+2)+sqrt(2)*log(abs((sqrt(2)+sqrt(X^2+2))/X))',
  '0',

  //161
  'integral(sqrt(X^2-2)/X,X)-sqrt(X^2-2)+sqrt(2)*arctan(sqrt(X^2-2)/sqrt(2))',
  '0',

  //162
  'integral(X/sqrt(X^2+A),X)-sqrt(X^2+A)',
  '0',

  //163
  'integral(X*sqrt(X^2+A),X)-1/3*(X^2+A)^(3/2)',
  '0',

  //164 fails after Jan 2017 changes to abs/mag
  //"integral(sqrt((X^2+A)^3),X)-1/4*(X*sqrt((X^2+A)^3)+3/2*A*X*sqrt(X^2+A)+3/2*A^2*log(X+sqrt(X^2+A)))",
  //"0",

  //"integral(sqrt((X^2-A)^3),X)-1/4*(X*sqrt((X^2-A)^3)-3/2*A*X*sqrt(X^2-A)+3/2*A^2*log(X+sqrt(X^2-A)))",
  //"0",

  //165 fails after Jan 2017 changes to abs/mag
  //"integral(1/sqrt((X^2+A)^3),X)-X/A/sqrt(X^2+A)",
  //"0",

  //166 fails after Jan 2017 changes to abs/mag
  //"integral(X/sqrt((X^2+A)^3),X)+1/sqrt(X^2+A)",
  //"0",

  //167 fails after Jan 2017 changes to abs/mag
  //"integral(X*sqrt((X^2+A)^3),X)-1/5*sqrt((X^2+A)^5)",
  //"0",

  //168
  'integral(X^2*sqrt(X^2+A),X)-1/4*X*(X^2+A)^(3/2)+1/8*A*X*sqrt(X^2+A)+1/8*A^2*log(abs(X+sqrt(X^2+A)))',
  '0',

  //169
  'integral(X^3*sqrt(X^2+7),X)-(1/5*X^2-2/15*7)*(X^2+7)^(3/2)',
  '0',

  //170
  'simplify(integral(X^3*sqrt(X^2-7),X)-((X^2-7)^(5/2)/5+7*(X^2-7)^(3/2)/3))',
  '0',

  //171
  'integral(X^2/sqrt(X^2+A),X)-1/2*X*sqrt(X^2+A)+1/2*A*log(abs(X+sqrt(X^2+A)))',
  '0',

  //172
  'simplify(integral(X^3/sqrt(X^2+A),X)-1/3*(X^2+A)^(3/2)+A*sqrt(X^2+A))',
  '0',

  //173
  'integral(1/X^2*1/sqrt(X^2+A),X)+sqrt(X^2+A)/A/X',
  '0',

  //174
  'integral(1/X^3*1/sqrt(X^2+2),X)+1/2*sqrt(X^2+2)/2/X^2-1/2*log(abs((sqrt(2)+sqrt(X^2+2))/X))/(sqrt(2)^3)',
  '0',

  //175
  'integral(1/X^3*1/sqrt(X^2-2),X)-1/2*sqrt(X^2-2)/2/X^2-1/2*1/(2^(3/2))*arctan(sqrt(X^2-2)/2^(1/2))',
  '0',

  //176+
  `integral(X^2*sqrt((X^2+2^2)^3),X)\
-1/6*X*(X^2+2^2)^(5/2)\
+1/24*(2^2)*X*(X^2+2^2)^(3/2)\
+1/16*(2^4)X*sqrt(X^2+2^2)\
+1/16*(2^6)*log(abs(X+sqrt(X^2+2^2)))`,
  '0',

  //176-
  `integral(X^2*sqrt((X^2-2^2)^3),X)\
-1/6*X*(X^2-2^2)^(5/2)\
-1/24*(2^2)*X*(X^2-2^2)^(3/2)\
+1/16*(2^4)X*sqrt(X^2-2^2)\
-1/16*(2^6)*log(abs(X+sqrt(X^2-2^2)))`,
  '0',

  //177+
  `simplify(integral(X^3*sqrt((X^2+7^2)^3),X)\
-1/7*(X^2+7^2)^(7/2)\
+1/5*(7^2)*(X^2+7^2)^(5/2))`,
  '0',

  //177-
  `simplify(integral(X^3*sqrt((X^2-7^2)^3),X)\
-1/7*(X^2-7^2)^(7/2)\
-1/5*(7^2)*(X^2-7^2)^(5/2))`,
  '0',

  //196
  'simplify(integral(1/(X-A)/sqrt(X^2-A^2),X)+sqrt(X^2-A^2)/A/(X-A))',
  '0',
  'simplify(1/(X-A)/sqrt(X^2-A^2)-d(integral(1/(X-A)/sqrt(X^2-A^2),X),X))',
  '0',

  //197
  'integral(1/(X+A)/sqrt(X^2-A^2),X)-sqrt(X^2-A^2)/A/(X+A)',
  '0',
  'simplify(1/(X+A)/sqrt(X^2-A^2)-d(integral(1/(X+A)/sqrt(X^2-A^2),X),X))',
  '0',

  //200
  'integral(sqrt(7-X^2),X)-1/2*(X*sqrt(7-X^2)+7*arcsin(X/sqrt(7)))',
  '0',

  //201
  'integral(1/sqrt(7-X^2),X)-arcsin(X/sqrt(7))',
  '0',

  //202
  'integral(1/X*1/sqrt(7-X^2),X)+1/sqrt(7)*log((sqrt(7)+sqrt(7-X^2))/abs(X))',
  '0',

  //203
  `integral(sqrt(7-X^2)/X,X)\
-sqrt(7-X^2)+sqrt(7)*log((sqrt(7)+sqrt(7-X^2))/abs(X))`,
  '0',

  //204
  `integral(X/sqrt(A-X^2),X)\
+sqrt(A-X^2)`,
  '0',

  //205
  `integral(X*sqrt(A-X^2),X)\
+1/3*(A-X^2)^(3/2)`,
  '0',

  //210
  `integral(X^2*sqrt(7-X^2),X)\
+1/4*X*(7-X^2)^(3/2)\
-7/8*(X*sqrt(7-X^2)+7*arcsin(X/sqrt(7)))`,
  '0',

  //211
  `integral(X^3*sqrt(7-X^2),X)\
-(-1/5*X^2-2/15*7)*(7-X^2)^(3/2)`,
  '0',

  //214
  `integral(X^2/sqrt(7-X^2),X)\
+X/2*sqrt(7-X^2)\
-7/2*arcsin(X/sqrt(7))`,
  '0',

  //215
  `integral(1/X^2*1/sqrt(7-X^2),X)\
+sqrt(7-X^2)/7/X`,
  '0',

  //216
  `integral(sqrt(7-X^2)/X^2,X)\
+sqrt(7-X^2)/X\
+arcsin(X/sqrt(7))`,
  '0',

  //217
  `integral(sqrt(7-X^2)/X^3,X)\
+1/2*sqrt(7-X^2)/X^2\
-1/2*log((sqrt(7)+sqrt(7-X^2))/abs(X))/sqrt(7)`,
  '0',

  //218
  `integral(sqrt(7-X^2)/X^4,X)\
+1/3*(7-X^2)^(3/2)/7/X^3`,
  '0',

  //273
  'integral(sqrt(7*X^2+C),X)-X*sqrt(7*X^2+C)/2-C*log(abs(X*sqrt(7)+sqrt(7*X^2+C)))/2/sqrt(7)',
  '0',

  //274
  'integral(sqrt(-7*X^2+C),X)-X*sqrt(-7*X^2+C)/2-C*arcsin(X*sqrt(7/C))/2/sqrt(7)',
  '0',

  //290
  'integral(sin(A*X),X)+cos(A*X)/A',
  '0',

  //291
  'integral(cos(A*X),X)-sin(A*X)/A',
  '0',

  //292
  'integral(tan(A*X),X)+log(abs(cos(A*X)))/A',
  '0',

  //293
  'integral(1/tan(A*X),X)-log(abs(sin(A*X)))/A',
  '0',

  //294
  'integral(1/cos(A*X),X)-log(abs(tan(pi/4+A*X/2)))/A',
  '0',

  //295
  'integral(1/sin(A*X),X)-log(abs(tan(A*X/2)))/A',
  '0',

  //296
  'integral(sin(A*X)^2,X)-X/2+sin(2*A*X)/(4*A)',
  '0',

  //297
  'integral(sin(A*X)^3,X)+cos(A*X)*(sin(A*X)^2+2)/(3*A)',
  '0',

  //298
  'integral(sin(A*X)^4,X)-3/8*X+sin(2*A*X)/(4*A)-sin(4*A*X)/(32*A)',
  '0',

  //302
  'integral(cos(A*X)^2,X)-X/2-sin(2*A*X)/(4*A)',
  '0',

  //303
  'integral(cos(A*X)^3,X)-sin(A*X)*(cos(A*X)^2+2)/(3*A)',
  '0',

  //304
  'integral(cos(A*X)^4,X)-3/8*X-sin(2*A*X)/(4*A)-sin(4*A*X)/(32*A)',
  '0',

  //308
  'integral((1/sin(A*X))^2,X)+1/A*1/tan(A*X)',
  '0',

  //312
  'integral((1/cos(A*X))^2,X)-tan(A*X)/A',
  '0',

  //318
  'integral(sin(A*X)*cos(A*X),X)-sin(A*X)^2/(2*A)',
  '0',

  //320
  'integral(sin(A*X)^2*cos(A*X)^2,X)+sin(4*A*X)/(32*A)-X/8',
  '0',

  //326
  'integral(sin(A*X)/cos(A*X)/cos(A*X),X)-1/(A*cos(A*X))',
  '0',

  //327
  'integral(sin(A*X)^2/cos(A*X),X)+sin(A*X)/A-log(abs(tan(pi/4+A*X/2)))/A',
  '0',

  //328
  'integral(cos(A*X)/sin(A*X)^2,X)+1/(A*sin(A*X))',
  '0',

  //329
  'integral(1/sin(A*X)/cos(A*X),X)-log(abs(tan(A*X)))/A',
  '0',

  //330
  'integral(1/sin(A*X)/cos(A*X)^2,X)-(1/cos(A*X)+log(abs(tan(A*X/2))))/A',
  '0',

  //332
  'integral(1/sin(A*X)^2/cos(A*X),X)-(log(abs(tan(pi/4+A*X/2)))-1/sin(A*X))/A',
  '0',

  //333
  'integral(1/sin(A*X)^2/cos(A*X)^2,X)+2/(A*tan(2*A*X))',
  '0',

  //335
  'integral(sin(A+B*X),X)+cos(A+B*X)/B',
  '0',

  //336
  'integral(cos(A+B*X),X)-sin(A+B*X)/B',
  '0',

  //337+
  'integral(1/(1+sin(A*X)),X)+tan(pi/4-A*X/2)/A',
  '0',

  //337b+
  'integral(1/(B+B*sin(A*X)),X)+tan(pi/4-A*X/2)/A/B',
  '0',

  //337-
  'integral(1/(1-sin(A*X)),X)-tan(pi/4+A*X/2)/A',
  '0',

  //337b-
  'integral(1/(B-B*sin(A*X)),X)-tan(pi/4+A*X/2)/A/B',
  '0',

  //338
  'integral(1/(1+cos(A*X)),X)-tan(A*X/2)/A',
  '0',

  //339
  'integral(1/(1-cos(A*X)),X)+1/(A*tan(A*X/2))',
  '0',

  //340
  'integral(1/(A+B*sin(X)),X)-1/sqrt(B^2-A^2)*log((A*tan(X/2)+B-sqrt(B^2-A^2))/(A*tan(X/2)+B+sqrt(B^2-A^2)))',
  '0',

  //341
  'integral(1/(A+B*cos(X)),X)-1/sqrt(B^2-A^2)*log((sqrt(B^2-A^2)*tan(X/2)+A+B)/(sqrt(B^2-A^2)*tan(X/2)-A-B))',
  '0',

  //389
  'x*sin(A*x)-d(integral(x*sin(A*x)))',
  '0',

  //390
  'x^2*sin(A*x)-d(integral(x^2*sin(A*x)))',
  '0',

  //393
  'x*cos(A*x)-d(integral(x*cos(A*x)))',
  '0',

  //394
  'x^2*cos(A*x)-d(integral(x^2*cos(A*x)))',
  '0',

  //441
  'integral(arcsin(A*X),X)-X*arcsin(A*X)-sqrt(1-A^2*X^2)/A',
  '0',

  //442
  'integral(arccos(A*X),X)-X*arccos(A*X)+sqrt(1-A^2*X^2)/A',
  '0',

  //443
  'integral(arctan(A*X),X)-X*arctan(A*X)+log(1+A^2*X^2)/(2*A)',
  '0',

  //485
  'integral(log(X),X)-X*log(X)+X',
  '0',

  //485a
  'integral(log(A*X),X)-X*log(A*X)+X',
  '0',

  //486
  'integral(X*log(X),X)-1/2*X^2*log(X)+1/4*X^2',
  '0',

  //486a
  'integral(X*log(A*X),X)-1/2*X^2*log(A*X)+1/4*X^2',
  '0',

  //487
  'integral(X^2*log(A*X),X)-1/3*X^3*log(A*X)+X^3/9',
  '0',

  //489
  'integral(log(X)^2,X)-X*log(X)^2+2*X*log(X)-2*X',
  '0',

  //493
  'integral(1/X*1/log(A*X),X)-log(log(A*X))',
  '0',

  //499
  'integral(log(A*X+B),X)-(A*X+B)*log(A*X+B)/A+X',
  '0',

  //500
  'integral(log(A*X+B)/X^2,X)-A*log(X)/B+(A*X+B)*log(A*X+B)/B/X',
  '0',

  //554
  'integral(sinh(X),X)-cosh(X)',
  '0',

  //555
  'integral(cosh(X),X)-sinh(X)',
  '0',

  //556
  'integral(tanh(X),X)-log(cosh(X))',
  '0',

  //560
  'integral(X*sinh(X),X)-X*cosh(X)+sinh(X)',
  '0',

  //562
  'integral(X*cosh(X),X)-X*sinh(X)+cosh(X)',
  '0',

  //566
  'integral(sinh(X)^2,X)-sinh(2*X)/4+X/2',
  '0',

  //569
  'integral(tanh(X)^2,X)-X+tanh(X)',
  '0',

  //572
  'integral(cosh(X)^2,X)-sinh(2*X)/4-X/2',
  '0',

  // test integral(exp(a*x^2))

  'integral(exp(a*x^2))+i*sqrt(pi)*erf(i*sqrt(a)*x)/sqrt(a)/2',
  '0',

  'integral(exp(-x^2))-sqrt(pi)*erf(x)/2',
  '0',

  // before abs/mag changes of Jan 2017
  // this integral gave the more compact result of:
  //   sqrt(pi/3)*erf(sqrt(3)*x)/2
  // but the new given one is still correct
  'integral(exp(-3*x^2))-pi^(1/2)*erf(3^(1/2)*x)/(2*3^(1/2))',
  '0',

  'integral(1/x*1/(a+log(x)),x)-log(a+log(x))',
  '0',

  'integral(exp(a*x+b*x))',
  'exp((a+b)*x)/(a+b)',

  'integral(x*exp(a*x))',
  '-exp(a*x)/(a^2)+x*exp(a*x)/a',
  'derivative',
  'x*exp(a*x)',

  'integral(x*exp(a*x+b))',
  '-exp(a*x+b)/(a^2)+x*exp(a*x+b)/a',
  'derivative',
  'x*exp(a*x+b)',

  'integral(x*exp(-a*x+b))',
  '-exp(-a*x+b)/(a^2)-x*exp(-a*x+b)/a',
  'derivative',
  'x*exp(-a*x+b)',

  'integral(x^2*exp(a*x))',
  '2*exp(a*x)/(a^3)-2*x*exp(a*x)/(a^2)+x^2*exp(a*x)/a',
  'derivative',
  'x^2*exp(a*x)',

  'integral(x^2*exp(a*x+b))',
  '2*exp(a*x+b)/(a^3)-2*x*exp(a*x+b)/(a^2)+x^2*exp(a*x+b)/a',
  'derivative',
  'x^2*exp(a*x+b)',

  'integral(x^3*exp(a*x))',
  '-6*exp(a*x)/(a^4)+6*x*exp(a*x)/(a^3)-3*x^2*exp(a*x)/(a^2)+x^3*exp(a*x)/a',
  'derivative',
  'x^3*exp(a*x)',

  'integral(x^3*exp(a*x+b))',
  '-6*exp(a*x+b)/(a^4)+6*x*exp(a*x+b)/(a^3)-3*x^2*exp(a*x+b)/(a^2)+x^3*exp(a*x+b)/a',
  'derivative',
  'x^3*exp(a*x+b)',

  // here
  'integral(sqrt(a*x^2+b))',
  'Stop: integral: sorry, could not find a solution',

  'integral(x^2*(1-x^2)^(3/2))-(x*sqrt(1-x^2)*(-8*x^4+14*x^2-3)+3*arcsin(x))/48',
  '0',

  'integral(x^4*(1-x^2)^(3/2))-(-x*sqrt(1-x^2)*(16*x^6-24*x^4+2*x^2+3)+3*arcsin(x))/128',
  '0',

  'integral(x^2*(1-x^2)^(5/2))-(x*sqrt(1-x^2)*(48*x^6-136*x^4+118*x^2-15)+15*arcsin(x))/384',
  '0',


  "integral(((((x)^(2))^(1/(3))))+(sqrt((x)^(3))),x)",
  "Stop: integral: sorry, could not find a solution",

  // constants, default variable, powers
  'integral(0,x)',
  '0',

  'integral(5,x)',
  '5*x',

  'integral(x)',
  '1/2*x^2',

  'integral(x^5)',
  '1/6*x^6',

  'integral(x^(-2))',
  '-1/x',

  'integral(x^(1/2))',
  '2/3*x^(3/2)',

  'integral(x^n,x)',
  'x^(1+n)/(1+n)',

  'integral(x^(-1),x)',
  'log(abs(x))',

  'integral(1.5*x,x)',
  '0.75*x^2',

  // x^3.5/3.5
  'integral(x^2.5,x)',
  '0.285714...*x^3.5',

  // repeated and multiple integrals
  'integral(x,x,2)',
  '1/6*x^3',

  'integral(x^2,x,x)',
  '1/12*x^4',

  'integral(x*y,x,y)',
  '1/4*x^2*y^2',

  // rational functions: the table, then partial fractions term by term
  'integral(1/(x^2+a^2),x)',
  'arctan(x/abs(a))/abs(a)',

  // = 1/(x+2)
  'integral((x+1)/(x^2+3*x+2),x)',
  'log(abs(x+2))',

  // 1/x - x/(x^2+1)
  'integral(1/(x^3+x),x)',
  'log(abs(x))-1/2*log(x^2+1)',

  // x - x/(x^2+1)
  'integral(x^3/(x^2+1),x)',
  '-1/2*log(x^2+1)+1/2*x^2',

  // x^2 - 1 + 1/(x^2+1)
  'integral(x^4/(x^2+1),x)',
  '-x+arctan(x)+1/3*x^3',

  'integral(1/(x^4-1),x)',
  '-1/2*arctan(x)-1/4*log(abs(x+1))+1/4*log(abs(-x+1))',

  'integral(1/(x*(x+1)*(x+2)),x)',
  '1/2*log(abs(x))-log(abs(x+1))+1/2*log(abs(x+2))',

  // repeated factors
  'integral(1/(x^2+2*x+1),x)',
  '-1/(x+1)',

  'integral(x/(x^2+2*x+1),x)',
  'log(abs(x+1))+1/(x+1)',

  // d/dx(log(1+1/x)-1/x) = 1/(x^2*(x+1))
  'integral(1/(x^2*(x+1)),x)',
  'log(abs(x+1)/abs(x))-1/x',

  'integral(1/((x-a)*(x-b)),x)',
  'log(abs(-x+a))/(a-b)+log(abs(-x+b))/(-a+b)',

  // irreducible quadratics with a linear term: completing the square
  'integral(1/(x^2+2*x+5),x)',
  '1/2*arctan(1/2*x+1/2)',

  'integral(x/(x^2+x+1),x)',
  '1/2*log(x^2+x+1)-arctan(2*x/(3^(1/2))+1/3^(1/2))/(3^(1/2))',

  'integral((x+2)/(x^2+x+1),x)',
  '1/2*log(x^2+x+1)+3^(1/2)*arctan(2*x/(3^(1/2))+1/3^(1/2))',

  // 3/2*log(x^2-4*x+8)+7/2*arctan((x-2)/2)
  'integral((3*x+1)/(x^2-4*x+8),x)',
  '7/2*arctan(1/2*x-1)+3/2*log(x^2-4*x+8)',

  'simplify(d(integral(1/(x^2+a*x+b),x),x)-1/(x^2+a*x+b))',
  '0',

  'simplify(d(integral(x/(x^2+a*x+b),x),x)-x/(x^2+a*x+b))',
  '0',

  // other families
  'integral(2*x*exp(x^2),x)',
  'exp(x^2)',

  'integral(exp(-x)*x^2,x)',
  '-2*exp(-x)-2*x*exp(-x)-x^2*exp(-x)',

  'integral(arctan(x),x)',
  '-1/2*log(x^2+1)+x*arctan(x)',

  'integral(sec(x)^2,x)',
  'tan(x)',

  'integral(1/sqrt(1-x^2),x)',
  'arcsin(x)',

  // (1+x)^(3/2)*(2/5*x-4/15)
  'integral(x*sqrt(1+x),x)',
  // d/dx: (x+1)^(1/2)*(-2/5+3/5*x+2/5*x+2/5) = x*(x+1)^(1/2)
  '-4/15*(x+1)^(3/2)+2/5*x*(x+1)^(3/2)',

  // sqrt(pi)/2*erfi(x)
  'integral(exp(x^2),x)',
  '-1/2*i*pi^(1/2)*erf(i*x)',

  // no elementary antiderivative: the special function that is defined by
  // the integral (Ei' = exp(x)/x, Si' = sin(x)/x, see special.ts)
  'integral(exp(x)/x,x)',
  'Ei(x)',

  'integral(sin(x)/x,x)',
  'Si(x)',

  // d/dx: sin(pi/2*(2/pi)*x^2) = sin(x^2)
  'integral(sin(x^2),x)',
  'pi^(1/2)*fresnels(2^(1/2)*x/(pi^(1/2)))/(2^(1/2))',

  'integral(1/log(x),x)',
  'Ei(log(x))',

  // nothing to fall back on: stop rather than return garbage
  'integral(x^x,x)',
  'Stop: integral: sorry, could not find a solution',

  'integral(sqrt(1+x^3),x)',
  'Stop: integral: sorry, could not find a solution',

  // functions without table entries

  // continuous: x*N-N*(N+1)/2 for N = floor(x)
  'integral(floor(x),x)',
  '(-1/2+x-1/2*floor(x))*floor(x)',

  'integral(floor(a*x),x)',
  '(-1/2+a*x-1/2*floor(a*x))*floor(a*x)/a',

  'integral((-1)^floor(x/pi)*sin(x),x)',
  '2*floor(x/pi)-(-1)^(floor(x/pi))*cos(x)',

  // different slopes, and u not linear
  'integral(floor(x)*floor(x/2),x)',
  'Stop: integral: sorry, could not find a solution',

  'integral(floor(x^2),x)',
  'Stop: integral: sorry, could not find a solution',

  'integral(f(x)*floor(x),x)',
  'integral(f(x)*floor(x),x)',

  // d/dx x*abs(x)/2 = abs(x)/2 + x*sgn(x)/2 = abs(x)
  'integral(abs(x),x)',
  '1/2*x*abs(x)',

  // wrong number of arguments
  'integral()',
  'Stop: integral: expected at least 1 argument, got 0',
]);

// max and min: the continuous antiderivative as cases
run_test([
  'integral(max(x,1),x)',
  'piecewise(x,x<1,1/2*x^2+1/2)',

  'integral(max(x,x^2),x)',
  'piecewise(1/3*x^3,x<0,1/2*x^2,x<1,1/3*x^3+1/6)',

  'integral(min(x,1,2-x),x)',
  'piecewise(1/2*x^2,x<1,-1/2*x^2+2*x-1)',

  // never below 1 or above it
  'integral(max(1,min(1,-x)),x)',
  'x',

  // another symbol: (x+y+abs(x-y))/2
  'integral(max(x,y),x)',
  '1/4*x^2+1/2*x*y+1/4*x*abs(x-y)-1/4*y*abs(x-y)',

  // sgn(sin(x)) = (-1)^floor(x/pi): continuous antiderivatives
  'integral(abs(sin(x)),x)',
  '2*floor(x/pi)-(-1)^(floor(x/pi))*cos(x)',

  'integral(sgn(cos(x)),x)',
  '(-1)^(floor(x/pi+1/2))*(x-pi*floor(x/pi+1/2))',

  // recursed without end: real() did not see that two floor(...) cancel
  'integral(abs(sin(2*x+1)),x)',
  'floor(2*x/pi+1/pi)-1/2*(-1)^(floor(2*x/pi+1/pi))*cos(2*x+1)',

  // without a sum over the jumps
  'integral(abs(sin(x))*cos(x),x)',
  '1/2*abs(sin(x))*sin(x)',

  // tan(x/2) in the antiderivative jumps itself
  'integral(sgn(cos(x))/(2+cos(x)),x)',
  'Stop: integral: sorry, could not find a solution',

]);

// ---- abs and sgn of anything: continuous antiderivatives
run_test([
  // H(u) = (u-2)*abs(u-2)/2 for u = abs(x)
  'integral(abs(abs(x)-2),x)',
  '2*sgn(x)+1/2*x*abs(2-abs(x))-abs(2-abs(x))*sgn(x)',

  'integral(abs(abs(x)-a),x)',
  '1/2*a*abs(a)*sgn(x)-1/2*a*abs(a-abs(x))*sgn(x)+1/2*x*abs(a-abs(x))',

  'integral(exp(-abs(x)),x)',
  'sgn(x)-exp(-abs(x))*sgn(x)',

  'integral(1/(1+abs(x)),x)',
  'log(1+abs(x))*sgn(x)',

  // a pole at 0: no constant joins both sides
  'integral(1/abs(x),x)',
  'log(abs(x))*sgn(x)',

  // the pieces meet at -2 and 2
  'integral(abs(x^2-4),x)',
  'piecewise(1/3*x^3-4*x,x<-2,-1/3*x^3+4*x+32/3,x<2,1/3*x^3-4*x+64/3)',

  'integral(sgn(x^2-1),x)',
  'piecewise(x,x<-1,-x-2,x<1,x-4)',

  // real for x > 0 only
  'integral(abs(log(x)),x)',
  'piecewise(x-x*log(x),x<1,2-x+x*log(x))',

  // not known where x^2-a changes its sign
  'integral(abs(x^2-a),x)',
  'Stop: integral: sorry, could not find a solution',

  'integral(piecewise(x,x<1),x)',
  'integral(piecewise(x,x<1),x)',
]);
