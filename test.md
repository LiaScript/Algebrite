<!--
author:   André Dietrich

email:    andre.dietrich@ovgu.de

version:  0.6.3

language: en

edit:     true

narrator: US English Female

logo:     https://live.staticflickr.com/7327/11125348744_2a75b75427_b.jpg

comment:  Template for the Algebrite JavaScript Computer-Algebra-System (CAS).

script:   dist/algebrite.bundle-for-browser.js

attribute: [Algebrite](http://algebrite.org/)
           by [Davide Della Casa](http://davidedc.com/)
           is licensed under [MIT](https://opensource.org/licenses/MIT)

@onload
window.inputClean = function(input) {
  const commas = [",", "‚", "﹐", "，", "､"];
  for(let i=0; i<commas.length; i++) {
    input = input.replace(new RegExp("\\" + commas[i], "g"), ".");
    input = input.replace(/(\d+(?:\.\d+)?)\s*%/g, (_, num) => (parseFloat(num) / 100).toString());
  }

  input = input.replace(/\\/g, "/");

  return input;
}

window.normalizeInputToArray = function(raw) {
  // Always start from a string
  let input = String(raw ?? "").trim();

  // If it might be JSON text, first make it JSON-safe (turn \frac -> \\frac etc.)
  const looksLikeJson = /^[\[\{"]/.test(input);
  if (looksLikeJson) input = input.replace(/\\/g, "\\\\");

  // Try JSON parsing only when it looks like JSON
  if (looksLikeJson) {
    try {
      const parsed = JSON.parse(input);

      // JSON string -> wrap into array
      if (typeof parsed === "string") return [parsed.trim()];

      // JSON array -> normalize items to strings
      if (Array.isArray(parsed)) return parsed.map(x => String(x).trim());

      // Anything else (object/number/etc.) -> stringify-ish fallback
      return [String(parsed).trim()];
    } catch (e) {
      // fall through to plain-string handling
    }
  }

  // Plain string input (e.g. \frac{12}{1}) -> just wrap
  // If you want to also "fix" \frac into \\frac for storage/transport, apply escape here too:
  // input = window.escapeNonJsonBackslashes(input);
  return [input.trim()];
}

// Usage:
const inputArr = normalizeInputToArray(String.raw`@input`);

// draw(f, x, a, b, "options") -> <lia-chart> string, handed to the per-block callback
// options: color (red, #f00), dashed/dotted/solid, width=n, fill, fill=a..b, ymin=, ymax=,
//          mark=x, point=x,y, vline=x, line=x1,y1,x2,y2 (repeatable)
window.liaChartDraw = function({ expr, variable, range, f, options, num, callback }) {
  const [a, b] = range ?? [-10, 10];
  const names = [].concat(expr);
  const palette = ["#5470c6", "#91cc75", "#fac858", "#ee6666", "#73c0de", "#3ba272", "#fc8452", "#9a60b4", "#ea7ccc"];
  const yAxis = { type: "value" };
  const y = (x, k) => { const v = [].concat(f(x))[k]; return Number.isFinite(v) ? v : null; };

  const series = [];
  names.forEach((name, k) => {
    const style = { color: palette[k % palette.length], width: 2, type: "solid" };
    const marks = [], lines = [];
    const opts = Array.isArray(options) ? options[k] : options;
    for (const token of (opts ?? "").split(/\s+/).filter(Boolean)) {
      const [key, val] = token.split("=");
      if (["solid", "dashed", "dotted"].includes(key)) style.type = key;
      else if (key === "width") style.width = num(val);
      else if (key === "fill") style.fill = val ? val.split("..").map(num) : true;
      else if (key === "ymin") yAxis.min = num(val);
      else if (key === "ymax") yAxis.max = num(val);
      else if (key === "mark") marks.push({ coord: [num(val), y(num(val), k)] });
      else if (key === "point") marks.push({ coord: val.split(",").map(num) });
      else if (key === "vline") lines.push({ xAxis: num(val), lineStyle: { type: "dashed" } });
      else if (key === "line") {
        const [x1, y1, x2, y2] = val.split(",").map(num);
        lines.push([{ coord: [x1, y1], lineStyle: { type: "solid" } }, { coord: [x2, y2] }]);
      }
      else style.color = token;
    }

    const points = [];
    for (let i = 0; i <= 200; i++) points.push([a + (b - a) * i / 200, y(a + (b - a) * i / 200, k)]);

    // ponytail: pole heuristic (sign flip with a jump far beyond the typical |y|), adaptive sampling if it misfires
    const abs = points.map(p => Math.abs(p[1])).filter(Number.isFinite).sort((u, v) => u - v);
    const typical = abs[Math.floor(abs.length * 0.9)] ?? 0;
    const data = [];
    points.forEach((p, i) => {
      const q = points[i - 1];
      if (q && q[1] !== null && p[1] !== null && q[1] * p[1] < 0 && Math.abs(p[1] - q[1]) > 4 * typical) {
        data.push([(p[0] + q[0]) / 2, null]);
      }
      data.push(p);
    });

    const common = { name, type: "line", showSymbol: false, color: style.color };
    series.push({ ...common, data, lineStyle: { width: style.width, type: style.type },
      areaStyle: style.fill === true ? { opacity: 0.3 } : undefined,
      markPoint: marks.length ? { symbol: "circle", symbolSize: 8, label: { show: false }, data: marks } : undefined,
      markLine: lines.length ? { symbol: "none", silent: true, label: { show: false },
        lineStyle: { color: style.color, width: 1.5 }, data: lines } : undefined });

    if (Array.isArray(style.fill)) {
      const [lo, hi] = [Math.min(...style.fill), Math.max(...style.fill)];
      const area = [[lo, y(lo, k)], ...data.filter(([x]) => x > lo && x < hi), [hi, y(hi, k)]];
      series.push({ ...common, data: area, lineStyle: { width: 0 }, areaStyle: { opacity: 0.3 } });
    }
  });

  const option = {
    backgroundColor: "transparent",
    legend: {},
    tooltip: { trigger: "axis" },
    xAxis: { type: "value", name: variable },
    yAxis,
    series
  };
  callback(`<lia-chart mode='dark' option='${JSON.stringify(option).replace(/'/g, "&#39;")}'></lia-chart>`);
}

// Runs Algebrite code line by line and prints every result into the given
// LiaScript console: as text, or as a formula after pretty(1) (pretty(0) switches
// back). Line by line keeps results and draw() charts in order.
// Returns the number of printed results.
window.algebritePretty = false;
window.algebriteRun = function(input, console, pretty) {
  window.Algebrite.setDrawHandler(window.liaChartDraw, html => console.html(html));
  let printed = 0;
  input.split("\n").forEach((line, i) => {
    const toggle = line.match(/^\s*pretty\(([01])\)\s*((#|--).*)?$/);
    if (toggle) return window.algebritePretty = toggle[1] === "1";

    const [plain, latex] = window.Algebrite.run(line, true);
    if (!plain) return;
    printed++;
    if (plain.includes("Stop:")) {
      console.error(plain);
    } else if (pretty ?? window.algebritePretty) {
      const formula = latex.replace(/^\$\$|\$\$$/g, "").replace(/"/g, "&quot;");
      const tag = pretty ? `\\tag{${i + 1}}` : "";  // line numbers only in @Algebrite.pretty
      console.html(`<lia-formula displaymode="true" formula="${tag}${formula}"></lia-formula>`);
    } else {
      console.log(plain);
    }
  });
  return printed;
}

@end

@Algebrite.pretty: <script> window.algebriteRun(String.raw`@input`, console, true); "LIA: stop" </script>


@Algebrite.repl: <script>
  send.handle("input", input => {
    console.log("=> ");
    if (!window.algebriteRun(input, console)) console.log(input);
  });

  window.algebriteRun(String.raw`@input`, console);

  "LIA: terminal"
  </script>

@Algebrite.check: <script>
  const toList = s => {
    s = s.trim();
    return s.startsWith("[") && s.endsWith("]") ? s.slice(1, -1).split(";").map(x => x.trim()) : [s];
  };
  const input = window.normalizeInputToArray(String.raw`@input`);
  const values = toList("@0");
  try {
    input.length === values.length && input.every((item, i) => item !== "" &&
      window.Algebrite.run(window.inputClean(`(${window.latexToMath(item)}) == (${values[i]})`)) === "1");
  } catch (e) {
    false;
  }
  </script>


@Algebrite.eval: <script> window.algebriteRun(String.raw`@input`, console); "LIA: stop" </script>

@Algebrite.check: <script>
  const toList = s => {
    s = s.trim();
    return s.startsWith("[") && s.endsWith("]") ? s.slice(1, -1).split(";").map(x => x.trim()) : [s];
  };
  const input = window.normalizeInputToArray(String.raw`@input`);
  const values = toList("@0");
  try {
    input.length === values.length && input.every((item, i) => item !== "" &&
      window.Algebrite.run(window.inputClean(`(${window.latexToMath(item)}) == (${values[i]})`)) === "1");
  } catch (e) {
    false;
  }
  </script>

@Algebrite.check_expression: <script>
  const input = window.normalizeInputToArray(String.raw`@input`)[0] ?? "";
  const toExpr = s => {
    const [lhs, rhs = "0"] = window.inputClean(s).split("=");
    return `(${lhs}) - (${rhs})`;
  };
  if (input.trim() === "") {
    send.lia("No input provided", [], false);
  } else {
    try {
      window.Algebrite.run(`${toExpr(window.latexToMath(input))} == ${toExpr("@0")}`) === "1";
    } catch (e) {
      false;
    }
  }
  </script>


@Algebrite.check2: <script>
  const toList = s => {
    s = s.trim();
    return s.startsWith("[") && s.endsWith("]") ? s.slice(1, -1).split(";").map(x => x.trim()) : [s];
  };
  const input = window.normalizeInputToArray(String.raw`@input`);
  const values = toList("@0");
  const tolerances = toList("@1");
  try {
    input.length === values.length && input.every((item, i) => item !== "" &&
      window.Algebrite.run(window.inputClean(`abs((${window.latexToMath(item)}) - (${values[i]})) <= (${tolerances[i] ?? tolerances[0]})`)) === "1");
  } catch (e) {
    false;
  }
  </script>


@Algebrite.check_margin: <script>
  try {
    const input = window.inputClean(window.latexToMath(window.normalizeInputToArray(String.raw`@input`)[0]));
    window.Algebrite.run(`and((@0) <= (${input}), (${input}) <= (@1))`) === "1";
  } catch (e) {
    false;
  }
  </script>


-->

# Algebrite - Template



                         --{{0}}--
Template for the Algebrite JavaScript Computer-Algebra-System (CAS)
https://algebrite.org to be used in [LiaScript](https://LiaScript.github.io) to
make Markdown code-blocks executable.

__Try it on LiaScript:__

https://liascript.github.io/course/?https://raw.githubusercontent.com/liaTemplates/algebrite/master/README.md

__See the project on Github:__

https://github.com/liaTemplates/algebrite

                         --{{1}}--
Like with other LiaScript templates, there are three ways to integrate
Algebrite, but the easiest way is to copy the defintion from
[Sec. Implementation](#implementation).

                           {{1}}
1. Load the latest macros via (this might cause breaking changes)

   `import: https://raw.githubusercontent.com/liaTemplates/algebrite/master/README.md`

   or the current version 0.6.3 via:

   `import: https://raw.githubusercontent.com/LiaTemplates/algebrite/0.6.3/README.md`

2. __Copy the definitions into your Project__

3. Clone this repository on GitHub


## More Information

Algebrite is...

* __lightweight__:    made to be simple to comprehend and extend, it only
                      depends on [BigInteger.js by Peter Olson](https://github.com/peterolson/BigInteger.js).
* __self-contained__: doesn't need connection to servers or another "backend" CAS
* __a library__:      beyond use as an interactive tool, Algebrite can be
                      embedded in your applications and extended with custom
                      functions.
* __free__:           MIT-Licenced

Function reference: http://algebrite.org/docs/latest-stable/reference.html


## `@Algebrite.eval`

These examples are taken from the website http://algebrite.org double-click onto
the listing to edit it.

``` Maxima
(3 * x - 5x)^3 * (x + x)  # 5x means 5*x

60!                       # factorial with exact big integers
```
@Algebrite.eval

The following example might take a few seconds ...

```Maxima
f=sin(t)^4-2*cos(t/2)^3*sin(t)  # define f

f=circexp(f)                    # rewrite f in exponential form

defint(f,t,0,2*pi)              # integrate over one period
```
@Algebrite.eval

### Pretty Output with `pretty(1)`

By default, `@Algebrite.eval` prints results as plain text. After `pretty(1)`,
every following result is rendered as a formula, until `pretty(0)` switches
back. The setting applies to the rest of the page, similar to `units(1)`, and it
also works in `@Algebrite.repl`. `@Algebrite.pretty` is the same as
`@Algebrite.eval` with `pretty(1)` always on.

```Maxima
expand((x+1)^3)      # plain text

pretty(1)            # results as formulas from here on

expand((x+1)^3)

sum(1/k,k,1,n)

pretty(0)            # back to plain text
```
@Algebrite.eval

Results and `draw` charts appear in the order of the lines, and errors are
shown in red.

## `@Algebrite.repl`

`@Algebrite.repl` runs the code block like `@Algebrite.eval`, but then keeps a
terminal open. Every line typed into it is evaluated with the same variables,
so definitions from the code block can be used interactively. Try `f(2)`,
`derivative(f(x),x)`, `pretty(1)` or `draw(f(x), x, -2, 2)`.

```Maxima
f(x) = x^3 - 2*x   # define a function to play with

f(1)
```
@Algebrite.repl

## Quizzes

### `@Algebrite.check`

                         --{{0}}--
Using the `@Algebrite.check` macro, you can combine this with quizzes, to compare the result of an expression with a given value with different expressions. You can for 


```
6 + 6 

[[12]]
@Algebrite.check(12)
```

                          --{{1}}--
Try out different results like `12,0`, `3*4`, etc.

    {{1}}
<div>

6 + 6

[[12]]
@Algebrite.check(12)

----

</div>



                         --{{2}}--
The same can be done with more complex expressions, try different expressions of `x ^ 2 - 1` like `-1 + x * x`.


    {{2}}
<div>

```
[[x ^ 2 - 1]]
@Algebrite.check(x^2-1)
```

----

[[x ^ 2 - 1]]
@Algebrite.check(x^2-1)

</div>


    {{3}}
$x=\;$ [[ 2/5 ]] $\;\;\wedge\;\; y=$  [[ 5/7 ]] $\;\;\wedge\;\; z=$  [[ 3/4 ]]
@Algebrite.check([ 2/5; 5/7; 3/4 ])

### `@Algebrite.check2`

                         --{{0}}--
If your result might need to cope with some rounding errors, you can use the
`@Algebrite.check2` macro, which allows you to define a tolerance value as the second parameter.

<div>

```
[[1/3]]
@Algebrite.check2(1/3,0.01)
```

----

[[1/3]]
@Algebrite.check2(1/3,0.01)

</div>

                        --{{1}}--
If you need more inputs, you can also provide lists of values as input and output:

    {{1}}
```
$a=$ [[ 1/3 ]]\
$b=$ [[ 2/3 ]]\
$c=$ [[ 3/3 ]]
@Algebrite.check2([ 1/3 ; 2/3 ; 3/3 ], [0.01 ; 0.01 ; 0.01])
```

    {{1}}
$a=$ [[ 1/3 ]]\
$b=$ [[ 2/3 ]]\
$c=$ [[ 3/3 ]]
@Algebrite.check2([ 1/3 ; 2/3 ; 3/3 ], [0.01 ; 0.01 ; 0.01])



### `@Algebrite.check_margin`

                         --{{0}}--
The `@Algebrite.check_margin` macro allows you to check if a value is within a certain range. This is useful for checking if a result is within a certain margin of error, while the first parameter defines the lower bound and the second parameter defines the upper bound.


```
-> [[ 1.5 ]] $km$
@Algebrite.check_margin(1.4, 1.6)
```

-> [[ 1.5 ]] $km$
@Algebrite.check_margin(1.4, 1.6)

### `@Algebrite.check_expression`

                          --{{0}}--
To check if an expression is equal to another expression, you can use the `@Algebrite.check_expression` macro.

```
[[x ^ 2 - 1 = 2x]]
@Algebrite.check_expression(x^2-1-2x=0)
```

----

[[x ^ 2 - 1 = 2x]]
@Algebrite.check_expression(x^2-1-2x=0)

## CAS - Tutorial

A guided tour through Algebrite's built-in function library, grouped by
topic. Every example below is a live code block using `@Algebrite.pretty`
(renders the result as a formula) or `@Algebrite.eval` (renders the result
as plain text, or as a formula after `pretty(1)`) — double-click any block to
edit it and try your own expressions. A complete alphabetical reference of every function follows
at the end.

### Comments

Everything after `#` or `--` up to the end of the line is a comment and is
ignored by Algebrite. A comment can take up a whole line or follow an
expression, and the examples in this tutorial use comments to explain each
line. There is no block comment, and `//` is not a comment but a syntax error.

```Maxima
# a comment on its own line
x + x          # a comment after an expression
y * y          -- the same with a double minus
```
@Algebrite.pretty

Because `--` starts a comment, a double minus cuts off the rest of the line.
`5--2` is read as `5`, so write `5-(-2)` instead. This also applies to answers
typed into a quiz.

```Maxima
5--2           # everything after -- is ignored
5-(-2)         # parentheses keep the second minus
```
@Algebrite.eval

### 1. Arithmetic & Simplification

| Function | Description |
|---|---|
| `add(a, b, ...)` | Sum of two or more terms |
| `multiply(a, b, ...)` | Product of two or more factors |
| `power(a, b)` | `a` raised to the power `b`, same as `a^b` |
| `simplify(expr)` | General purpose simplification |
| `rationalize(expr)` | Combines terms over a common denominator |
| `expand(expr)` | Multiplies out products and powers |
| `factor(expr)` | Factors a polynomial or integer |
| `condense(expr)` | Factors common terms out of a sum (the reverse of `expand`) |
| `float(expr)` | Numeric (floating point) evaluation |
| `min(a, b, ...)`, `max(a, b, ...)` | Smallest / largest argument |
| `log(x, b)`, `log10(x)`, `log2(x)` | Logarithm to base `b`, 10 or 2 |
| `sqrt(x)`, `cbrt(x)`, `root(x, n)` | Square, cube and `n`-th root |
| `apart(f, x)` / `partfrac(f, x)` | Partial fraction decomposition of `f` in `x` |

```Maxima
add(2,3)                 # same as 2+3

multiply(2,x)            # same as 2*x

power(x,3)               # same as x^3

simplify((x^2-1)/(x-1))  # cancels the common factor x-1

rationalize(1/x+1/y)     # one fraction over x*y

expand((x+1)^3)          # multiply out the cube

factor(x^2-1)            # difference of two squares

condense(x/2+y/2)        # pull out the common factor 1/2

float(1/3)               # decimal approximation
```
@Algebrite.pretty

`min` and `max` stay unevaluated when the order of their arguments cannot be
decided. `log(x, b)` is exact when `x` is a power of `b`, and `apart` keeps
repeated factors such as `(x-1)^2` in factored form.

```Maxima
min(3,1,2)                      # smallest argument

max(pi,3)                       # pi is larger than 3

min(x,1)                        # unevaluated, the value of x is unknown

log(8,2)                        # exact, because 8 = 2^3

log10(1000)                     # logarithm to base 10

log(x,b)                        # symbolic base

cbrt(27)                        # cube root

root(x,n)                       # n-th root

apart((5*x+1)/((x-1)*(x+2)),x)  # one fraction per linear factor

apart(1/((x-1)^2*(x+2)),x)      # the repeated factor (x-1)^2 stays factored
```
@Algebrite.pretty

### 2. Trigonometric & Hyperbolic Functions

| Function | Description |
|---|---|
| `sin`, `cos`, `tan` | Sine, cosine, tangent |
| `arcsin`, `arccos`, `arctan` | Inverse sine, cosine, tangent |
| `sinh`, `cosh`, `tanh` | Hyperbolic sine, cosine, tangent |
| `arcsinh`, `arccosh`, `arctanh` | Inverse hyperbolic sine, cosine, tangent |
| `sec`, `csc`, `cot` | Secant, cosecant, cotangent |
| `arcsec`, `arccsc`, `arccot` | Inverse secant, cosecant, cotangent |
| `sech`, `csch`, `coth` | Hyperbolic secant, cosecant, cotangent |
| `arcsech`, `arccsch`, `arccoth` | Inverse hyperbolic secant, cosecant, cotangent |
| `circexp(expr)` | Rewrites trig/hyperbolic functions in exponential form |
| `expcos(x)`, `expsin(x)` | `cos(x)`/`sin(x)` written directly in exponential form |
| `trigexpand(expr)` | Expands `sin`/`cos`/`tan` of sums and integer multiples |
| `trigsimp(expr)` | `simplify` with the trig identities applied last |

```Maxima
sin(pi/6)            # exact value at a special angle

cos(pi/3)            # exact value at a special angle

tan(pi/4)            # exact value at a special angle

arcsin(1/2)          # angle whose sine is 1/2

float(arctanh(1/2))  # numeric value

circexp(sin(x))      # sine in exponential form

expsin(x)            # the same, written directly
```
@Algebrite.pretty

Secant, cosecant and cotangent are rewritten into the basic functions, so
`sec(x)` is shown as `1/cos(x)`. Derivatives and numeric values therefore work
right away. `arccot(0)` is not covered and stops with a division by zero.

```Maxima
sec(pi/3)             # 1/cos(pi/3)

sec(x)                # shown as 1/cos(x)

derivative(sec(x),x)  # differentiates the rewritten form

csc(pi/6)             # 1/sin(pi/6)

cot(pi/4)             # cos(pi/4)/sin(pi/4)

arcsec(2)             # inverse secant

arccot(1)             # inverse cotangent

coth(x)               # shown as 1/tanh(x)
```
@Algebrite.pretty

`trigexpand` applies the addition theorems. `simplify` tries the expanded form
as well and keeps it when it is shorter:

```Maxima
trigexpand(sin(2*x))                  # double angle

trigexpand(cos(x+y))                  # addition theorem

trigexpand(cos(3*x))                  # triple angle

simplify(sin(2*x)/cos(x))             # cos(x) cancels after expanding

simplify(cos(x)^2-sin(x)^2-cos(2*x))  # an identity, so 0

trigsimp(sin(2*x)/sin(x))             # 2 cos(x)
```
@Algebrite.pretty

### 3. Calculus

| Function | Description |
|---|---|
| `derivative(f, x [,n])` | `n`-th derivative of `f` with respect to `x` (default `n=1`) |
| `integral(f, x)` | Indefinite integral of `f` with respect to `x`, see section 3.5 |
| `defint(f, x, a, b)` | Definite integral of `f` over `x` from `a` to `b` |
| `limit(f, x, a [,dir])` | Limit of `f` as `x` approaches `a`, see section 3.1 |
| `taylor(f, x, n, a)` | Taylor series of `f` around `x=a`, up to degree `n`; a Laurent series at a pole |
| `sum(f, i, a, b)` | Sum of `f` over `i` from `a` to `b`, see section 3.2 |
| `product(f, i, a, b)` | Product of `f` over `i` from `a` to `b`, see section 3.2 |
| `laplace(f, t, s)` | Laplace transform, see section 3.3 |
| `invlaplace(F, s, t)` | Inverse Laplace transform, see section 3.3 |
| `dsolve(ode, y(x) [,ics])` | Solves an ordinary differential equation, see section 3.4 |

```Maxima
derivative(sin(x)*cos(x),x)  # product rule

integral(x^2,x)              # antiderivative, without a constant

defint(x^2,x,0,1)            # area under x^2 between 0 and 1

limit(sin(x)/x,x,0)          # a classic limit

taylor(exp(x),x,3,0)         # Taylor polynomial of degree 3 around 0

sum(i,i,1,10)                # 1 + 2 + ... + 10

product(i,i,1,5)             # 1 * 2 * ... * 5
```
@Algebrite.pretty

#### 3.1 Limits & Infinity

| Function | Description |
|---|---|
| `inf`, `infinity` | Symbolic infinity, shown as $\infty$ |
| `limit(f, x, a)` | Two-sided limit, the result may be `inf` or `-inf` |
| `limit(f, x, inf)` | Limit at infinity, likewise at `-inf` |
| `limit(f, x, a, right)` | Limit from the right, `left` for the limit from the left; `1` and `-1` work as well |

Limits can be infinite, can be taken at infinity, and can be one-sided.
Functions with jumps, such as `abs`, `sgn` and `floor`, are handled on each side
separately.
Powers with the variable in base and exponent, roots at infinity and bounded
factors such as `sin(x)` are resolved too:

```Maxima
limit((1+1/n)^n,n,inf)          # the definition of e

limit((1+x)^(1/x),x,0)          # the same limit at 0

limit(sqrt(x^2+x)-x,x,inf)      # inf - inf with a root

limit(sin(x)/x,x,inf)           # bounded times vanishing

limit(1/x,x,0,right)            # one side by name
```
@Algebrite.pretty


```Maxima
limit(1/x^2,x,0)                # infinite from both sides

limit(1/x,x,0,1)                # from the right

limit(1/x,x,0,-1)               # from the left

limit(abs(x)/x,x,0,1)           # right side of the jump at 0

limit(tan(x),x,pi/2,-1)         # tan grows without bound

limit(log(x),x,0,1)             # log is only defined for x > 0

limit((2*x^2+1)/(x^2-3),x,inf)  # ratio of the leading coefficients

limit(x*sin(1/x),x,inf)         # sin(1/x) behaves like 1/x
```
@Algebrite.pretty

Arithmetic with `inf` absorbs finite numbers. Terms with an unknown symbol are
left alone, because that symbol could itself be infinite.

```Maxima
inf+1     # finite numbers are absorbed

-3*inf    # a negative factor flips the sign

1/inf     # tends to zero

inf^2     # still infinite

inf>1000  # comparisons work too

inf+x     # unevaluated, x could be -inf
```
@Algebrite.pretty

Indeterminate forms, and limits that do not exist, stop with a message instead
of returning a wrong value:

```Maxima
inf-inf              # indeterminate form

0*inf                # indeterminate form

limit(1/x,x,0)       # left and right limits differ

limit(abs(x)/x,x,0)  # jump at 0

limit(log(x),x,0)    # log is undefined for x < 0
```
@Algebrite.eval

#### 3.2 Sums in Closed Form

With a symbolic bound, `sum` returns a formula when every term is polynomial or
geometric in the index. The result is in expanded form, and `factor` turns it
into the familiar textbook form. Other terms go to Gosper's algorithm, which
finds the closed form of a sum of hypergeometric terms (polynomials times
powers, factorials and binomial coefficients of the index) or shows that there
is none. Whole rows of binomial coefficients are known too. Any other sum stays
unevaluated.

```Maxima
sum(k,k,1,n)              # closed form, expanded

factor(sum(k,k,1,n),n)    # the familiar n(n+1)/2

factor(sum(k^2,k,1,n),n)  # sum of the first n squares

sum(k,k,m,n)              # the lower bound can be symbolic too

sum(2^k,k,0,n)            # geometric sum

sum(x^k,k,0,n)            # geometric sum with a symbolic ratio

sum(2^k+k,k,1,n)          # geometric plus polynomial terms

sum(k*2^k,k,1,n)          # polynomial times power: Gosper's algorithm

sum(k*x^k,k,1,n)          # the same with a symbolic ratio

sum(k*k!,k,1,n)           # (n+1)! - 1

sum(binomial(n,k),k,0,n)  # a row of Pascal's triangle: 2^n

sum(k*binomial(n,k),k,0,n)    # n 2^(n-1)

sum(binomial(n,k)*x^k,k,0,n)  # the binomial theorem

sum(1/k,k,1,n)            # harmonic sum, no closed form
```
@Algebrite.pretty

With the upper bound `inf`, geometric series, polynomials times a power
$\sum p(k) r^k$ with $|r| < 1$, p-series $\sum 1/k^s$ (through `zeta`),
alternating p-series, the Leibniz series and its shifts, the exponential series
and telescoping sums of rational terms have closed forms. A series whose terms do not go to zero stops
with `sum: the series diverges`.

```Maxima
sum(1/2^k,k,0,inf)           # geometric series

sum(1/k^2,k,1,inf)           # the Basel problem

sum((-1)^(k+1)/k,k,1,inf)    # alternating harmonic series

sum(k/2^k,k,1,inf)           # polynomial times power: 2

sum(1/(k*(2*k+1)),k,1,inf)   # partial fractions that do not telescope: 2 - 2 log 2

sum((-1)^k/(2*k+1),k,0,inf)  # the Leibniz series: pi/4

sum(x^k/k!,k,0,inf)          # exponential series

sum(1/(k*(k+1)),k,1,inf)     # telescoping

sum(1/(k*(k+1)),k,1,n)       # telescoping with a symbolic bound
```
@Algebrite.pretty

`product` with a symbolic bound handles constants, the index, shifts of the
index and constant powers of those:

```Maxima
product(k,k,1,n)             # n!

product(2*k,k,1,n)           # 2^n n!

product(k+1,k,1,n)           # (n+1)!
```
@Algebrite.pretty

`taylor` also works where the function has a removable singularity or a pole.
Numerator and denominator are expanded separately and the series are divided,
which gives the Laurent terms:

```Maxima
taylor(sin(x)/x,x,4,0)       # removable singularity

taylor(exp(x)/x,x,3,0)       # a pole: the series starts with 1/x

taylor(x/(exp(x)-1),x,4,0)   # generates the Bernoulli numbers
```
@Algebrite.pretty

#### 3.3 Laplace Transform

`laplace(f, t, s)` transforms `f(t)` into `F(s)`; `t` and `s` can be omitted.
It covers powers of `t`, `exp`, `sin`, `cos`, `sinh`, `cosh`, `heaviside` and
`dirac`, sums and constant factors, products with `exp(a*t)` (shift theorem) and
with `t^n`, and derivatives of unknown functions. Initial values appear as
`y(0)`, `y'(0)`, `y''(0)`, and can be replaced with `subst`.

`invlaplace(F, s, t)` goes back: it splits `F` into partial fractions and
inverts powers of linear and of quadratic factors. Anything not covered, for
example a denominator with symbolic coefficients that cannot be factored,
stays unevaluated.

```Maxima
laplace(t^2)                   # 2/s^3

laplace(exp(-t)*sin(2*t))      # shift theorem

laplace(t*sin(t))              # multiplication by t

laplace(heaviside(t-2))        # delayed step

laplace(d(y(t),t))             # s Y(s) - y(0)

invlaplace(1/(s^2+2*s+5))      # completing the square

invlaplace((s+3)/(s^2+3*s+2))  # partial fractions

invlaplace(exp(-2*s)/s)        # heaviside(t-2)

invlaplace(1/(s^2+1)^2)        # repeated quadratic factor
```
@Algebrite.pretty

Solving `y'' + y = 0` with `y(0) = 0` and `y'(0) = 1`: transform, insert
the initial values, solve for `Y = laplace(y(t),t,s)` and transform back.

```Maxima
L=laplace(d(y(t),t,2)+y(t))

L=subst(1,y'(0),subst(0,y(0),L))

invlaplace(solve(subst(Y,laplace(y(t),t,s),L),Y))
```
@Algebrite.pretty

#### 3.4 Differential Equations

`dsolve(ode, y(x))` solves an ordinary differential equation for `y(x)` and
returns the right side of `y(x) = ...`, with constants `C1`, `C2`, ... Several
branches, as for `y' = x/y`, come as a list. Derivatives can be written as
`d(y(x),x)`, `d(y(x),x,2)` or `y'(x)`. It covers:

- first order, `y' = f(x,y)`: linear (integrating factor), separable,
  Bernoulli, homogeneous `y' = F(y/x)`, also about another point as in
  `y' = (x+y-3)/(x-y-1)`, exact, also after an integrating factor in `x` or in
  `y` alone, Clairaut `y = x y' + g(y')` (the lines and their envelope) and
  Riccati equations
  `y' = q0(x) + q1(x) y + q2(x) y^2` (when the linear equation of second
  order they lead to is one of the classes below)
- any order: linear equations with constant coefficients (a right side that
  `laplace` cannot transform goes to variation of parameters), Euler-Cauchy
  equations `a x^2 y'' + b x y' + c y = g(x)`, also in `(x - x0)` instead of
  `x`, and equations without `y`, such as `y'' = f(x, y')`
- second order without `x`, `y'' = f(y, y')`
- second order, linear with coefficients in `x`: Legendre, Laguerre, Hermite
  and others with a solution `exp(k x)` times a polynomial, Bessel and Airy
- systems `dsolve([eq1, eq2], [x(t), y(t)])` of linear equations with constant
  coefficients; the constants are the values at `t = 0`

Conditions follow the function, one by one or as a list: `y(0)=1`, `y'(0)=0`,
`y''(0)=2`, also at two different points (boundary values). With fewer
conditions than the order the remaining constants stay. An equation that can't
be solved for `y` stops with the implicit solution; unsupported equations stop
with a message that lists the supported classes. Solutions of Euler-Cauchy
equations are written with `log(x)`, so they are meant for `x > 0`.

```Maxima
dsolve(d(y(x),x)=a*y(x),y(x))              # C1 exp(a x)

dsolve(d(y(x),x)+y(x)/x=x^2,y(x))          # integrating factor x

dsolve(d(y(x),x)=x/y(x),y(x))              # two branches

dsolve(d(y(x),x)=y(x)*(1-y(x)),y(x))       # logistic equation

dsolve(d(y(x),x,2)+2*d(y(x),x)+5*y(x)=0,y(x))   # damped oscillation

dsolve(d(y(x),x,2)+y(x)=x,y(x))            # with a particular solution

dsolve(d(y(x),x,2)+y(x)=0,y(x),[y(0)=1,y'(0)=0])

dsolve(d(y(x),x,2)+y(x)=0,y(x),y(0)=0,y(pi/2)=1)   # boundary values

dsolve(y(x)=x*d(y(x),x)+d(y(x),x)^2,y(x))  # Clairaut

dsolve((1-x^2)*d(y(x),x,2)-2*x*d(y(x),x)+6*y(x)=0,y(x))   # Legendre

dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)+(x^2-n^2)*y(x)=0,y(x)) # Bessel

dsolve(d(y(x),x,2)+y(x)=1/cos(x),y(x))     # variation of parameters

dsolve(x^2*d(y(x),x,2)+x*d(y(x),x)-y(x)=0,y(x))    # Euler-Cauchy

dsolve((x+1)^2*d(y(x),x,2)-3*(x+1)*d(y(x),x)+4*y(x)=0,y(x))  # in x+1

dsolve(d(y(x),x)=y(x)^2-2/x^2,y(x),y(1)=2)       # Riccati

dsolve(y(x)*d(y(x),x,2)=d(y(x),x)^2,y(x))         # y'' = f(y, y')

dsolve(d(y(x),x,3)+d(y(x),x)=sec(x),y(x))         # variation of parameters

dsolve(d(y(x),x)=(y(x)^2+x*y(x)+x^2)/x^2,y(x))     # homogeneous: y = v x

dsolve(2*x*y(x)+1+(x^2+2*y(x))*d(y(x),x)=0,y(x))   # exact, two branches

dsolve([d(x(t),t)=y(t),d(y(t),t)=-x(t)],[x(t),y(t)],x(0)=1,y(0)=0)  # a system
```
@Algebrite.pretty

#### 3.5 Integrals Beyond the Table

`integral` first looks the integrand up in a table and splits rational
functions into partial fractions. When that fails it tries completing the
square, substitution, the substitutions `u = tan(x)` and `t = tan(x/2)` for
rational functions of `sin`, `cos` and `tan`, integration by parts and a few
closed forms. Logarithms come as `log(abs(...))` where the argument changes
sign, so the antiderivative is real on both sides of a pole. Integrals without an elementary
antiderivative come back as the special function they define, see section 6.

```Maxima
integral(x*cos(x^2),x)        # substitution u = x^2

integral(x^2*log(x),x)        # by parts

integral(exp(x)*sin(x),x)     # exp times trig

integral(sin(x)^2*cos(x)^3,x) # odd power: u = sin(x)

integral(1/(2+cos(x)),x)      # real arctan form

integral(1/sqrt(x^2+2*x+5),x) # completing the square

integral(1/(sin(x)+cos(x)),x) # t = tan(x/2)

integral(1/(1+sin(x)^2),x)    # u = tan(x)

integral(1/(x^3+1),x)         # one log per factor

integral(abs(x),x)            # absolute value of a linear term

integral(sin(x)/x,x)          # the sine integral Si

defint(sin(x)/x,x,0,inf)      # the Dirichlet integral

defint(1/(2+cos(x)),x,0,2*pi) # the jump of tan(x/2) at pi is added

defint(1/(1+cos(x)),x,0,4)    # a pole inside the interval stops
```
@Algebrite.pretty

#### 3.6 Piecewise Functions

`piecewise(value1, condition1, value2, condition2, ..., default)` is a function
given by cases. The conditions are tested in order and the first true one
selects its value; the last argument without a condition is the value
otherwise. With a number for `x` it gives a number, with a symbol it stays as
it is, and conditions that are decided (by numbers or by assumptions) drop out.

- `d` differentiates every branch and keeps the conditions. Whether the
  function is differentiable at a break point is not checked.
- `defint` with numeric bounds splits the interval at the break points.
  `integral` returns the continuous antiderivative. Both need break points of
  the form `x < c` with a number `c`; otherwise they stay unevaluated.
- `limit` at a break point compares both sides; `left` and `right` give the
  one-sided limits.
- `aspiecewise(expr)` rewrites `abs`, `sgn`, `heaviside` and `min`/`max` of two
  arguments as cases.

```Maxima
f(x)=piecewise(x^2,x<0,x,x<=2,4)   # x^2 left of 0, x up to 2, then 4

[f(-2),f(0),f(2),f(3)]             # values on the branches and at the break points

d(f(x),x)                          # branch by branch

defint(f(x),x,-1,3)                # 1/3 + 2 + 4

integral(f(x),x)                   # continuous antiderivative

limit(f(x),x,2,left)               # 2, from the right it is 4

aspiecewise(abs(x-1))              # absolute value written as cases

p(x)=piecewise(x,and(0<=x,x<=1),2-x,and(1<x,x<=2),0)  # a triangle density

defint(p(x),x,-inf,inf)            # total probability 1

defint(x*p(x),x,0,2)               # mean 1
```
@Algebrite.pretty

#### 3.7 Fourier Series and Fourier Transform

`fourierseries(f, x, n)` is the Fourier series of `f` on `[-pi, pi]` up to the
`n`-th harmonic, with exact coefficients. A fourth argument gives another
period: a half period `L` for the interval `[-L, L]`, or an interval `[a,b]`.
`fouriercoeff(f, x, k)` returns the pair `[a_k, b_k]`, also for a symbolic `k`
after `assume(k,integer)`. Jumps and kinks are written with `abs`, `sgn` and
`heaviside`.

```Maxima
fourierseries(x,x,3)               # sawtooth

fourierseries(abs(x),x,3)          # triangle wave: only cosines

fourierseries(sgn(x),x,5)          # square wave: only odd sines

fourierseries(x^2,x,2,1)           # period 2

fourierseries(x,x,2,[0,1])         # on the interval [0,1]

fourierseries(sin(x)^2,x,4)        # a trigonometric polynomial gives itself

assume(k,integer)

fouriercoeff(x^2,x,k)              # [4 (-1)^k / k^2, 0]
```
@Algebrite.pretty

`fourier(f, x, w)` is the Fourier transform
$F(w) = \int_{-\infty}^{\infty} f(x) e^{-i w x} dx$, without a factor
$1/\sqrt{2\pi}$, and `invfourier(F, w, x)` goes back with the factor
$1/(2\pi)$. Both work from a table like `laplace`: Gaussians, `exp(-a*abs(x))`,
rational functions, `heaviside(x)*exp(-a*x)`, pulses made of `heaviside`,
`dirac`, `sgn`, powers of `x`, `sin` and `cos`, with the shift, modulation,
scaling and derivative rules. A parameter whose sign matters, as in
`exp(-a*x^2)`, needs `assume(a,positive)`. What is not covered stays
unevaluated.

```Maxima
fourier(exp(-x^2),x,w)                       # a Gaussian stays a Gaussian

fourier(exp(-3*abs(x)),x,w)                  # 6/(9+w^2)

fourier(heaviside(x+1)-heaviside(x-1),x,w)   # rectangle: 2 sin(w)/w

fourier(dirac(x-2),x,w)                      # a shift is a phase

fourier(cos(2*x),x,w)                        # two spectral lines

invfourier(2/(1+w^2),w,x)                    # exp(-abs(x))
```
@Algebrite.pretty

### 4. Linear Algebra & Tensors

| Function | Description |
|---|---|
| `det(A)` | Determinant of a square matrix |
| `adj(A)` | Adjugate (classical adjoint) of a square matrix |
| `inv(A)` | Inverse of a square matrix |
| `transpose(A)` | Transpose of a matrix/tensor |
| `dot(A, B)` / `inner(A, B)` | Matrix (dot) product — `dot` is an alias for `inner` |
| `A*B`, `A.B` | The same matrix product written as an operator: the order matters |
| `outer(a, b)` | Outer product of two vectors |
| `contract(A)` | Sum over repeated indices (trace, for a matrix) |
| `rank(A)`, `shape(A)` | Number of axes (2 for every matrix) / the size of each axis |
| `unit(n)`, `identity(n)` | `n`&times;`n` identity matrix |
| `trace(A)` | Sum of the diagonal |
| `charpoly(A, x)` | Characteristic polynomial `det(A - x I)` |
| `rref(A)` | Reduced row echelon form |
| `norm(A)` | Euclidean norm of a vector, Frobenius norm of a matrix |
| `jacobian(f, vars)`, `gradient(f, vars)` | Derivatives of a vector or scalar `f` with respect to the list `vars` |
| `hessian(f, vars)`, `laplacian(f, vars)` | Matrix of second derivatives / its trace |
| `lu(A)` | `[L, U, P]` with `P*A = L*U`, rows are only swapped for a zero pivot |
| `qr(A)` | `[Q, R]` by Gram-Schmidt, `Q` with orthonormal columns |
| `cholesky(A)` | Lower triangular `L` with `L*transpose(L) = A` |
| `exp(A)` | Matrix exponential of a nilpotent or diagonalizable matrix |
| `nullspace(A)` | Basis of the null space, one vector per row |
| `matrixrank(A)` | Rank of a matrix, the number of pivots |
| `hilbert(n)` | `n`&times;`n` Hilbert matrix |
| `eigenval(A)`, `eigenvec(A)`, `eigen(A)` | Eigenvalues / eigenvectors of a symmetric matrix |

```Maxima
det([[1,2],[3,4]])        # 1*4 - 2*3

adj([[1,2],[3,4]])        # adjugate

inv([[1,2],[3,4]])        # adjugate divided by the determinant

transpose([[1,2],[3,4]])  # rows become columns

outer([1,2],[3,4])        # a matrix from two vectors

contract([[1,2],[3,4]])   # 1 + 4, the trace

hilbert(3)                # entries 1/(i+j-1)

A=[[1,2],[3,4]]

B=[[0,1],[1,0]]

A*B                       # matrix product

B*A                       # a different matrix

A.[1,1]                   # matrix times vector, same as dot(A,[1,1])

eigenval([[2,1],[1,2]])   # symmetric matrix
```
@Algebrite.pretty

Row reduction works on any matrix, square or not. Use `matrixrank` for the rank
in the linear algebra sense, since `rank` counts the axes of a tensor. When the
null space contains only the zero vector, `nullspace` returns that vector. The
eigenvalues of a small matrix follow exactly from its characteristic
polynomial.

```Maxima
identity(3)                           # 3x3 identity matrix

trace([[1,2],[3,4]])                  # 1 + 4

charpoly([[2,1],[1,2]],x)             # det(A - x I)

roots(charpoly([[2,1],[1,2]],x),x)    # its roots are the eigenvalues

rref([[1,2,3],[4,5,6],[7,8,9]])       # reduced row echelon form

nullspace([[1,2,3],[4,5,6],[7,8,9]])  # vectors v with A v = 0

matrixrank([[1,2],[2,4]])             # the second row is twice the first

rank([[1,2],[2,4]])                   # number of axes, not the matrix rank
```
@Algebrite.pretty

### 5. Polynomials & Number Theory

| Function | Description |
|---|---|
| `factor(p)`, `factor(p, x)`, `factorpoly(p, x)` | Factors a polynomial over the rationals, completely; also in several variables |
| `factor(n)` | Prime factors of an integer, ascending |
| `roots(p, x)`, `nroots(p)` | Exact / numeric roots of polynomial `p` |
| `coeff(p, x, n)` | Coefficient of `x^n` in polynomial `p` |
| `deg(p, x)`, `leading(p, x)` | Degree of `p` in `x` / its leading coefficient |
| `resultant(f, g, x)` | Eliminates `x` from `f=0`, `g=0`: zero exactly when they share a root in `x` |
| `groebner(polys [,vars, order])` | Reduced Gröbner basis over the rationals, `order` is `lex` (default), `grlex` or `grevlex` |
| `gcd(a, b, ...)`, `lcm(a, b, ...)` | Greatest common divisor / least common multiple |
| `binomial(n, k)` / `choose(n, k)` | Binomial coefficient (the two names are equivalent) |
| `factorial(n)` | `n!` |
| `isprime(n)`, `prime(n)`, `divisors(n)` | Primality test / the `n`-th prime / all divisors of `n` |
| `nextprime(n)`, `primes(n)` | The smallest prime above `n` / all primes up to `n` |
| `totient(n)` | Euler's totient: how many of `1..n` are coprime to `n` |
| `powermod(a, b, m)` | `a^b mod m`, the modular inverse for `b = -1` |
| `fibonacci(n)`, `harmonic(n)`, `bernoulli(n)` | Fibonacci number / `1+1/2+...+1/n` / Bernoulli number |
| `cfrac(x)`, `cfrac(x, n)` | Continued fraction of a rational / the first `n` terms for any number |

`factor` finds every irreducible factor with rational coefficients, whatever
its degree, and also factors polynomials in several variables. Without a
variable it takes `x`, `y`, `z`, `t` or `s` if present, else the first symbol.
Integers are split with trial division and Pollard's rho method, which finds
prime factors of up to about 14 digits within seconds; beyond that the time
limit (section 10) stops the attempt.

```Maxima
factor(x^10-1)                # cyclotomic factors of degree 4

factor(x^6+x^5+x^4+3*x^3+x^2+x+1)   # two cubic factors

factor(x^4+4)                 # Sophie Germain

factor(x^2+2*x*y+y^2-z^2)     # several variables

factor(x^3+y^3+z^3-3*x*y*z)

factor(a^2-b^2)               # no x, y, z: the first symbol is the variable

factor(2^67-1)                # 193707721 * 761838257287

factorpoly(x^2-1,x)   # factors in x

roots(x^2-5*x+6,x)    # exact roots

coeff(x^2+3*x+5,x,1)  # coefficient of x^1

deg(x^3+2*x,x)        # highest power of x

resultant(x^2+y^2-1,x-y,y)  # eliminates y: the circle meets y=x where 2x^2=1

groebner([x*y-1,x-y],[x,y])  # lex: x = y, y^2 = 1

groebner([x^2+y^2+z^2=1,x=y,y=z])  # triangular: last element only in z

groebner([x^3-2*x*y,x^2*y-2*y^2+x],[x,y],grlex)

gcd(12,18)            # greatest common divisor

lcm(4,6)              # least common multiple

binomial(5,2)         # 5 choose 2

factorial(6)          # same as 6!

isprime(17)           # 1 means prime

divisors(12)          # all divisors

prime(5)              # the 5th prime number
```
@Algebrite.pretty

### 6. Complex Numbers & Special Functions

| Function | Description |
|---|---|
| `real(z)`, `imag(z)` | Real / imaginary part of a complex number |
| `conj(z)` | Complex conjugate |
| `arg(z)`, `abs(z)` | Argument (angle) / modulus of a complex number |
| `polar(z)`, `rect(z)` | Rewrites `z` in polar (`exp` form) / rectangular (`a+b*i`) form |
| `erf(x)`, `erfc(x)` | Error function and its complement |
| `Gamma(x)` | Gamma function |
| `besselj(n, x)`, `bessely(n, x)` | Bessel functions of the first / second kind of order `n` |
| `besseli(n, x)` | Modified Bessel function of the first kind of order `n` |
| `besselk(n, x)` | Modified Bessel function of the second kind of order `n`, for `x > 0` |
| `dirac(x)` | Dirac delta function |
| `heaviside(x)` | Heaviside step function, `1/2` at `x=0` |
| `hermite(n, x)`, `laguerre(n, x)`, `legendre(n, x)` | Classical orthogonal polynomials of degree `n` |
| `chebyshevt(n, x)`, `chebyshevu(n, x)` | Chebyshev polynomials of the first / second kind |
| `zeta(s)` | Riemann zeta function, exact at even and at negative integers |
| `beta(a, b)`, `digamma(x)` | Beta function / logarithmic derivative of `Gamma` |
| `lambertw(x)`, `lambertw(x, -1)` | Lambert W, the inverse of `x*exp(x)`: principal branch / the second real branch for `-1/e <= x < 0` |
| `Si(x)`, `Ci(x)`, `Ei(x)` | Sine, cosine and exponential integral |
| `fresnels(x)`, `fresnelc(x)` | Fresnel integrals of `sin(pi*t^2/2)` and `cos(pi*t^2/2)` |

```Maxima
real(2+3*i)                 # real part

imag(2+3*i)                 # imaginary part

conj(2+3*i)                 # sign of the imaginary part flips

arg(2+3*i)                  # angle in the complex plane

abs(2+3*i)                  # distance from 0

polar(2+3*i)                # modulus times exp(i*angle)

float(erf(1))               # numeric value

Gamma(1/2)                  # exact value

besselj(0,1)                # J_0 at x = 1

dirac(0)                    # delta function at 0

heaviside(x)                # step function

derivative(heaviside(x),x)  # the step differentiates to a delta

hermite(3,x)                # Hermite polynomial of degree 3

legendre(2,x)               # Legendre polynomial of degree 2
```
@Algebrite.pretty

`besselj(n, x)`, `bessely(n, x)`, `besseli(n, x)`, `besselk(n, x)` and the orthogonal polynomials `hermite(n, x)`,
`legendre(n, x)`, `laguerre(n, x)`, `chebyshevt(n, x)` take the order or degree
first and the argument last, as Maxima, Mathematica and SymPy do. The associated
forms are `legendre(n, m, x)` and `laguerre(n, k, x)`. Older versions of this
template had the argument first.

```Maxima
zeta(2)                     # pi^2/6

float(zeta(3))              # Apery's constant

lambertw(exp(1))            # W(e) = 1

float(Si(1))                # sine integral

derivative(Ei(x),x)         # exp(x)/x

beta(2,3)                   # Gamma(2)*Gamma(3)/Gamma(5)

chebyshevt(3,x)             # 4 x^3 - 3 x
```
@Algebrite.pretty

The names added in this group, as well as `gamma`, `norm`, `map`, `length` and
the other newer helpers, are not reserved: a function or variable of your own
with the same name takes precedence.

### 7. Solving Equations

| Function | Description |
|---|---|
| `solve(eq, x)` | Solves the equation `eq` for `x`: polynomial, exponential, logarithmic, trigonometric, with roots or `abs` |
| `solve(eq, x, n)` | Trigonometric equations: all solutions, with `n` for an integer |
| `solve(f < g, x)`, `solve([f < g, ...], x)` | Solves one or several inequalities in `x` |
| `solve([p1, p2, ...], [x, y, ...])` | Solves a system of polynomial equations |
| `nsolve(f, x, x0)`, `nsolve(f, x, [a,b])` | One numeric real root of any equation |

A system must be polynomial, with as many equations as variables. Equations
are written as expressions equal to zero, or with `=` or `==`.

```Maxima
solve(x^2-5*x+6,x)         # roots 2 and 3

solve(x^2-2,x)             # irrational roots

solve(x^3-6*x^2+11*x-6,x)  # cubic with three integer roots

solve(x^3-3*x+1,x)         # three real irrational roots: cosines, no complex detour
```
@Algebrite.pretty

The solution of a system lists the values in the order of the variables:

```Maxima
solve([x+y-3,x-y-1],[x,y])                  # equations written as expressions = 0

solve([x+y==3,x-y==1],[x,y])                # the same system written with ==

solve([x+y+z-6,x-y+z-2,2*x+y-z-1],[x,y,z])  # three equations, three unknowns

solve([x+y=3,x-y=1])                        # variables taken from the equations
```
@Algebrite.pretty

A nonlinear system is solved by eliminating one variable after the other with
`resultant` and substituting back. It gives one row `[x, y, ...]` per
solution, also when there is only one:

```Maxima
solve([x^2+y^2=25,x*y=12],[x,y])  # the circle meets the hyperbola in 4 points

solve([y=x^2,y=x+2],[x,y])        # parabola and line

solve([x^2+y^2=1,x=y],[x,y])      # irrational coordinates
```
@Algebrite.pretty

Without the list of variables, they are taken from the equations in the order
they first appear. With assumptions about the unknown (section 13), solutions
that contradict them are dropped.

Equations that are not polynomial are solved through the function they
contain: `exp`, `log`, `sin`, `cos`, `tan`, a root or `abs`. Every candidate is
checked in the original equation, so the false roots that squaring produces are
dropped. Trigonometric equations give the principal solutions; a third argument
names the integer of the full solution family. `x*exp(x) = c` and `x^x = c` are
solved with `lambertw`.

```Maxima
solve(exp(2*x)-3*exp(x)+2,x)   # substitute u = exp(x)

solve(2^x=8,x)                 # exponential with another base

solve(log(x)+log(x-3)=log(10),x)  # x = -2 fails the check

solve(sqrt(x+1)=x-1,x)         # squaring adds x = 0, which is dropped

solve(abs(2*x+1)=x+2,x)        # both branches hold

solve(sin(x)=1/2,x)            # principal solutions

solve(sin(x)=1/2,x,n)          # all solutions, n an integer

solve(x*exp(x)=1,x)            # Lambert W
```
@Algebrite.pretty

An inequality is solved on the real line. The answer is a comparison, `and`
of two for an interval, `or` of several pieces, `1` when it always holds and
`0` when it never does. Trigonometric inequalities are not supported.

```Maxima
solve(x^2>1,x)                       # two rays

solve(x^2<=1,x)                      # a closed interval

solve((x-1)*(x-2)*(x-3)>0,x)         # an interval and a ray

solve(1/x<1,x)                       # the pole at 0 is left out

solve(log(x)<0,x)                    # only where log is real

solve([x^2<4,x>=0],x)                # several conditions at once
```
@Algebrite.pretty

`nsolve` finds a single real root numerically, also of equations that are not
polynomial. With a start value it uses Newton's method; with an interval
`[a,b]` it uses bisection when `f(a)` and `f(b)` have different signs, and the
secant method otherwise. For all roots of a polynomial, including complex ones,
use `nroots`.

```Maxima
nsolve(cos(x)=x,x,1)    # Newton's method from x=1

nsolve(exp(x)=3,x,0)    # log(3)

nsolve(sin(x),x,[3,4])  # bisection, finds pi

nsolve(x^3+x-1)         # variable guessed, start value 0
```
@Algebrite.pretty

Systems without a unique solution, and systems that are not polynomial, stop
with a message:

```Maxima
solve([x+y-1,2*x+2*y-2],[x,y])  # the second equation is twice the first

solve([x^2+y^2=1,x^2+y^2=4],[x,y])  # two circles that never meet

solve([sin(x)=y,x=y],[x,y])     # sin(x) is not a polynomial
```
@Algebrite.eval

### 8. Logic, Comparison, Control Flow & Patterns

| Function | Description |
|---|---|
| `and(a, b, ...)`, `or(a, b, ...)`, `not(a)` | Logical AND / OR / NOT, `1` or `0` |
| `testeq`, `testgt`, `testge`, `testlt`, `testle` | `1`/`0` comparisons: equal, greater/less (than or equal); decimal numbers are compared as fractions, `0.1+0.2==0.3` is `1` |
| `test(cond, then, else)` | Returns `then` if `cond` is true, `else` otherwise |
| `if(c1, v1, c2, v2, ..., else)` | The same as `test`, under its usual name |
| `map(f, list)` | Applies the function `f` to every element |
| `table(expr, k, a, b)` | The values of `expr` for `k = a..b` as a list |
| `range(n)`, `range(a, b [,step])` | The list `1..n` / from `a` to `b` |
| `length(list)`, `append(a, b, ...)`, `sort(list)` | Number of elements / concatenation / ascending order |
| `for(body, i, a, b)` | Evaluates `body` repeatedly while `i` runs from `a` to `b` |
| `do(a, b, ...)` | Evaluates a sequence of expressions, returns the last one |
| `subst(a, x, expr)` | Substitutes `a` for `x` in `expr` |
| `pattern(from, to)` | Defines a rewrite rule, applied whenever `simplify()` runs |
| `clearpatterns` | Removes all user-defined patterns |
| `clear(x)`, `clearall` | Removes one binding / all bindings, patterns and settings |

`for`'s first argument is the loop body, not the loop variable — the
example below sums `1..5` into `s`. Wildcards in a `pattern()` template
end with an underscore, e.g. `x_`. A semicolon separates statements like a
line break.

The sign of a constant such as `pi-4` or `sqrt(2)-sqrt(3)` is taken from
certified digits, so `abs(pi-4)` is `4-pi` and `sqrt(10^20+1)>10^10` is `1`. A
constant that is zero in disguise, `2*sin(1)*cos(1)-sin(2)`, stays undecided
unless `simplify` can prove it.

A comparison that cannot be decided stays a comparison, in its simplest form:
common terms cancel and numeric factors are divided out, `x+y>y` is `x>0`. A
symbolic factor is divided out only when its sign is known (section 13).
`and`, `or` and `not` reason about the number line for each real variable:
`and(x>1,x<0)` is `0`, `or(x<1,x>=1)` is `1`, `and(x>1,x>3)` is `x>3`, and
`not(x>1)` is `x<=1`. `min` and `max` merge their numbers, `min(3,x,5)` is
`min(3,x)`, and drop what the assumptions decide.

```Maxima
sq(x)=x^2                       # a function of one's own

map(sq,[1,2,3])                 # applied to every element

table(k^2,k,1,5)                # the same values from a formula

range(0,1,1/4)                  # from 0 to 1 in steps of 1/4

sort([pi,3,sqrt(2)])            # by value

append([1,2],[3])               # one list from several

sg(x)=if(x>0,1,x<0,-1,0)        # conditions and values in pairs, then a default

map(sg,[-2,0,3])                # piecewise function on a list

a=2; b=3; a^b                   # three statements on one line
```
@Algebrite.eval

```Maxima
x+y>y                           # common terms cancel: x>0

and(x>1,x<5,x<3)                # the tighter bound stays

and(x>1,x<0)                    # never true: 0

or(x<1,x>=1)                    # always true: 1

not(and(x>1,y<2))               # De Morgan

min(3,x,5)                      # numbers are merged

abs(pi-4)                       # the sign of a constant is known

sqrt(10^20+1)>10^10             # decided with certified digits, not with a double
```
@Algebrite.eval

```Maxima
clearall                        # reset all variables and settings

and(1,1,0)                      # 0, because one argument is false

or(0,0,1)                       # 1, because one argument is true

not(0)                          # negation

testeq(2+2,4)                   # 1 means equal

testgt(5,3)                     # 1 means greater

s=0                             # start the sum at 0

for(s=s+i,i,1,5)                # add i = 1, ..., 5 to s

s                               # the result of the loop

subst(2,x,x^2+1)                # replace x by 2

pattern(sin(x_)^2+cos(x_)^2,1)  # x_ matches any expression

simplify(sin(a)^2+cos(a)^2)     # the rule applies here

clearpatterns                   # remove the rule again

clearall                        # reset all variables and settings
```
@Algebrite.eval

### 9. Units & Physical Quantities

| Function | Description |
|---|---|
| `quantity(value, unit)` | Creates a physical quantity with a unit |
| `convert(quantity, unit)` | Converts a quantity to another (compatible) unit |
| `dimensionof(quantity)` | SI base-unit dimension vector of a quantity |
| `units(0\|1)` | Toggles whether bare symbols like `m`, `kg`, `s` are treated as units |

`quantity()` works regardless of the `units()` setting; arithmetic on
quantities enforces dimensional consistency (adding metres and kilograms
is an error).

```Maxima
clearall                        # reset all variables and settings

quantity(5,m)+quantity(200,cm)  # the units are converted before adding

convert(quantity(5,m),cm)       # metres to centimetres

quantity(5,m)*quantity(2,s)     # units are multiplied too

dimensionof(quantity(5,m))      # exponents of the SI base units

units(1)                        # treat m, cm, s, ... as units

5*m+200*cm                      # works without quantity() now

units(0)                        # back to plain symbols

clearall                        # reset all variables and settings
```
@Algebrite.eval

### 10. Output & Utility Functions

| Function | Description |
|---|---|
| `numerator(x)`, `denominator(x)` | Numerator / denominator of a rational expression |
| `round(x)`, `ceiling(x)`, `floor(x)` | Rounds to the nearest / next higher / next lower integer |
| `mod(a, b)` | Remainder of `a` divided by `b`, with the sign of `b`: `mod(-7,3)` is `2` |
| `float(x)`, `float(x, n)` | Numeric value in double precision / to `n` significant digits (up to 1000) |
| `sgn(x)` | Sign of `x` (`-1`, `0` or `1`) |
| `print(...)`, `printhuman(expr)`, `printcomputer(expr)` | Prints in default / traditional math / fully explicit notation |
| `print2dascii(expr)` | Renders an expression as 2D ASCII art (fractions, exponents) |
| `printlatex(expr)` | Renders an expression as a LaTeX string — this is what powers `@Algebrite.pretty` |

`timelimit` is the number of seconds one statement may run, 20 by default. A
computation that takes longer stops with `Stop: time limit of 20 s exceeded,
see timelimit` instead of freezing the browser tab, and the next statement
works normally. `timelimit=60` allows more, `timelimit=0` switches the limit
off, `clearall` restores the default. The clock cannot interrupt a single step
of big number arithmetic, such as `isprime` of a number with thousands of
digits. For the same reason a power whose result would have more than a
million digits, `2^(10^8)`, stops at once; `powermod(a, b, m)` computes
`a^b mod m` without building the power.

```Maxima
timelimit=1          # one second per statement

factor(2^128+1)      # the smallest prime factor has 17 digits: stops

factor(2^64+1)       # fine

timelimit=20
```
@Algebrite.eval

Floating point numbers are shown with 6 decimals. Below 0.001 and from 10^15 on
they switch to scientific notation, `1.5*10^(-7)` (`1.5 \cdot 10^{-7}` in LaTeX),
so tiny values no longer look like zero. The output can be typed in again; a
trailing `...` marks a rounded value. In LaTeX, function names are set upright:
`\sin`, `\ln` for `log` (the natural logarithm), `\operatorname{erf}` for names
without a macro; one-letter names such as `f(x)` stay as they are.

`float(x, n)` first evaluates `x` exactly and then computes `n` significant
digits. It covers arithmetic, roots, `pi`, `exp`, `log`, the trigonometric and
hyperbolic functions and their inverses, `Gamma`, `erf` and `erfc`, `zeta`,
`digamma`, `Si`, `Ci`, `Ei`, `fresnels`, `fresnelc`, `lambertw`, `besselj`, `besseli` and `besselk`, also of
orders such as `1/3` (`bessely` only there or for large `x`). The digits
are for display: calculating on with the result is double precision again, so
the whole expression belongs inside `float`.

```Maxima
float(pi,50)                # 50 digits of pi

float(sqrt(2),40)           # a root

float(exp(pi*sqrt(163)),30) # almost an integer

float(sum(1/k^2,k,1,inf),30) # the exact value pi^2/6 first, then the digits
```
@Algebrite.eval

```Maxima
numerator(3/7)    # top of the fraction

denominator(3/7)  # bottom of the fraction

round(3.6)        # nearest integer

ceiling(3.2)      # next integer up

floor(3.8)        # next integer down

mod(10,3)         # remainder of 10/3

sgn(-5)           # sign of a negative number
```
@Algebrite.eval

`printhuman` and `printcomputer` show the same expression in two different
notations — one for reading, one for re-parsing:

```Maxima
printhuman(2*x^2+3*x)  # for reading
```
@Algebrite.eval

```Maxima
printcomputer(2*x^2+3*x)  # for re-parsing
```
@Algebrite.eval

```Maxima
print2dascii(2*x^2+3*x)  # exponents drawn in 2D
```
@Algebrite.eval

```Maxima
printlatex(sin(x)^2+cos(x)^2)  # LaTeX source
```
@Algebrite.eval

### 11. Plotting with `draw`

`draw` plots expressions as an interactive chart into the console of the code
block. It returns nothing, so it can be mixed freely with other expressions.

| Call | Description |
|---|---|
| `draw(f)` | Plots `f` over `x` from `-10` to `10` |
| `draw(f, t)` | Plots `f` over the variable `t` |
| `draw(f, x, a, b)` | Plots `f` over `x` from `a` to `b`, the limits may be symbolic |
| `draw([f, g, ...], x, a, b)` | Several curves in one chart, with a legend |
| `draw(f, x, a, b, "options")` | Styles the curve, see the tables below |
| `draw([f, g], x, a, b, ["options f", "options g"])` | One option string per curve |

```Maxima
draw(sin(x)/x, x, -10, 10)                 # a single curve

f(x) = x^3 - 3*x                           # user-defined functions work too
draw(f(x), x, -2, 2)

draw([sin(x), cos(x), x/3], x, -pi, pi)    # several curves with a legend
```
@Algebrite.eval

#### 11.1 Line Style

Options are words in a string, separated by spaces. A word must not contain a
space itself: write `width=3`, not `width = 3`.

| Option | Description |
|---|---|
| `red`, `blue`, `#ff8800`, ... | Line color, any CSS color name or hex code |
| `solid`, `dashed`, `dotted` | Line type (default `solid`) |
| `width=n` | Line width in pixels (default `2`) |

```Maxima
draw([sin(x), cos(x)], x, -pi, pi, ["red width=3", "blue dashed"])
```
@Algebrite.eval

Straight lines that are functions of `x`, such as a constant, a tangent or a
secant, are simply drawn as another curve:

```Maxima
f(x) = x^2
draw([f(x), 2], x, -2, 2, ["", "gray dashed"])              # horizontal line y=2
draw([f(x), 2*x-1], x, -2, 2, ["", "red dotted"])           # tangent at x=1
draw([f(x), x+2], x, -2, 3, ["", "green dashed"])           # secant through x=-1 and x=2
```
@Algebrite.eval

#### 11.2 Filled Areas

| Option | Description |
|---|---|
| `fill` | Fills the area between the curve and the x-axis |
| `fill=a..b` | Fills only between `x=a` and `x=b`, the limits may be symbolic |

A filled interval visualizes a definite integral or a probability:

```Maxima
draw(x^2, x, -1, 2, "orange fill=0..sqrt(2)")   # area of the integral below

defint(x^2, x, 0, sqrt(2))
```
@Algebrite.eval

```Maxima
# standard normal distribution, P(-1.96 < X < 1.96) is about 95 %
draw(exp(-x^2/2)/sqrt(2*pi), x, -4, 4, "fill=-1.96..1.96")
```
@Algebrite.eval

```Maxima
draw([sin(x), cos(x)], x, -pi, pi, ["fill", "dashed"])
```
@Algebrite.eval

#### 11.3 Points and Lines

| Option | Description |
|---|---|
| `mark=a` | Point on the curve at `(a, f(a))` |
| `point=x,y` | Point at `(x, y)` |
| `vline=a` | Vertical dashed line at `x=a` |
| `line=x1,y1,x2,y2` | Line segment from `(x1, y1)` to `(x2, y2)` |

These options can be repeated and take the color of their curve. The values may
be symbolic, but they must not contain a comma: `point=1,f(1)` works,
`point=1,max(2,3)` does not.

```Maxima
f(x) = x^2 - 2
draw(f(x), x, -2, 2, "mark=-sqrt(2) mark=sqrt(2) vline=0 point=0,-2")
```
@Algebrite.eval

```Maxima
# secant slope between two points of x^2
draw(x^2, x, -2, 3, "mark=-1 mark=2 line=-1,1,2,4")
```
@Algebrite.eval

#### 11.4 Axis Range and Poles

| Option | Description |
|---|---|
| `ymin=a`, `ymax=b` | Limits the visible y-range, the limits may be symbolic |

At poles, the curve is interrupted instead of connected by a vertical line.
Without `ymin`/`ymax`, the huge values next to a pole squeeze the rest of the
curve, so it is best to set the y-range there:

```Maxima
draw(tan(x), x, -2*pi, 2*pi, "ymin=-5 ymax=5")

draw(1/(x^2-1), x, -3, 3, "ymin=-5 ymax=5 vline=-1 vline=1")
```
@Algebrite.eval

### 12. Statistics & Random Numbers

| Function | Description |
|---|---|
| `mean(x1, x2, ...)` | Arithmetic mean |
| `median(x1, x2, ...)` | Median, the mean of the two middle values for an even count |
| `variance(...)`, `sd(...)` | Variance / standard deviation of a population (divides by `n`) |
| `svariance(...)`, `ssd(...)` | Variance / standard deviation of a sample (divides by `n-1`) |
| `random()`, `random(a, b)` | Random float in `[0,1)` / random integer from `a` to `b` |

The data can be given as arguments or as one vector. Results stay exact, and
symbolic data works too; `median` stays unevaluated when the order of the
values cannot be decided.

```Maxima
mean([1,2,3,4])               # 5/2

median([3,1,2])               # 2

variance([2,4,4,4,5,5,7,9])   # 4

sd([2,4,4,4,5,5,7,9])         # 2

svariance([2,4,4,4,5,5,7,9])  # 32/7, sample variance

mean([a,b])                   # symbolic

random(1,6)                   # a die roll
```
@Algebrite.pretty

### 13. Assumptions

Symbols are real numbers with an unknown sign, unless you say more. Rules that
hold only for some values are applied only when they are known to hold:
`sqrt(x^2)` is `abs(x)`, and becomes `x` once `x` is known to be positive.

| Function | Description |
|---|---|
| `assume(x, property)` | `property` is `real`, `positive`, `negative`, `nonzero`, `integer` or `complex` |
| `assume(x > 0)` | Short form, also `x < 0`, `x >= 0`, `x <= 0`, `x != 0` |
| `assumptions()` | Lists the current assumptions |
| `forget(x)`, `forget()` | Drops the assumptions about `x`, or all of them |
| `isreal(x)`, `ispositive(x)`, `isnegative(x)`, `isnonzero(x)`, `isinteger(x)` | `1` or `0`, and unevaluated when it can't be decided |

`positive` implies `real` and `nonzero`, and contradicting assumptions stop with
a message. `complex` lifts the default for one symbol: then nothing that holds
only for real values is applied to it. Assumptions act on what is evaluated
afterwards, and `clearall` forgets them all.

```Maxima
sqrt(x^2)               # abs(x): the sign of x is unknown

log(x^2)                # 2*log(abs(x))

integral(1/x,x)         # log(abs(x))

assume(x>0)

sqrt(x^2)               # now x

log(x^2)                # 2*log(x)

solve(x^2=4,x)          # only the positive root

assume(n,integer)

cos(n*pi)               # (-1)^n

ispositive(x^2+1)       # 1, for any real x
```
@Algebrite.pretty

The queries work on whole expressions, deriving what they can from the parts:

```Maxima
assume(y<0)

isnegative(y^3)         # 1

ispositive(x-1)         # stays unevaluated: unknown

isreal(sqrt(y))         # 0, the root of a negative number

assumptions()

forget()
```
@Algebrite.eval

### Function Index (A&ndash;Z)

Every function available in Algebrite expressions, alphabetically. Functions
defined as formulas over other functions, such as `sec` or `log10`, work in
expressions but are not methods of the JavaScript `Algebrite` object. `decomp`
is experimental and may misbehave.

| Function | Description |
|---|---|
| `abs(x)` | Absolute value / complex modulus |
| `add(a, b, ...)` | Sum of two or more terms |
| `adj(A)` | Adjugate of a square matrix |
| `and(a, b, ...)` | Logical AND |
| `apart(f, x)` | Partial fraction decomposition |
| `append(a, b, ...)` | One list from several lists or values |
| `approxratio(x)` | Approximates a float as a rational number |
| `arccos(x)` | Inverse cosine |
| `arccosh(x)` | Inverse hyperbolic cosine |
| `arccot(x)` | Inverse cotangent |
| `arccoth(x)` | Inverse hyperbolic cotangent |
| `arccsc(x)` | Inverse cosecant |
| `arccsch(x)` | Inverse hyperbolic cosecant |
| `arcsec(x)` | Inverse secant |
| `arcsech(x)` | Inverse hyperbolic secant |
| `arcsin(x)` | Inverse sine |
| `arcsinh(x)` | Inverse hyperbolic sine |
| `arctan(x)` | Inverse tangent |
| `arctanh(x)` | Inverse hyperbolic tangent |
| `arg(z)` | Argument (angle) of a complex number |
| `aspiecewise(expr)` | Rewrites `abs`, `sgn`, `heaviside`, `min`, `max` as `piecewise` |
| `assume(x, property)` | Assumes `x` real, positive, negative, nonzero, integer or complex |
| `assumptions()` | Lists the assumptions |
| `at(f, x, a)` | `f` at `x = a`, e.g. a derivative at a point; `y'(a)` for a function of one variable |
| `atomize(expr)` | Top-level arguments of an expression as a vector |
| `bernoulli(n)` | Bernoulli number, `B1 = -1/2` |
| `besseli(n, x)` | Modified Bessel function of the first kind of order `n` |
| `besselk(n, x)` | Modified Bessel function of the second kind of order `n` |
| `besselj(n, x)` | Bessel function of the first kind of order `n` |
| `bessely(n, x)` | Bessel function of the second kind of order `n` |
| `beta(a, b)` | Beta function `Gamma(a)*Gamma(b)/Gamma(a+b)` |
| `binding(x)` | Current value bound to a symbol |
| `binomial(n, k)` | Binomial coefficient |
| `cbrt(x)` | Cube root |
| `ceiling(x)` | Rounds up to the nearest integer |
| `cfrac(x [,n])` | Continued fraction of a rational, or the first `n` terms |
| `charpoly(A, x)` | Characteristic polynomial of a matrix |
| `chebyshevt(n, x)` | Chebyshev polynomial of the first kind |
| `chebyshevu(n, x)` | Chebyshev polynomial of the second kind |
| `check(expr)` | Evaluates a relational expression to `1`/`0` |
| `cholesky(A)` | Lower triangular `L` with `L*transpose(L) = A` |
| `choose(n, k)` | Alias for `binomial` |
| `Ci(x)` | Cosine integral |
| `circexp(expr)` | Rewrites trig/hyperbolic functions in exponential form |
| `clear(x)` | Removes the binding of a symbol |
| `clearall` | Clears all bindings, patterns and settings |
| `clearpatterns` | Removes all user-defined patterns |
| `clock(x)` | Converts a number to `exp(i*pi*n)` ("clock") form |
| `coeff(p, x, n)` | Coefficient of `x^n` in polynomial `p` |
| `cofactor(A, i, j)` | Cofactor of `A` at row `i`, column `j` |
| `condense(expr)` | Factors common terms out of a sum |
| `conj(z)` | Complex conjugate |
| `contract(A)` | Sum over repeated tensor indices |
| `convert(q, unit)` | Converts a physical quantity to another unit |
| `cos(x)` | Cosine |
| `cosh(x)` | Hyperbolic cosine |
| `cot(x)` | Cotangent |
| `coth(x)` | Hyperbolic cotangent |
| `cross(u, v)` | Cross product of two 3D vectors |
| `csc(x)` | Cosecant |
| `csch(x)` | Hyperbolic cosecant |
| `curl(v)` | Curl of a 3D vector field in `x`, `y`, `z` |
| `decomp(p, x)` | Polynomial decomposition (experimental) |
| `defint(f, x, a, b)` | Definite integral |
| `deg(p, x)` | Degree of polynomial `p` in `x` |
| `denominator(x)` | Denominator of a rational expression |
| `det(A)` | Determinant of a square matrix |
| `derivative(f, x [,n])` | `n`-th derivative of `f`, short form `d(f, x [,n])` |
| `digamma(x)` | Logarithmic derivative of `Gamma` |
| `dim(A, n)` | Size of the `n`-th axis of a tensor |
| `dimensionof(q)` | SI dimension vector of a quantity |
| `dirac(x)` | Dirac delta function |
| `div(v)` | Divergence of a 3D vector field in `x`, `y`, `z` |
| `divisors(n)` | All divisors of an integer |
| `do(a, b, ...)` | Evaluates a sequence, returns the last result |
| `dot(A, B)` | Alias for `inner` |
| `draw(f, x, a, b, options)` | Plots expressions as a chart, see section 11 |
| `dsolve(ode, y(x) [,ics])` | Solves an ordinary differential equation, see section 3.4 |
| `Ei(x)` | Exponential integral |
| `eigen(A)` | Eigenvalues and eigenvectors of a symmetric matrix |
| `eigenval(A)` | Eigenvalues of a symmetric matrix |
| `eigenvec(A)` | Eigenvectors of a symmetric matrix |
| `equals(a, b)` | Functional form of assignment, `a=b` |
| `erf(x)` | Error function |
| `erfc(x)` | Complementary error function |
| `eval(expr [,x, a])` | Evaluates an expression, optionally substituting `x=a` first |
| `exp(x)` | Exponential function `e^x` |
| `expand(expr)` | Multiplies out products and powers |
| `expcos(x)` | `cos(x)` in exponential form |
| `expsin(x)` | `sin(x)` in exponential form |
| `factor(expr)` | Factors a polynomial or integer |
| `factorial(n)` | `n!` |
| `factorpoly(p, x)` | Factors polynomial `p` over `x` |
| `fibonacci(n)` | Fibonacci number |
| `filter(expr, x)` | Removes terms containing `x`, or zeroes matching tensor entries |
| `float(x [,n])` | Numeric (floating point) evaluation |
| `floor(x)` | Rounds down to the nearest integer |
| `for(body, i, a, b)` | Repeats `body` while `i` runs from `a` to `b` |
| `fresnelc(x)` | Fresnel integral of `cos(pi*t^2/2)` |
| `fresnels(x)` | Fresnel integral of `sin(pi*t^2/2)` |
| `Gamma(x)` | Gamma function |
| `forget(x)` | Drops the assumptions about `x` (all of them without argument) |
| `fourier(f, x, w)`, `invfourier(F, w, x)` | Fourier transform and its inverse, see section 3.7 |
| `fouriercoeff(f, x, k [,L])` | Fourier coefficients `[a_k, b_k]` |
| `fourierseries(f, x, n [,L])` | Fourier series up to the `n`-th harmonic |
| `gcd(a, b, ...)` | Greatest common divisor |
| `gradient(f, vars)` | Vector of the first derivatives of `f` |
| `groebner(polys, vars, order)` | Reduced Gröbner basis (`lex`, `grlex`, `grevlex`) |
| `harmonic(n)` | Harmonic number `1+1/2+...+1/n` |
| `heaviside(x)` | Heaviside step function |
| `hermite(n, x)` | Physicists' Hermite polynomial |
| `hessian(f, vars)` | Matrix of the second derivatives of `f` |
| `hilbert(n)` | `n`&times;`n` Hilbert matrix |
| `identity(n)` | `n`&times;`n` identity matrix, same as `unit(n)` |
| `if(c1, v1, ..., else)` | The same as `test` |
| `imag(z)` | Imaginary part of a complex number |
| `component(A, i, ...)` | Accesses a component of a tensor by index |
| `inf` | Symbolic infinity |
| `inner(A, B)` | Matrix / dot product |
| `integral(f, x)` | Indefinite integral |
| `inv(A)` | Inverse of a square matrix |
| `invg(x)` | Advanced special function, rarely needed directly |
| `invlaplace(F, s, t)` | Inverse Laplace transform |
| `isinteger(x)` | `1`/`0` if known (also from assumptions), else unevaluated |
| `isnegative(x)` | `1`/`0` if the sign is known, else unevaluated |
| `isnonzero(x)` | `1`/`0` if known, else unevaluated |
| `ispositive(x)` | `1`/`0` if the sign is known, else unevaluated |
| `isprime(n)` | `1` if `n` is prime, else `0` |
| `isreal(x)` | `1`/`0` if known, else unevaluated |
| `jacobian(f, vars)` | Matrix of the first derivatives of the vector `f` |
| `laguerre(n, x)`, `laguerre(n, k, x)` | Laguerre polynomial / associated Laguerre polynomial |
| `lambertw(x)`, `lambertw(x, -1)` | Lambert W, the inverse of `x*exp(x)`: principal branch / the second real branch for `-1/e <= x < 0` |
| `laplace(f, t, s)` | Laplace transform |
| `laplacian(f, vars)` | Sum of the unmixed second derivatives of `f` |
| `lcm(a, b, ...)` | Least common multiple |
| `leading(p, x)` | Leading coefficient of polynomial `p` |
| `legendre(n, x)`, `legendre(n, m, x)` | Legendre polynomial / associated Legendre function |
| `length(list)` | Number of elements of a list, rows of a matrix |
| `limit(f, x, a [,dir])` | Limit, also at `inf` and one-sided |
| `ln(x)` | Natural logarithm, same as `log(x)` |
| `log(x [,b])` | Natural logarithm, or logarithm to base `b` |
| `log10(x)` | Logarithm to base 10 |
| `log2(x)` | Logarithm to base 2 |
| `lu(A)` | `[L, U, P]` with `P*A = L*U` |
| `map(f, list)` | Applies `f` to every element |
| `matrixrank(A)` | Rank of a matrix |
| `max(a, b, ...)` | Largest argument |
| `mean(x1, x2, ...)` | Arithmetic mean |
| `median(x1, x2, ...)` | Median |
| `min(a, b, ...)` | Smallest argument |
| `mod(a, b)` | Remainder of `a` divided by `b`, with the sign of `b` |
| `multiply(a, b, ...)` | Product of two or more factors |
| `nextprime(n)` | The smallest prime above `n` |
| `norm(A)` | Euclidean / Frobenius norm |
| `not(a)` | Logical negation |
| `nroots(p)` | All numeric (real and complex) roots of `p` |
| `nsolve(f, x, x0)` | One numeric real root of an equation |
| `nullspace(A)` | Basis of the null space of a matrix |
| `number(x)` | `1` if `x` is a number, else `0` |
| `numerator(x)` | Numerator of a rational expression |
| `operator(f)` | Marks a symbol as an operator (advanced) |
| `or(a, b, ...)` | Logical OR |
| `outer(a, b)` | Outer product of two vectors |
| `partfrac(f, x)` | Alias for `apart` |
| `pattern(from, to)` | Defines a rewrite rule used by `simplify()` |
| `patternsinfo()` | Lists all currently defined patterns |
| `piecewise(v1, c1, ..., default)` | Function given by cases, see section 3.6 |
| `polar(z)` | Rewrites a complex number in polar form |
| `power(a, b)` | `a^b` |
| `powermod(a, b, m)` | `a^b mod m`, the modular inverse for negative `b` |
| `prime(n)` | The `n`-th prime number |
| `primes(n)` | All primes up to `n` |
| `print(...)` | Prints one or more expressions |
| `print2dascii(expr)` | Renders an expression as 2D ASCII art |
| `printcomputer(expr)` | Prints in fully explicit ("computer") notation |
| `printlatex(expr)` | Renders an expression as a LaTeX string |
| `printlist(list)` | Prints a list/tensor entry by entry |
| `printhuman(expr)` | Prints in traditional human-readable notation |
| `product(f, i, a, b)` | Product of `f` over `i` from `a` to `b` |
| `qr(A)` | `[Q, R]` by Gram-Schmidt |
| `quantity(value, unit)` | Creates a physical quantity with a unit |
| `quote(expr)` | Returns `expr` unevaluated |
| `quotient(a, b)` | Quotient of `a` divided by `b` |
| `random()`, `random(a, b)` | Random float in `[0,1)` / random integer from `a` to `b` |
| `range(n)`, `range(a, b [,step])` | List of numbers |
| `rank(A)` | Number of axes of a tensor, see `matrixrank` for matrices |
| `rationalize(expr)` | Combines terms over a common denominator |
| `real(z)` | Real part of a complex number |
| `resultant(f, g, x)` | Eliminates `x`: zero exactly when `f` and `g` share a root in `x` |
| `rect(z)` | Rewrites a complex number in rectangular form |
| `root(x, n)` | `n`-th root |
| `roots(p, x)` | Rational/exact roots of polynomial `p` |
| `round(x)` | Rounds to the nearest integer |
| `rref(A)` | Reduced row echelon form |
| `sd(x1, x2, ...)` | Standard deviation of a population |
| `sec(x)` | Secant |
| `sech(x)` | Hyperbolic secant |
| `shape(A)` | Dimensions of a tensor, as a list |
| `sgn(x)` | Sign of `x` |
| `Si(x)` | Sine integral |
| `silentpattern(from, to)` | Like `pattern()`, without a confirmation printout |
| `simplify(expr)` | General purpose simplification |
| `sin(x)` | Sine |
| `sinh(x)` | Hyperbolic sine |
| `solve(eq, x [,n])` | Solves an equation or inequality, or a system of polynomial equations given as lists |
| `sort(list)` | Ascending order |
| `sqrt(x)` | Square root |
| `ssd(x1, x2, ...)` | Standard deviation of a sample |
| `stop(msg)` | Aborts evaluation with an error message |
| `subst(a, x, expr)` | Substitutes `a` for `x` in `expr` |
| `sum(f, i, a, b)` | Sum of `f` over `i` from `a` to `b`, closed form for symbolic bounds |
| `svariance(x1, x2, ...)` | Variance of a sample (divides by `n-1`) |
| `symbolsinfo()` | Lists all currently bound symbols |
| `table(expr, k, a, b)` | Values of `expr` for `k = a..b` |
| `tan(x)` | Tangent |
| `tanh(x)` | Hyperbolic tangent |
| `taylor(f, x, n, a)` | Taylor series of `f` around `x=a`, degree `n` |
| `test(cond, then, else)` | Returns `then` or `else` depending on `cond` |
| `testeq(a, b)` | `1` if `a=b`, else `0` |
| `testge(a, b)` | `1` if `a>=b`, else `0` |
| `testgt(a, b)` | `1` if `a>b`, else `0` |
| `testle(a, b)` | `1` if `a<=b`, else `0` |
| `testlt(a, b)` | `1` if `a<b`, else `0` |
| `totient(n)` | Euler's totient function |
| `trace(A)` | Sum of the diagonal of a matrix |
| `transpose(A)` | Transpose of a matrix/tensor |
| `trigexpand(expr)` | Expands trig functions of sums and multiples |
| `trigsimp(expr)` | Simplification with trig identities |
| `unit(n)` | `n`&times;`n` identity matrix |
| `units(0\|1)` | Toggles bare unit symbols on/off |
| `variance(x1, x2, ...)` | Variance of a population (divides by `n`) |
| `zero(n)` | Zero vector of length `n` |
| `zeta(s)` | Riemann zeta function |

## Implementation

                         --{{0}}--
Compared to other macros, using Algebrite is actually quite simple. The two
lines below are sufficient, the first one


``` html
script:   dist/index.js

@onload
window.inputClean = function(input) {
  const commas = [",", "‚", "﹐", "，", "､"];
  for(let i=0; i<commas.length; i++) {
    input = input.replace(new RegExp("\\" + commas[i], "g"), ".");
    input = input.replace(/(\d+(?:\.\d+)?)\s*%/g, (_, num) => (parseFloat(num) / 100).toString());
  }

  input = input.replace(/\\/g, "/");

  return input;
}
@end

@Algebrite.eval: <script> window.Algebrite.run(`@input`) </script>

@Algebrite.check: <script>
  let input = `@input`;
  
  try {
    const json = JSON.parse(input);
    if (typeof json === "string") {
      input = [json.trim()];
    } else {
      input = json.map(item => item.trim());
    }
  } catch (e) {
    input = [input.trim()];
  }

  if (input.length == 0) {
    send.lia("No input provided",[],false);
  }

  input = input.map(item => window.latexToMath(item));

  let output = "@0".trim();

  if(output.startsWith("[") && output.endsWith("]")) {
    output = output.slice(1, -1).split(";").map(item => item.trim());
  } else {
    output = [output];
  }

  let rslt = true;
  for (let i=0; i<input.length; i++) {
    if (input[i] == "") {
        rslt = false;
        break;
    }
    try {
      let expression = `(${input[i]}) - (${output[i]}) == 0`;
      expression = window.inputClean(expression);
      let result = window.Algebrite.simplify(expression);

      window.console.warn("Result:", result);
      if (!result.q.a || result.q.a.value != 1n ) {
        rslt = false;
        break;
      }
    } catch(e) {
      rslt = false;
      break;
    }
    rslt;
  }
  </script>

@Algebrite.check_expression: <script>
  let input = `@input`;
  
  try {
    const json = JSON.parse(input);
    if (Array.isArray(json)) {
      input = json[0];
    } 
  } catch (e) {}
  input = input.trim();
  input = window.latexToMath(input);

  if (input.length == 0) {
    send.lia("No input provided",[],false);
  } else {
    try {
      let solution = window.inputClean("@0");
      solution = solution.split("=");
      solution = solution[0] + "-" + solution[1];

      let expression = window.inputClean("@input");
      expression = expression.split("=");

      expression = expression[0] + "-" + expression[1];

      let result = window.Algebrite.run(`${solution} - (${expression})`);

      result == "0";
    } catch(e) {
      false;
    }
  }
  </script>

@Algebrite.check2: <script>
  let input = `@input`;
  
  try {
    const json = JSON.parse(input);
    if (typeof json === "string") {
      input = [json.trim()];
    } else {
      input = json.map(item => item.trim());
    }
  } catch (e) {
    input = [input.trim()];
  }

  if (input.length == 0) {
    send.lia("No input provided",[],false);
  }

  input = input.map(item => window.latexToMath(item));

  let lowerBounds = "@0".trim();
  let upperBounds = "@1".trim();

  if(lowerBounds.startsWith("[") && lowerBounds.endsWith("]")) {
    lowerBounds = lowerBounds.slice(1, -1).split(";").map(item => item.trim());
  } else {
    lowerBounds = [lowerBounds];
  }

  if(upperBounds.startsWith("[") && upperBounds.endsWith("]")) {
    upperBounds = upperBounds.slice(1, -1).split(";").map(item => item.trim());
  } else {
    upperBounds = [upperBounds];
  }

  let rslt = true;
  for (let i=0; i<input.length; i++) {
    if (input[i] == "") {
        rslt = false;
        break;
    }
    try {
      let expression = `abs((${input[i]}) - (${lowerBounds[i]})) < ${upperBounds[i]}`;
      expression = window.inputClean(expression);
      let result = window.Algebrite.simplify(expression);

      window.console.warn("Result:", result);
      if (!result.q.a || result.q.a.value != 1n ) {
        rslt = false;
        break;
      }
    } catch(e) {
      rslt = false;
      break;
    }
    rslt;
  }
  </script>

@Algebrite.check_margin: <script>
  let input = `@input`; 
  try {
    const json = JSON.parse(input);
    if (Array.isArray(json)) {
      input = json[0];
    } 
  } catch (e) {}

  input = input.trim();

  if (input.length == 0) {
    send.lia("No input provided",[],false);
  } else {
    try {
      let expression = window.inputClean(window.latexToMath(input));
      expression = `and((@0) <= (${expression}), (${expression}) <= (@1))`;
      let result = window.Algebrite.simplify(expression);
      result == "1";
    } catch(e) {
      false;
    }
  }
  </script>
```

                         --{{1}}--
If you want to minimize loading effort in your LiaScript project, you can also
copy this code and paste it into your main comment header, see the code in the
raw file of this document.

{{1}} https://raw.githubusercontent.com/liaTemplates/algebrite/master/README.md
