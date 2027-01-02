import { describe, expect, test } from 'bun:test'

import { isEqual } from 'es-toolkit'
import * as v from 'valibot'
import { Expression, expr, matrix, quantity, vector } from '.'
import { takeSymapiRequests } from '../../symapi.testing'
import { decrypt } from '../crypto'
import { withDecimalComma } from './form'
import { writeLatex } from './substitution'

type Test<T = unknown> = {
  desc: string
  promise: () => Promise<T> | T
  result: T
}

function define<T extends Test>(test: T) {
  return test
}

const components = (u: ReturnType<typeof vector>) => u.components.map((c) => c.N())

describe('expression', () => {
  test.each<Test>([
    define({
      desc: 'abs: |-5| != -5',
      promise: () => expr(-5).abs().isEqual(-5),
      result: false,
    }),
    define({
      desc: 'abs: |1 + i| = sqrt(2)',
      promise: () => expr('1 + i').abs().isEqual('\\sqrt{2}'),
      result: true,
    }),
    define({
      desc: 'abs: |i| = 1',
      promise: () => expr('i').abs().isEqual(1),
      result: true,
    }),
    define({
      desc: 'apply: evaluates instructions (expand)',
      promise: () =>
        expr('(x + 1)^2')
          .expand()
          .apply()
          .then((e) => e.isExpanded()),
      result: true,
    }),
    define({
      desc: 'arg: arg(1 + i) = pi/4',
      promise: () => expr('1 + i').arg().isEqual('\\frac{\\pi}{4}'),
      result: true,
    }),
    define({
      desc: 'args: xy',
      promise: () => expr('xy').args(),
      result: ['x', 'y'],
    }),
    define({
      desc: 'isPolynomial: in all its symbols, as written',
      promise: () =>
        Promise.all([
          expr('ax^2 + b').isPolynomial(),
          expr('\\frac{x^2 - 1}{x - 1}').isPolynomial(),
          expr('\\frac{x}{a}').isPolynomial(),
          expr('\\frac{x}{a}').isPolynomial('x'),
        ]),
      result: [true, false, false, true],
    }),
    define({
      desc: 'findSquareRoot: of a perfect square, with parameters',
      promise: async () =>
        Promise.all([
          (await expr('x^2 - 6x + 9').findSquareRoot())?.isEqual('x - 3'),
          (await expr('a^2 x^2').findSquareRoot())?.isEqual('ax'),
          expr('x^2 + 1').findSquareRoot(),
        ]),
      result: [true, true, null],
    }),
    define({
      desc: 'terms: of the expanded expression, highest degree first',
      promise: async () => {
        const [product, number] = await Promise.all([expr('2x(3x + 2)').terms(), expr(5).terms()])
        return Promise.all([...product.map((t, i) => t.isEqual(['6x^2', '4x'][i]!)), number.length])
      },
      result: [true, true, 1],
    }),
    define({
      desc: 'termsGcd: what every term has in common, symbols included',
      promise: async () =>
        Promise.all([
          (await expr('6x^2 + 4x').termsGcd()).isEqual('2x'),
          (await expr('ax^2 + ax').termsGcd()).isEqual('ax'),
          (await expr('x^2 - 5x + 6').termsGcd()).isEqual(1),
        ]),
      result: [true, true, true],
    }),
    define({
      desc: 'unknowns: symbols other than constants',
      promise: () => expr('ax^2 + \\pi').unknowns(),
      result: ['a', 'x'],
    }),
    define({
      desc: 'checkRoot: 0 is not a root of 1/x',
      promise: () => expr('\\frac{1}{x}').checkRoot(0),
      result: false,
    }),
    define({
      desc: 'checkRoot: 0 is not a root of x^2 + 1',
      promise: () => expr('x^2 + 1').checkRoot(0),
      result: false,
    }),
    define({
      desc: 'checkRoot: 2 is a root of x^2 - 5x + 6',
      promise: () => expr('x^2 - 5x + 6').checkRoot(2),
      result: true,
    }),
    define({
      desc: 'checkRoot: i is a root of x^2 + 1',
      promise: () => expr('x^2 + 1').checkRoot('i'),
      result: true,
    }),
    define({
      desc: 'checkRoot: in another variable',
      promise: () => expr('y - 3').checkRoot(3, 'y'),
      result: true,
    }),
    define({
      desc: "checkRoot: works on derivatives (2 is a root of (x^2 - 4x)')",
      promise: () => expr('x^2 - 4x').diff().checkRoot(2),
      result: true,
    }),
    define({
      desc: 'conj: conj(1 + i) = 1 - i',
      promise: () => expr('1 + i').conj().isEqual('1 - i'),
      result: true,
    }),
    define({
      desc: 'count: counts nested occurrences',
      promise: () => expr('\\frac{\\sin x}{x}').count('x'),
      result: 2,
    }),
    define({
      desc: 'count: e must be counted by its sanitized name',
      promise: () => [expr('e^x').count('e'), expr('e^x').count('ExponentialE')],
      result: [0, 1],
    }),
    define({
      desc: 'count: x appears twice in x^2 + x + 1',
      promise: () => expr('x^2 + x + 1').count('x'),
      result: 2,
    }),
    define({
      desc: 'count: y does not appear in x^2',
      promise: () => expr('x^2').count('y'),
      result: 0,
    }),
    define({
      desc: 'degree: 0 has degree -Infinity',
      promise: () => expr(0).degree(),
      result: -Infinity,
    }),
    define({
      desc: 'degree: a constant has degree 0',
      promise: () => expr(5).degree(),
      result: 0,
    }),
    define({
      desc: 'degree: in another variable',
      promise: () => expr('x^2 y^3').degree('y'),
      result: 3,
    }),
    define({
      desc: 'degree: in the variable given',
      promise: () => expr('x^2 y^3').degree('x'),
      result: 2,
    }),
    define({
      desc: 'degree: of an unexpanded polynomial',
      promise: () => expr('(x + 1)^2').degree(),
      result: 2,
    }),
    define({
      desc: 'degree: x^2 - x^2 has degree -Infinity',
      promise: () => expr('x^2 - x^2').degree(),
      result: -Infinity,
    }),
    define({
      desc: 'degree: x^3 + x has degree 3',
      promise: () => expr('x^3 + x').degree(),
      result: 3,
    }),
    define({
      desc: 'delta: [x^2]_1^3 = 8',
      promise: () => expr('x^2').delta('x', 1, 3).isEqual(8),
      result: true,
    }),
    define({
      desc: 'delta: equal bounds give 0',
      promise: () => expr('x^2').delta('x', 2, 2).isEqual(0),
      result: true,
    }),
    define({
      desc: "diff: (x^2)' at x = 3 is 6",
      promise: () => expr('x^2').diff('x', 3).isEqual(6),
      result: true,
    }),
    define({
      desc: 'diff: at a json point',
      promise: () => expr('x^3').diff('x', ['Add', 1, 1]).isEqual(12),
      result: true,
    }),
    define({
      desc: 'diff: d/dt t^3 = 3t^2',
      promise: () => expr('t^3').diff('t').isEqual('3t^2'),
      result: true,
    }),
    define({
      desc: 'diff: of a constant is 0',
      promise: () => expr(5).diff().isEqual(0),
      result: true,
    }),
    define({
      desc: 'diff: twice',
      promise: () => expr('x^3').diff().diff().isEqual('6x'),
      result: true,
    }),
    define({
      desc: 'diff: with respect to an absent variable is 0',
      promise: () => expr('x^2').diff('y').isEqual(0),
      result: true,
    }),
    define({
      desc: 'divide: (6x^2 + 4x) / 2x = 3x + 2',
      promise: () => expr('6x^2 + 4x').divide('2x').isEqual('3x + 2'),
      result: true,
    }),
    define({
      desc: 'encrypt: decrypts back to the latex',
      promise: () => expr('x + 1').encrypt().then(decrypt),
      result: 'x+1',
    }),
    define({
      desc: 'evaluate: 2 + 3 = 5',
      promise: () => expr('2 + 3').evaluate().json,
      result: 5,
    }),
    define({
      desc: 'factors: as written, without parentheses, signs and exponents',
      promise: () =>
        [expr('2(x^2 - 4)'), expr('-(x - 1)^2 (x + 2)'), expr('x + 1')].map((e) =>
          e.factors().map((f) => f.toString()),
        ),
      result: [
        ['2', '["Subtract",["Power","x",2],4]'],
        ['["Subtract","x",1]', '["Add","x",2]'],
        ['["Add","x",1]'],
      ],
    }),
    define({
      desc: 'expand: (x + 1)^2 = x^2 + 2x + 1',
      promise: () => expr('(x + 1)^2').expand().latex(),
      result: 'x^2+2x+1',
    }),
    define({
      desc: 'expr(undefined) is undefined',
      promise: () => expr(undefined),
      result: undefined,
    }),
    define({
      desc: 'factor: factor(x^2 - 1) is factored',
      promise: () => expr('(x - 1)(x + 1)').isFactored(),
      result: true,
    }),
    define({
      desc: 'func: xy',
      promise: () => expr('xy').func(),
      result: 'InvisibleOperator',
    }),
    define({
      desc: 'functions: arcsin',
      promise: () => expr('\\arcsin 1').isEqual('\\frac{\\pi}{2}'),
      result: true,
    }),
    define({
      desc: 'functions: factorial',
      promise: () => expr('5!').isEqual(120),
      result: true,
    }),
    define({
      desc: 'functions: hyperbolic',
      promise: () => expr('\\cosh^2 x - \\sinh^2 x').isEqual(1),
      result: true,
    }),
    define({
      desc: 'functions: ln is natural',
      promise: () => expr('\\ln e').isEqual(1),
      result: true,
    }),
    define({
      desc: 'functions: log is base 10',
      promise: () => expr('\\log 100').isEqual(2),
      result: true,
    }),
    define({
      desc: 'functions: log_2',
      promise: () => expr('\\log_2 8').isEqual(3),
      result: true,
    }),
    define({
      desc: 'functions: nth root',
      promise: () => expr('\\sqrt[3]{8}').isEqual(2),
      result: true,
    }),
    define({
      desc: 'functions: sec',
      promise: () => expr('\\sec x').isEqual('\\frac{1}{\\cos x}'),
      result: true,
    }),
    define({
      desc: 'geq: 3 >= 3',
      promise: () => expr(3).geq(3),
      result: true,
    }),
    define({
      desc: 'geq: x^2 >= 0',
      promise: () => expr('x^2').geq(0),
      result: true,
    }),
    define({
      desc: 'gt: 3 > 3 is false',
      promise: () => expr(3).gt(3),
      result: false,
    }),
    define({
      desc: 'gt: e^x > 0',
      promise: () => expr('e^x').gt(0),
      result: true,
    }),
    define({
      desc: 'gt: x > 0 is undecidable',
      promise: () => expr('x').gt(0),
      result: undefined,
    }),
    define({
      desc: 'hasSymbol: 2 + 3 has no symbol',
      promise: () => expr('2 + 3').hasSymbol(),
      result: false,
    }),
    define({
      desc: 'hasSymbol: x + 1 has a symbol',
      promise: () => expr('x + 1').hasSymbol(),
      result: true,
    }),
    define({
      desc: 'hasSymbol: constants are not symbols',
      promise: () => ['2\\pi', 'e^2', '3 + 2i', '\\frac{\\pi}{2}'].map((s) => expr(s).hasSymbol()),
      result: [false, false, false, false],
    }),
    define({
      desc: 'hasSymbol: constants given as MathJSON are not symbols',
      promise: () => expr(['Add', 'Pi', 'ExponentialE']).hasSymbol(),
      result: false,
    }),
    define({
      desc: 'imaginary: Im(3 + 4i) = 4',
      promise: () => expr('3 + 4i').imaginary().isEqual(4),
      result: true,
    }),
    define({
      desc: 'in: -2 is not in N',
      promise: () => expr(-2).in('\\N'),
      result: false,
    }),
    define({
      desc: 'in: 1/2 is in [0, 1]',
      promise: () => expr('\\frac{1}{2}').in(['Interval', 0, 1]),
      result: true,
    }),
    define({
      desc: 'in: 1/2 is not in Z',
      promise: () => expr('\\frac{1}{2}').in('\\Z'),
      result: false,
    }),
    define({
      desc: 'in: 2 is in N',
      promise: () => expr(2).in('\\N'),
      result: true,
    }),
    define({
      desc: 'in: 3 is not in {1, 2}',
      promise: () => expr(3).in('\\{1, 2\\}'),
      result: false,
    }),
    define({
      desc: 'in: closed bound is included in [0, 1)',
      promise: () => expr(0).in('[0, 1)'),
      result: true,
    }),
    define({
      desc: 'in: i is not in R',
      promise: () => expr('i').in('\\R'),
      result: false,
    }),
    define({
      desc: 'in: open bound is excluded from ]0, 1[',
      promise: () => expr(1).in(']0, 1['),
      result: false,
    }),
    define({
      desc: 'in: pi is not in Q',
      promise: () => expr('\\pi').in('\\Q'),
      result: false,
    }),
    define({
      desc: 'in: x in Q is undecidable',
      promise: () => expr('x').in('\\Q'),
      result: undefined,
    }),
    define({
      desc: 'in: x is in R (variables are real)',
      promise: () => expr('x').in('\\R'),
      result: true,
    }),
    define({
      desc: 'integrate: empty interval is 0',
      promise: () => expr('x').integrate('x', 0, 0).isEqual(0),
      result: true,
    }),
    define({
      desc: 'integrate: int_1^e 1/x dx = 1',
      promise: () => expr('\\frac{1}{x}').integrate('x', 1, 'e').isEqual(1),
      result: true,
    }),
    define({
      desc: 'integrate: reversed bounds flip the sign',
      promise: () => expr('x').integrate('x', 1, 0).isEqual('-\\frac{1}{2}'),
      result: true,
    }),
    define({
      desc: 'isComplexExponential: 1 + i is not',
      promise: () => expr('1 + i').isComplexExponential(),
      result: false,
    }),
    define({
      desc: 'isComplexExponential: 2 e^{i pi / 3}',
      promise: () => expr('2 e^{i \\frac{\\pi}{3}}').isComplexExponential(),
      result: true,
    }),
    define({
      desc: 'isComplexExponential: e^{-i pi / 4}',
      promise: () => expr('e^{-i \\frac{\\pi}{4}}').isComplexExponential(),
      result: true,
    }),
    define({
      desc: 'isComplexExponential: e^{i pi / 4}',
      promise: () => expr('e^{i \\frac{\\pi}{4}}').isComplexExponential(),
      result: true,
    }),
    define({
      desc: 'isComplexPolar: 2 (cos(pi/3) + i sin(pi/3))',
      promise: () =>
        expr(
          '2 \\left(\\cos\\left(\\frac{\\pi}{3}\\right) + i \\sin\\left(\\frac{\\pi}{3}\\right)\\right)',
        ).isComplexPolar(),
      result: true,
    }),
    define({
      desc: 'isComplexPolar: cos 1 + i sin 1',
      promise: () => expr('\\cos 1 + i \\sin 1').isComplexPolar(),
      result: true,
    }),
    define({
      desc: 'isComplexPolar: cos 1 + i sin 2 is not',
      promise: () => expr('\\cos 1 + i \\sin 2').isComplexPolar(),
      result: false,
    }),
    define({
      desc: 'isComplexRectangular: (1 + i)^2 is not',
      promise: () => expr('(1 + i)^2').isComplexRectangular(),
      result: false,
    }),
    define({
      desc: 'isComplexRectangular: -i',
      promise: () => expr('-i').isComplexRectangular(),
      result: true,
    }),
    define({
      desc: 'isComplexRectangular: 1 + 2i',
      promise: () => expr('1 + 2i').isComplexRectangular(),
      result: true,
    }),
    define({
      desc: 'isComplexRectangular: 3',
      promise: () => expr(3).isComplexRectangular(),
      result: true,
    }),
    define({
      desc: 'isEqual with error: applies sympy instructions first',
      promise: () => expr('x^2').diff('x', 3).isEqual(6, { tolerance: 0.01 }),
      result: true,
    }),
    define({
      desc: 'isEqual with error: bound is inclusive',
      promise: () => expr(1).isEqual(1.5, { tolerance: 0.5 }),
      result: true,
    }),
    define({
      desc: 'isEqual with error: complex numbers use the modulus',
      promise: () => expr('i').isEqual('2i', { tolerance: 0.1 }),
      result: false,
    }),
    define({
      desc: 'isEqual with error: different symbols are not equal',
      promise: () => expr('x').isEqual('y', { tolerance: 0.1 }),
      result: false,
    }),
    define({
      desc: 'isEqual with error: pi does not equal 3.1 ± 0.01',
      promise: () => expr('\\pi').isEqual(3.1, { tolerance: 0.01 }),
      result: false,
    }),
    define({
      desc: 'isEqual with error: pi equals 3.14 ± 0.01',
      promise: () => expr('\\pi').isEqual(3.14, { tolerance: 0.01 }),
      result: true,
    }),
    define({
      desc: 'isEqual: (x - 2)(x - 3) = x^2 - 5x + 6',
      promise: () => expr('(x - 2)(x - 3)').isEqual('x^2 - 5x + 6'),
      result: true,
    }),
    define({
      desc: 'isEqual: 1 + i = sqrt(2) e^{i pi / 4}',
      promise: () => expr('1 + i').isEqual('\\sqrt{2} e^{i \\frac{\\pi}{4}}'),
      result: true,
    }),
    define({
      desc: 'isEqual: 1/3 != 0.333',
      promise: () => expr('\\frac{1}{3}').isEqual(0.333),
      result: false,
    }),
    define({
      desc: 'isEqual: accepts a promise',
      promise: () => expr('x + x').isEqual(Promise.resolve('2x')),
      result: true,
    }),
    define({
      desc: 'isEqual: cos x + i sin x = e^{i x}',
      promise: () => expr('\\cos x + i \\sin x').isEqual('e^{i x}'),
      result: true,
    }),
    define({
      desc: 'isEqual: decimals are exact (0.1 + 0.2 = 0.3)',
      promise: () => expr('0.1 + 0.2').isEqual('0.3'),
      result: true,
    }),
    define({
      desc: 'isEqual: diff((x - 2)(x - 3)) = 2x - 5',
      promise: () => expr('(x - 2)(x - 3)').diff().isEqual('2x - 5'),
      result: true,
    }),
    define({
      desc: 'isEqual: i^2 = -1',
      promise: () => expr('i^2').isEqual(-1),
      result: true,
    }),
    define({
      desc: 'isEqual: int x dx = x^2 / 2',
      promise: () => expr('x').integrate().isEqual('\\frac{x^2}{2}'),
      result: true,
    }),
    define({
      desc: 'isEqual: int_0^1 x dx = 1/2',
      promise: () => expr('x').integrate('x', 0, 1).isEqual('\\frac{1}{2}'),
      result: true,
    }),
    define({
      desc: 'isEqual: sin^2 x + cos^2 x = 1',
      promise: () => expr('\\sin^2{x} + \\cos^2{x}').isEqual('1'),
      result: true,
    }),
    define({
      desc: 'isEquivalent: x = 2 is equivalent to 2x = 4',
      promise: () => expr('x = 2').isEquivalent('2x = 4'),
      result: true,
    }),
    define({
      desc: 'isEquivalent: x = 2 is not equivalent to x = 3',
      promise: () => expr('x = 2').isEquivalent('x = 3'),
      result: false,
    }),
    define({
      desc: 'isExpanded: (x + 1)^2 is not expanded',
      promise: () => expr('(x + 1)^2').isExpanded(),
      result: false,
    }),
    define({
      desc: 'isExpanded: x^2 + 2x + 1 is expanded',
      promise: () => expr('x^2 + 2x + 1').isExpanded(),
      result: true,
    }),
    define({
      desc: 'isFactored: x^2 - 1 is not factored',
      promise: () => expr('x^2 - 1').isFactored(),
      result: false,
    }),
    define({
      desc: 'isEquation: an equation, not an expression or an inequality',
      promise: () => [
        expr('a^2 + b^2 = c^2').isEquation(),
        expr('a^2 + b^2').isEquation(),
        expr(5).isEquation(),
        expr('x < 2').isEquation(),
      ],
      result: [true, false, false, false],
    }),
    define({
      desc: 'negate: the opposite',
      promise: () => expr('\\sqrt{2}').negate().isEqual('-\\sqrt{2}'),
      result: true,
    }),
    define({
      desc: 'sqrt: the square root',
      promise: () => expr('3^2 + 4^2').sqrt().isEqual(5),
      result: true,
    }),
    define({
      desc: 'isSymbol: x + 1 is not a symbol',
      promise: () => expr('x + 1').isSymbol(),
      result: false,
    }),
    define({
      desc: 'isSymbol: x is a symbol',
      promise: () => expr('x').isSymbol(),
      result: true,
    }),
    define({
      desc: 'isTrue: 1 != 2',
      promise: () => expr('1 \\ne 2').isTrue(),
      result: true,
    }),
    define({
      desc: 'isTrue: 1 < 2',
      promise: () => expr('1 < 2').isTrue(),
      result: true,
    }),
    define({
      desc: 'isTrue: 2 + 2 = 4',
      promise: () => expr('2 + 2 = 4').isTrue(),
      result: true,
    }),
    define({
      desc: 'isTrue: 2 + 2 = 5 is false',
      promise: () => expr('2 + 2 = 5').isTrue(),
      result: false,
    }),
    define({
      desc: 'isTrue: 2 <= 1 is false',
      promise: () => expr('2 \\le 1').isTrue(),
      result: false,
    }),
    define({
      desc: 'isTrue: x = 2 is not always true',
      promise: () => expr('x = 2').isTrue(),
      result: false,
    }),
    define({
      desc: 'json: e and i are sanitized in json input',
      promise: () => expr(['Add', 'e', 'i']).json,
      result: ['Add', 'ExponentialE', 'ImaginaryUnit'],
    }),
    define({
      desc: 'json: e and i are sanitized in latex input',
      promise: () => expr('e^{i}').json,
      result: ['Power', 'ExponentialE', 'ImaginaryUnit'],
    }),
    define({
      desc: 'json: e is sanitized in { json } input',
      promise: () => expr({ json: 'e' }).json,
      result: 'ExponentialE',
    }),
    define({
      desc: 'json: negative numbers are parsed as Negate',
      promise: () => expr(-5).json,
      result: ['Negate', 5],
    }),
    define({
      desc: 'json: x^2',
      promise: () => expr('x^2').json,
      result: ['Power', 'x', 2],
    }),
    define({
      desc: "latex: a derivative that a student types, f'(x), shows as typed",
      promise: () => expr("f'(x) = 2x").latex(),
      result: String.raw`f^{\prime}(x)=2x`,
    }),
    define({
      desc: 'latex: a condition a student types with ≠ shows as typed',
      promise: () => expr('x \\neq 0').latex(),
      result: String.raw`x\ne0`,
    }),
    define({
      desc: "latex: (sin x)' = cos x",
      promise: () => expr('\\sin{x}').diff().latex(),
      result: String.raw`\cos{\left(x \right)}`,
    }),
    define({
      desc: 'latex: abs(simplify(x^2)) has no Simplify node',
      promise: () =>
        Promise.resolve(expr('x^2').simplify().abs().latex()).then(
          (latex) => !latex.includes('Simplify'),
        ),
      result: true,
    }),
    define({
      desc: 'latex: diff((x - 2)(x - 3)) = 2x - 5',
      promise: () => expr('(x-2)(x - 3)').diff().latex(),
      result: '2 x - 5',
    }),
    define({
      desc: 'latex: factor(x^2 - 5x + 6) = (x - 2)(x - 3)',
      promise: () => expr('x^2 - 5x + 6').factor().latex(),
      result: String.raw`\left(x - 3\right) \left(x - 2\right)`,
    }),
    define({
      desc: 'latex: simplify(x^2) = x^2',
      promise: () => expr('x^2').simplify().latex(),
      result: 'x^{2}',
    }),
    define({
      desc: 'leq: 2 <= 3',
      promise: () => expr(2).leq(3),
      result: true,
    }),
    define({
      desc: 'lt: 3 < 2 is false',
      promise: () => expr(3).lt(2),
      result: false,
    }),
    define({
      desc: 'lt: x^2 < 0 is false',
      promise: () => expr('x^2').lt(0),
      result: false,
    }),
    define({
      desc: 'mod: -7 mod 3 = 2 numerically',
      promise: () => expr(-7).mod(3).N(),
      result: 2,
    }),
    define({
      desc: 'mod: -7 mod 3 = 2 symbolically',
      promise: () => expr(-7).mod(3).isEqual(2),
      result: true,
    }),
    define({
      desc: 'mod: 7 mod -3 = -2',
      promise: () => expr(7).mod(-3).N(),
      result: -2,
    }),
    define({
      desc: 'mod: 7 mod 3 = 1',
      promise: () => expr(7).mod(3).N(),
      result: 1,
    }),
    define({
      desc: 'mod: 7.5 mod 2 = 1.5',
      promise: () => expr(7.5).mod(2).N(),
      result: 1.5,
    }),
    define({
      desc: 'mod: by 0 is NaN',
      promise: () => expr(7).mod(0).N(),
      result: NaN,
    }),
    define({
      desc: 'multiply: x * x = x^2',
      promise: () => expr('x').multiply('x').isEqual('x^2'),
      result: true,
    }),
    define({
      desc: 'N: 1/0 is NaN, not 0',
      promise: () => expr('\\frac{1}{0}').N(),
      result: NaN,
    }),
    define({
      desc: 'N: a complex number is NaN, not 0',
      promise: () => expr('\\sqrt{-1}').N(),
      result: NaN,
    }),
    define({
      desc: 'N: a free symbol is NaN, not 0',
      promise: () => expr('x').N(),
      result: NaN,
    }),
    define({
      desc: 'N: pi',
      promise: () => expr('\\pi').N(),
      result: Math.PI,
    }),
    define({
      desc: 'N: pi with 2 decimals',
      promise: () => expr('\\pi').N(2),
      result: 3.14,
    }),
    define({
      desc: 'N: precision 0 rounds to an integer',
      promise: () => expr('2.5').N(0),
      result: 3,
    }),
    define({
      desc: 'N: rounds half up',
      promise: () => expr('2.555').N(2),
      result: 2.56,
    }),
    define({
      desc: 'match: the values of the identity, with rational coefficients',
      promise: async () => {
        const [difference, square, product] = await Promise.all([
          expr('4x^2 - 9').match('a^2 - b^2'),
          expr('x^2 - 6x + 9').match('a^2 + 2ab + b^2'),
          expr('x^2 - 4').match('(a + b) (a - b)'),
        ])
        return Promise.all([
          difference?.a?.isEqual('2x'),
          difference?.b?.isEqual(3),
          square?.a?.isEqual('x'),
          square?.b?.isEqual(-3),
          product?.b?.isEqual(2),
        ])
      },
      result: [true, true, true, true, true],
    }),
    define({
      desc: 'match: null without rational values',
      promise: () =>
        Promise.all([
          expr('x^2 + 9').match('a^2 - b^2'),
          expr('x^2 - 2').match('a^2 - b^2'),
          expr('x^2 - 4').match('(a + b)^2'),
        ]),
      result: [null, null, null],
    }),
    define({
      desc: 'python: compiles locally',
      promise: () => expr('x^2').python(),
      result: 'x ** 2',
    }),
    define({
      desc: 'python: with sympy, applies instructions first',
      promise: () => expr('x').diff().python(true),
      result: '1',
    }),
    define({
      desc: 'rawInput: keeps the original input',
      promise: () => expr('x^2').rawInput,
      result: 'x^2',
    }),
    define({
      desc: 'real variables: conj(x) = x',
      promise: () => expr('x').conj().isEqual('x'),
      result: true,
    }),
    define({
      desc: 'real variables: ln(xy) != ln x + ln y (x, y may be negative)',
      promise: () => expr('\\ln(xy)').isEqual('\\ln x + \\ln y'),
      result: false,
    }),
    define({
      desc: 'real variables: sqrt(x^2) != x',
      promise: () => expr('\\sqrt{x^2}').isEqual('x'),
      result: false,
    }),
    define({
      desc: 'real variables: sqrt(x^2) = |x|',
      promise: () => expr('\\sqrt{x^2}').isEqual('|x|'),
      result: true,
    }),
    define({
      desc: 'real: Re(3 + 4i) = 3',
      promise: () => expr('3 + 4i').real().isEqual(3),
      result: true,
    }),
    define({
      desc: 'roots: (x - 1)^2',
      promise: () => expr('(x - 1)^2').roots(),
      result: ['1'],
    }),
    define({
      desc: 'roots: in another variable',
      promise: () => expr('y^2 - 1').roots(),
      result: ['-1', '1'],
    }),
    define({
      desc: 'roots: of an equation',
      promise: () => expr('x^2 = 4').roots(),
      result: ['-2', '2'],
    }),
    define({
      desc: 'roots: x^2 + 1 has no real roots',
      promise: () => expr('x^2 + 1').roots(),
      result: [],
    }),
    define({
      desc: 'roots: x^2 + 1 has two complex roots',
      promise: () => expr('x^2 + 1').roots(true),
      result: ['i', '- i'],
    }),
    define({
      desc: 'roots: x^2 - 1',
      promise: () => expr('x^2 - 1').roots(),
      result: ['-1', '1'],
    }),
    define({
      desc: 'roots: x^2 - 2',
      promise: () => expr('x^2 - 2').roots(),
      result: ['\\sqrt{2}', '- \\sqrt{2}'],
    }),
    define({
      desc: 'roots: x^3 + 1 has one real root',
      promise: () => expr('x^3 - 1').roots(),
      result: ['1'],
    }),
    define({
      desc: 'roots: x^3 + 1 has three complex roots',
      promise: () =>
        expr('x^3 - 1')
          .roots(true)
          .then((r) => r.length),
      result: 3,
    }),
    define({
      desc: 'solve: in another variable',
      promise: () => expr('y - 1').solve('y').isEqual('\\{1\\}'),
      result: true,
    }),
    define({
      desc: 'solve: displayed as the set of solutions',
      promise: async () =>
        (await expr('(x - 2)(x + 3)').solve().latex()).replaceAll(/\\(left|right)/g, ''),
      result: '\\{-3, 2\\}',
    }),
    define({
      desc: 'solve: real solutions are the same over C',
      promise: () => expr('x^2 - 4').solve('x', true).isEqual('\\{-2, 2\\}'),
      result: true,
    }),
    define({
      desc: 'solve: solves over the complex numbers on demand',
      promise: () => expr('x^2 + 1').solve('x', true).isEqual('\\{i, -i\\}'),
      result: true,
    }),
    define({
      desc: 'solve: solves over the reals by default',
      promise: () => expr('x^2 + 1').solve().isEqual('\\emptyset'),
      result: true,
    }),
    define({
      desc: 'solve: x^2 = 4 has solutions {-2, 2}',
      promise: () => expr('x^2 - 4').solve().isEqual('\\{-2, 2\\}'),
      result: true,
    }),
    define({
      desc: 'solve: x^3 = 1 has one real solution',
      promise: () => expr('x^3 - 1').solve().isEqual('\\{1\\}'),
      result: true,
    }),
    define({
      desc: 'steps: each line carries out the innermost operations, displayed as written',
      promise: () =>
        [
          expr('2x + 3').subs({ x: -1 }),
          expr('2x + 1').subs({ x: '\\frac{1}{2}' }),
          expr('-x + 1').subs({ x: -1 }),
          expr('x^2 - 5x + 6').subs({ x: 1 }),
          expr('\\frac{4}{2} + 1'),
          expr('2(x - 1) + 3').subs({ x: '-\\frac{1}{2}' }),
        ].map((e) => e.steps().map((line) => line.latex())),
      result: [
        ['2 \\cdot \\left(-1\\right) + 3', '-2 + 3', '1'],
        ['2 \\cdot \\frac{1}{2} + 1', '1 + 1', '2'],
        ['-\\left(-1\\right) + 1', '1 + 1', '2'],
        ['1^2 - 5 \\cdot 1 + 6', '1 - 5 + 6', '-4 + 6', '2'],
        ['\\frac{4}{2} + 1', '2 + 1', '3'],
        [
          '2\\left(-\\frac{1}{2} - 1\\right) + 3',
          '2 \\cdot \\left(-\\frac{3}{2}\\right) + 3',
          '-3 + 3',
          '0',
        ],
      ],
    }),
    define({
      desc: 'steps: of an expansion, distributed, multiplied, then collected',
      promise: () =>
        ['(x - 2)(x + 3)', '2x(3x + 2)', '(x + 1)^2', '(x - 1)(x + 1)(x + 2)'].map((product) =>
          expr(product)
            .expand()
            .steps()
            .map((line) => line.latex()),
        ),
      result: [
        [
          '\\left(x - 2\\right)\\left(x + 3\\right)',
          'x \\cdot x + x \\cdot 3 - 2 \\cdot x - 2 \\cdot 3',
          'x^2 + 3x - 2x - 6',
          'x^2 + x - 6',
        ],
        ['2x\\left(3x + 2\\right)', '2x \\cdot 3x + 2x \\cdot 2', '6x^2 + 4x'],
        [
          '\\left(x + 1\\right)^2',
          '\\left(x + 1\\right)\\left(x + 1\\right)',
          'x \\cdot x + x \\cdot 1 + 1 \\cdot x + 1 \\cdot 1',
          'x^2 + x + x + 1',
          'x^2 + 2x + 1',
        ],
        [
          '\\left(x - 1\\right)\\left(x + 1\\right)\\left(x + 2\\right)',
          '\\left(x \\cdot x + x \\cdot 1 - 1 \\cdot x - 1 \\cdot 1\\right)\\left(x + 2\\right)',
          '\\left(x^2 + x - x - 1\\right)\\left(x + 2\\right)',
          '\\left(x^2 - 1\\right)\\left(x + 2\\right)',
          'x^2 \\cdot x + x^2 \\cdot 2 - 1 \\cdot x - 1 \\cdot 2',
          'x^3 + 2x^2 - x - 2',
        ],
      ],
    }),
    define({
      desc: 'steps: of another operation still to be computed, only its result',
      promise: () => expr('\\frac{6}{8}').simplify().steps().length,
      result: 1,
    }),
    define({
      desc: 'asFactor: brackets a sum only, as written',
      promise: () => [expr('x - 2'), expr('2x'), expr('-3')].map((e) => e.asFactor().latex()),
      result: ['\\left(x - 2\\right)', '2x', '-3'],
    }),
    define({
      desc: 'steps: inexact values are left as they are, and terms with symbols collected last',
      promise: () =>
        [
          expr('x + \\sqrt{2}').subs({ x: 1 }),
          expr('2x + 1').subs({ x: 'a' }),
          expr('x^2 - (a + 1)x + a').subs({ x: 2 }),
        ].map((e) => e.steps().map((line) => line.latex())),
      result: [
        ['1 + \\sqrt{2}'],
        ['2a + 1'],
        [
          '2^2 - \\left(a + 1\\right) \\cdot 2 + a',
          '4 - \\left(a + 1\\right) \\cdot 2 + a',
          '4 - 2a - 2 + a',
          '-a + 2',
        ],
      ],
    }),
    define({
      desc: 'subs: a value still to be computed is displayed computed',
      promise: () =>
        expr('x - b')
          .subs({ b: expr('-3').multiply(-1).simplify() })
          .latex(),
      result: 'x - 3',
    }),
    define({
      desc: 'subs: displays a product and a negative value unambiguously',
      promise: () =>
        [
          expr('3x').subs({ x: 2 }),
          expr('3 - x').subs({ x: -3 }),
          expr('x^2').subs({ x: -2 }),
          expr('2x').subs({ x: 'a' }),
        ].map((e) => e.latex()),
      result: ['3 \\cdot 2', '3 - \\left(-3\\right)', '\\left(-2\\right)^2', '2a'],
    }),
    define({
      desc: 'subs: writes coefficients as by hand, 1 left out and their sign before them',
      promise: () =>
        [
          expr('a\\mathbf{x} + b\\mathbf{y}').subs({ a: 1, b: -1 }),
          expr('a\\mathbf{x} + b\\mathbf{y}').subs({ a: -1, b: 2 }),
          expr('a x - b y').subs({ a: 2, b: -3 }),
          expr('a x + b y').subs({ a: '\\frac{1}{2}', b: '-\\frac{1}{3}' }),
          expr('2x + 3').subs({ x: -1 }),
          expr('x + y').subs({ y: -3 }),
        ].map((e) => e.latex()),
      result: [
        '\\mathbf{x} - \\mathbf{y}',
        '-\\mathbf{x} + 2\\mathbf{y}',
        '2x + 3y',
        '\\frac{1}{2}x - \\frac{1}{3}y',
        '2 \\cdot \\left(-1\\right) + 3',
        'x + \\left(-3\\right)',
      ],
    }),
    define({
      desc: 'subs: writes a negative coefficient that was computed, rather than typed',
      promise: async () => {
        const write = async (x: number[], y: number[]) =>
          expr('a\\mathbf{x}')
            .subs({ a: (await vector(x).scaleFactorTo(y))! })
            .latex()
        return [
          await write([2, -1], [-6, 3]),
          await write([1, 2], [-1, -2]),
          await write([2, 4], [-3, -6]),
        ]
      },
      result: ['-3\\mathbf{x}', '-\\mathbf{x}', '-\\frac{3}{2}\\mathbf{x}'],
    }),
    define({
      desc: 'subs: does not substitute the variable of a derivative',
      promise: () => expr('x^2').diff().subs({ x: 3 }).isEqual(6),
      result: true,
    }),
    define({
      desc: 'subs: into a definite integral keeps the bounds',
      promise: () => expr('x t').integrate('x', 0, 1).subs({ t: 2 }).isEqual(1),
      result: true,
    }),
    define({
      desc: 'subs: into a derivative renders the evaluated latex',
      promise: () => expr('x^2').diff().subs({ x: 3 }).latex(),
      result: '6',
    }),
    define({
      desc: 'subs: several variables into a derivative are simultaneous',
      promise: () => expr('x y^2').diff('x').subs({ x: 'y', y: 2 }).isEqual(4),
      result: true,
    }),
    define({
      desc: 'subs: substitutions are simultaneous',
      promise: () => expr('x - y').subs({ x: 'y', y: 'x' }).json,
      result: ['Subtract', 'y', 'x'],
    }),
    define({
      desc: 'subs: unknown variables are ignored',
      promise: () => expr('x^2').subs({ y: 2 }).json,
      result: ['Power', 'x', 2],
    }),
    define({
      desc: 'subs: x^2, x -> y',
      promise: () => expr('x^2').subs({ x: 'y' }).latex(),
      result: 'y^2',
    }),
    define({
      desc: 'subs: x^2, x -> y',
      promise: () => expr('x^2').subs({ x: 'y' }).latex(),
      result: 'y^2',
    }),
    define({
      desc: 'add: 3 + 4 = 7',
      promise: () => expr('3').add('4').N(),
      result: 7,
    }),
    define({
      desc: 'subtract: x^2 - x^2 = 0',
      promise: () => expr('x^2').subtract('x^2').isEqual(0),
      result: true,
    }),
    define({
      desc: 'taylor: e^x at 0 up to x^3',
      promise: () =>
        expr('e^x').taylor('x', 0, 3).isEqual('1 + x + \\frac{x^2}{2} + \\frac{x^3}{6}'),
      result: true,
    }),
    define({
      desc: 'taylor: ln x around 1',
      promise: () => expr('\\ln x').taylor('x', 1, 2).isEqual('(x - 1) - \\frac{(x - 1)^2}{2}'),
      result: true,
    }),
    define({
      desc: 'taylor: order 0 is the constant term',
      promise: () => expr('e^x').taylor('x', 0, 0).isEqual(1),
      result: true,
    }),
    define({
      desc: 'toJSON: json input is wrapped',
      promise: () => expr(['Power', 'x', 2]).toJSON(),
      result: { json: ['Power', 'x', 2] },
    }),
    define({
      desc: 'toJSON: string input is returned as is',
      promise: () => expr('x^2').toJSON(),
      result: 'x^2',
    }),
    define({
      desc: 'toJSON: number input is returned as is',
      promise: () => expr(-3).toJSON(),
      result: -3,
    }),
    define({
      desc: 'toJSON: the latex given with MathJSON is kept',
      promise: () => expr({ rawInput: 'x^2', json: ['Power', 'x', 2] }).toJSON(),
      result: 'x^2',
    }),
    define({
      desc: 'toJSON: a constant given as MathJSON is not saved as latex',
      promise: () => [expr({ json: 'Pi' }).toJSON(), expr('x').subs({ x: '\\pi' }).toJSON()],
      result: [{ json: 'Pi' }, { json: 'Pi' }],
    }),
    define({
      desc: 'toJSON: a variable is saved as latex, even when it was saved as MathJSON',
      promise: () => [expr('x').toJSON(), expr({ json: 'x' }).toJSON()],
      result: ['x', 'x'],
    }),
    define({
      desc: 'toJSON: what is saved gives the same expression back',
      promise: () =>
        [expr(-3), expr('\\pi'), expr({ json: 'Pi' }), expr('x^2').diff(), expr('x')].map((e) =>
          isEqual(expr(JSON.parse(JSON.stringify(e)) as Expression).json, e.json),
        ),
      result: [true, true, true, true, true],
    }),
    define({
      desc: 'toString: json input is stringified',
      promise: () => expr(['Power', 'x', 2]).toString(),
      result: '["Power","x",2]',
    }),
    define({
      desc: 'toString: string input is returned as is',
      promise: () => expr('x^2').toString(),
      result: 'x^2',
    }),
    define({
      desc: 'unit: 3 with unit m is a quantity',
      promise: () => expr(3).unit('m').json,
      result: ['Quantity', '3', 'm'],
    }),
  ])('$desc', async ({ promise, result }) => {
    expect(await promise()).toEqual(result)
  })

  test.each<{ desc: string; promise: () => Promise<unknown>; error: string }>([
    {
      desc: 'degree: 1/x is not a polynomial',
      promise: () => expr('\\frac{1}{x}').degree(),
      error: 'not a polynomial',
    },
    {
      desc: 'degree: sin x is not a polynomial',
      promise: () => expr('\\sin x').degree(),
      error: 'not a polynomial',
    },
    {
      desc: 'degree: sqrt x is not a polynomial',
      promise: () => expr('\\sqrt{x}').degree(),
      error: 'not a polynomial',
    },
    {
      desc: 'in: the right-hand side must be a set',
      promise: () => expr(1).in('x'),
      error: 'is not a set',
    },
    {
      desc: 'isEqual: inequalities are not compared',
      promise: () => expr('x > 2').isEqual('2 < x'),
      error: 'use equivalent',
    },
    {
      desc: 'isEquivalent: expressions must be equations',
      promise: () => expr('x + x').isEquivalent('2x'),
      error: 'must be an equation',
    },
    {
      desc: 'roots: every real is a root of 0',
      promise: () => expr(0).roots(),
      error: 'Cannot list the roots',
    },
    {
      desc: 'roots: sin x has infinitely many roots',
      promise: () => expr('\\sin x').roots(),
      error: 'Cannot list the roots',
    },
    {
      desc: 'coefficientsIn: dependent vectors give no unique coefficients',
      promise: () => vector([1, 2]).coefficientsIn([1, 2], [2, 4]),
      error: 'the coefficients are not unique',
    },
    {
      desc: 'unsupported functions are reported by name',
      promise: () => expr(['Floor', 'x']).isEqual(1),
      error: "Unsupported MathJSON function: 'Floor'",
    },
  ])('$desc', async ({ promise, error }) => {
    await expect(promise()).rejects.toThrow(error)
  })

  test.each([
    ['args', 'a number', () => expr(3).args()],
    ['args', 'a symbol', () => expr('x').args()],
    ['func', 'a number', () => expr(3).func()],
    ['func', 'a symbol', () => expr('x').func()],
  ])('%s: throws on %s', (_, __, f) => {
    expect(f).toThrow()
  })

  test.each(['\\frac{1}', 'x+', '(x', '\\foo{x}'])('throws on unparsable LaTeX %p', (latex) => {
    expect(() => expr(latex)).toThrow(/Invalid LaTeX/)
  })
})

describe('angles', () => {
  test('toDegrees and toRadians convert exactly', () => {
    expect(expr('\\frac{\\pi}{6}').toDegrees().N()).toBeCloseTo(30, 12)
    expect(expr('30').toRadians().N()).toBeCloseTo(Math.PI / 6, 12)
    expect(expr('\\arctan(\\frac{4}{3})').toDegrees().N()).toBeCloseTo(53.130102354, 8)
  })
})

describe('withDecimalComma', () => {
  test('writes decimal points as French commas, and nothing else', () => {
    expect(withDecimalComma('0.84 + 3.1\\cdot 2')).toBe('0{,}84 + 3{,}1\\cdot 2')
    expect(withDecimalComma('\\left.f\\right|_{x=2}. 3')).toBe('\\left.f\\right|_{x=2}. 3')
  })
})

describe('in and variable, decided in the browser', () => {
  test('in decides whether a number is in ℤ, ℕ, ℚ or ℝ', async () => {
    expect(
      await Promise.all([
        expr(-6).in('\\mathbb{Z}'),
        expr('\\frac{1}{2}').in('\\mathbb{Z}'),
        expr('\\frac{1}{2}').in('\\mathbb{Q}'),
        expr(-2).in('\\mathbb{N}'),
        expr(3).in('\\mathbb{N}'),
        expr('\\sqrt{2}').in('\\mathbb{R}'),
      ]),
    ).toEqual([true, false, true, false, true, true])
  })

  test('variable is the one given, or else the only unknown', () => {
    expect(expr('x^2 - 1').variable()).toBe('x')
    expect(expr('x^2 - a').variable()).toBeUndefined()
    expect(expr('x^2 - a').variable('x')).toBe('x')
    expect(expr('3').variable()).toBeUndefined()
  })
})

describe('quantity', () => {
  test.each<Test>([
    define({
      desc: 'convert: 1050 g = 1.05 kg',
      promise: () => quantity(1050, 'g').convert('kg').magnitude.N(),
      result: 1.05,
    }),
    define({
      desc: 'convert: 36 km/h = 10 m/s',
      promise: () => quantity(36, 'km/h').convert('m/s').magnitude.N(),
      result: 10,
    }),
    define({
      desc: 'isEqual with error: 0.995kg equals 1kg ± 0.01kg',
      promise: () => quantity(0.995, 'kg').isEqual([1, 'kg'], { tolerance: 0.01 }),
      result: true,
    }),
    define({
      desc: 'isEqual with error: 1.005kg equals 1kg ± 0.01kg',
      promise: () => quantity(1.005, 'kg').isEqual([1, 'kg'], { tolerance: 0.01 }),
      result: true,
    }),
    define({
      desc: 'isEqual with error: 1.02kg does not equal 1kg ± 0.01kg',
      promise: () => quantity(1.02, 'kg').isEqual([1, 'kg'], { tolerance: 0.01 }),
      result: false,
    }),
    define({
      desc: 'isEqual with error: 101400 Pa equals 101325 Pa ± 100 Pa',
      promise: () => quantity(101400, 'Pa').isEqual([101325, 'Pa'], { tolerance: 100 }),
      result: true,
    }),
    define({
      desc: 'isEqual with error: 101600 Pa does not equal 101325 Pa ± 100 Pa',
      promise: () => quantity(101600, 'Pa').isEqual([101325, 'Pa'], { tolerance: 100 }),
      result: false,
    }),
    define({
      desc: 'isEqual with error: 1050g equals 1kg ± 100g',
      promise: () => quantity(1050, 'g').isEqual([1, 'kg'], { tolerance: 0.1 }),
      result: true,
    }),
    define({
      desc: 'isEqual with error: 1200g does not equal 1kg ± 100g',
      promise: () => quantity(1200, 'g').isEqual([1, 'kg'], { tolerance: 0.1 }),
      result: false,
    }),
    define({
      desc: 'isEqual with error: 9.6 m/s² does not equal 9.8 m/s² ± 0.1 m/s²',
      promise: () => quantity(9.6, 'm/s^2').isEqual([9.8, 'm/s^2'], { tolerance: 0.1 }),
      result: false,
    }),
    define({
      desc: 'isEqual with error: 9.75 m/s² equals 9.8 m/s² ± 0.1 m/s²',
      promise: () => quantity(9.75, 'm/s^2').isEqual([9.8, 'm/s^2'], { tolerance: 0.1 }),
      result: true,
    }),
    define({
      desc: 'isEqual with error: 9.85 m/s² equals 9.8 m/s² ± 0.1 m/s²',
      promise: () => quantity(9.85, 'm/s^2').isEqual([9.8, 'm/s^2'], { tolerance: 0.1 }),
      result: true,
    }),
    define({
      desc: 'isEqual: incompatible units are not equal',
      promise: () => quantity(1, 'kg').isEqual([1, 'm'], { tolerance: 0.1 }),
      result: false,
    }),
    define({
      desc: 'isEqual: without error, 1000 g equals 1 kg',
      promise: () => quantity(1000, 'g').isEqual([1, 'kg']),
      result: true,
    }),
    define({
      desc: 'json: 3 m',
      promise: () => quantity(3, 'm').json,
      result: ['Quantity', '3', 'm'],
    }),
    define({
      desc: 'latex: 9.8 m/s^2',
      promise: () => quantity(9.8, 'm/s^2').latex(),
      result: '9.8\\,\\mathrm{m/s^{2}}',
    }),
    define({
      desc: 'magnitude: 3 m has magnitude 3',
      promise: () => quantity(3, 'm').magnitude.N(),
      result: 3,
    }),
    define({
      desc: 'N: rounds the magnitude',
      promise: () => quantity('\\pi', 'm').N(2).magnitude.N(),
      result: 3.14,
    }),
    define({
      desc: 'rawInput / toJSON: keeps the original input',
      promise: () => [quantity(3, 'm').rawInput, quantity(3, 'm').toJSON()],
      result: [
        [3, 'm'],
        [3, 'm'],
      ],
    }),
    define({
      desc: 'subtract: 1 kg - 200 g = 0.8 kg',
      promise: () => quantity(1, 'kg').subtract([200, 'g']).convert('kg').magnitude.N(),
      result: 0.8,
    }),
    define({
      desc: 'subtract: negative result',
      promise: () => quantity(1, 'kg').subtract([3, 'kg']).magnitude.N(),
      result: -2,
    }),
    define({
      desc: 'unit: latex units are parsed',
      promise: () => quantity(9.8, '\\mathrm{m}/\\mathrm{s}^2').unit,
      result: ['Divide', 'm', ['Power', 's', 2]],
    }),
    define({
      desc: 'unit: m/s^2 is stored in canonical form',
      promise: () => quantity(9.8, 'm/s^2').unit,
      result: ['Divide', 'm', ['Power', 's', 2]],
    }),
    define({
      desc: 'unit: newtons are a unit on their own',
      promise: () => quantity(1, 'N').convert('kg*m/s^2').magnitude.N(),
      result: 1,
    }),
    define({
      desc: 'unit: newtons in a compound unit convert, as a torque to joules',
      promise: () => quantity(2, 'kN*m').convert('J').magnitude.N(),
      result: 2000,
    }),
    define({
      desc: 'unit: a pressure in N/m^2 is as many pascals',
      promise: () => quantity(3, 'N/m^2').isEqual(quantity(3, 'Pa')),
      result: true,
    }),
    define({
      desc: 'unit: the stiffness of a spring times its extension is a force',
      promise: () => quantity(3, 'N/m').multiply(quantity(2, 'm')).isEqual(quantity(6, 'N')),
      result: true,
    }),
    define({
      desc: 'unit: newtons as a math field writes them',
      promise: () => quantity(3, '\\mathrm{N\\cdot m}').isEqual(quantity(3, 'J')),
      result: true,
    }),
    define({
      desc: 'input: a Quantity head with magnitude and unit',
      promise: () => quantity(['Quantity', 3, 'm']).json,
      result: ['Quantity', '3', 'm'],
    }),
    define({
      desc: 'input: an object with magnitude and unit',
      promise: () => quantity({ magnitude: '\\frac{1}{2}', unit: 'm' }).json,
      result: ['Quantity', ['Divide', 1, 2], 'm'],
    }),
    define({
      desc: 'input: an expression as magnitude',
      promise: () => quantity({ magnitude: expr('x^2'), unit: 'm' }).json,
      result: ['Quantity', ['Power', 'x', 2], 'm'],
    }),
    define({
      desc: 'input: a LaTeX magnitude',
      promise: () => quantity('\\frac{1}{2}', 'km/h').latex(),
      result: '\\frac{1}{2}\\,\\mathrm{km/h}',
    }),
    define({
      desc: 'input: a MathJSON magnitude is kept as is',
      promise: () => quantity(['Rational', 1, 2], 'm').json,
      result: ['Quantity', ['Rational', 1, 2], 'm'],
    }),
    define({
      desc: 'input: expression.unit accepts LaTeX units',
      promise: () => expr(3).unit('\\mathrm{km}').json,
      result: ['Quantity', '3', 'km'],
    }),
    define({
      desc: 'convert: accepts a LaTeX unit',
      promise: () => quantity(1, 'km').convert('\\mathrm{m}').magnitude.N(),
      result: 1000,
    }),
    define({
      desc: 'convert: returns a quantity in the target unit',
      promise: () => quantity(1, 'km').convert('m').json,
      result: ['Quantity', '1000', 'm'],
    }),
    define({
      desc: 'convert: 1 L = 1000 mL',
      promise: () => quantity(1, 'L').convert('mL').magnitude.N(6),
      result: 1000,
    }),
    define({
      desc: 'convert: 0 °C = 273.15 K (affine units)',
      promise: () => quantity(0, 'degC').convert('K').magnitude.N(),
      result: 273.15,
    }),
    define({
      desc: 'isEqual: without error, 36 km/h equals 10 m/s',
      promise: () => quantity(36, 'km/h').isEqual([10, 'm/s']),
      result: true,
    }),
    define({
      desc: 'isEqual: without error, 1/3 h equals 20 min',
      promise: () => quantity('\\frac{1}{3}', 'h').isEqual([20, 'min']),
      result: true,
    }),
    define({
      desc: 'isEqual: without error, 0.1 + 0.2 m equals 0.3 m',
      promise: () => quantity('0.1 + 0.2', 'm').isEqual([0.3, 'm']),
      result: true,
    }),
    define({
      desc: 'isEqual: without error, 1 kg does not equal 1 g',
      promise: () => quantity(1, 'kg').isEqual([1, 'g']),
      result: false,
    }),
    define({
      desc: 'isEqual: with error, 1/3 m equals 0.333 m ± 0.001 m',
      promise: () => quantity('\\frac{1}{3}', 'm').isEqual([0.333, 'm'], { tolerance: 0.001 }),
      result: true,
    }),
    define({
      desc: 'isEqual: accepts a Quantity head',
      promise: () => quantity(1000, 'g').isEqual(['Quantity', 1, 'kg']),
      result: true,
    }),
    define({
      desc: 'isEqual: accepts an object with magnitude and unit',
      promise: () => quantity(1000, 'g').isEqual({ magnitude: 1, unit: 'kg' }),
      result: true,
    }),
    define({
      desc: 'isEqual: undecided for symbolic magnitudes',
      promise: () => quantity('x', 'kg').isEqual(['y', 'kg']),
      result: undefined,
    }),
    define({
      desc: 'isEqual: accepts another quantity',
      promise: () => quantity(1000, 'g').isEqual(quantity(1, 'kg')),
      result: true,
    }),
    define({
      desc: 'isEqual: a tolerance with a unit, 1050 g equals 1 kg ± 100 g',
      promise: () => quantity(1050, 'g').isEqual([1, 'kg'], { tolerance: [100, 'g'] }),
      result: true,
    }),
    define({
      desc: 'isEqual: a tolerance with a unit, 1200 g does not equal 1 kg ± 100 g',
      promise: () => quantity(1200, 'g').isEqual([1, 'kg'], { tolerance: [100, 'g'] }),
      result: false,
    }),
    define({
      desc: 'subtract: accepts another quantity',
      promise: () => quantity(1, 'kg').subtract(quantity(200, 'g')).json,
      result: ['Quantity', '0.8', 'kg'],
    }),
    define({
      desc: 'latex: negative magnitude',
      promise: () => quantity(-3, 'm').latex(),
      result: '-3\\,\\mathrm{m}',
    }),
    define({
      desc: 'magnitude: is an expression',
      promise: () => quantity('\\frac{1}{2}', 'm').magnitude.latex(),
      result: '\\frac{1}{2}',
    }),
    define({
      desc: 'N: keeps the unit',
      promise: () => {
        const q = quantity('\\pi', 'm').N(2)
        return [q.json, q.latex()]
      },
      result: [['Quantity', '3.14', 'm'], '3.14\\,\\mathrm{m}'],
    }),
    define({
      desc: 'rawInput: from expression.unit',
      promise: () => expr(3).unit('m').rawInput,
      result: [{ json: 3 }, 'm'],
    }),
    define({
      desc: 'subtract: accepts a Quantity head',
      promise: () => quantity(1, 'kg').subtract(['Quantity', 200, 'g']).json,
      result: ['Quantity', '0.8', 'kg'],
    }),
    define({
      desc: 'subtract: equal quantities give 0',
      promise: () => quantity(1, 'kg').subtract([1000, 'g']).json,
      result: ['Quantity', '0', 'kg'],
    }),
  ])('$desc', async ({ promise, result }) => {
    expect(await promise()).toEqual(result)
  })

  test('isEqual: a tolerance in an incompatible unit is an error', async () => {
    await expect(quantity(1, 'kg').isEqual([1, 'kg'], { tolerance: [1, 'm'] })).rejects.toThrow(
      'is not in a unit compatible with',
    )
  })

  test.each<{ desc: string; f: () => unknown; error: string | RegExp }>([
    {
      desc: 'invalid input is reported with the input',
      f: () => quantity({} as never, 'm'),
      error: `Invalid quantity [{},"m"]`,
    },
    {
      desc: 'a currency is no physical unit',
      f: () => quantity(1, 'USD'),
      error: `Invalid quantity`,
    },
    {
      desc: 'unknown units are rejected',
      f: () => quantity(1, 'foo'),
      error: `Invalid quantity`,
    },
    {
      desc: 'a misspelt type is an unknown unit, not a quantity',
      f: () => quantity([1, 2] as never, 'vecotr'),
      error: `Invalid quantity`,
    },
    {
      desc: 'convert: an unknown target unit is rejected',
      f: () => quantity(1, 'm').convert('foo'),
      error: 'Unknown unit: "foo"',
    },
    {
      desc: 'convert: incompatible units name the operation',
      f: () => quantity(1, 'kg').convert('m'),
      error: /^Expected a Quantity as result of applying UnitConvert/,
    },
    {
      desc: 'subtract: incompatible units name the operation',
      f: () => quantity(1, 'kg').subtract([1, 'm']),
      error: /^Expected a Quantity as result of applying Subtract/,
    },
  ])('throws: $desc', ({ f, error }) => {
    expect(f).toThrow(error)
  })
})

describe('set', () => {
  test.each<Test>([
    define({
      desc: 'intersect: {1, 2} ∩ {2, 3} = {2}',
      promise: () => expr('\\{1, 2\\}', 'set').intersect('\\{2, 3\\}').isEqual('\\{2\\}'),
      result: true,
    }),
    define({
      desc: 'isEqual: {1, 2} != {1, 3}',
      promise: () => expr('\\{1, 2\\}', 'set').isEqual('\\{1, 3\\}'),
      result: false,
    }),
    define({
      desc: 'isEqual: {1, 2} = {2, 1}',
      promise: () => expr('\\{1, 2\\}', 'set').isEqual('\\{2, 1\\}'),
      result: true,
    }),
    define({
      desc: 'isSubset: {1} is a subset of {1, 2}',
      promise: () => expr('\\{1\\}', 'set').isSubset('\\{1, 2\\}'),
      result: true,
    }),
    define({
      desc: 'isSubset: {3} is not a subset of {1, 2}',
      promise: () => expr('\\{3\\}', 'set').isSubset('\\{1, 2\\}'),
      result: false,
    }),
  ])('$desc', async ({ promise, result }) => {
    expect(await promise()).toEqual(result)
  })
})

describe('vector', () => {
  test.each<Test>([
    define({
      desc: 'cross: x × y = z',
      promise: () => vector([1, 0, 0]).cross([0, 1, 0]).isEqual([0, 0, 1]),
      result: true,
    }),
    define({
      desc: 'cross: numeric results are folded',
      promise: () => vector([1, 0, 0]).cross([0, 1, 0]).latex(),
      result: '\\begin{bmatrix}0\\\\0\\\\1\\end{bmatrix}',
    }),
    define({
      desc: 'cross: accepts another vector',
      promise: () => components(vector([1, 0, 0]).cross(vector([0, 1, 0]))),
      result: [0, 0, 1],
    }),
    define({
      desc: 'components: are expressions',
      promise: () => vector(['\\frac{1}{2}', 'x']).components.map((c) => c.json),
      result: [['Divide', 1, 2], 'x'],
    }),
    define({
      desc: 'json: a list of the components',
      promise: () => vector([1, 'x']).json,
      result: ['List', 1, 'x'],
    }),
    define({
      desc: 'toJSON / rawInput: keep the original input',
      promise: () => {
        const u = vector([1, 'x^2'])
        return [JSON.parse(JSON.stringify(u)) as unknown, u.rawInput]
      },
      result: [
        [1, 'x^2'],
        [1, 'x^2'],
      ],
    }),
    define({
      desc: 'add: (1, 2) + (3, 4) = (4, 6)',
      promise: () => components(vector([1, 2]).add([3, 4])),
      result: [4, 6],
    }),
    define({
      desc: 'add: accepts another vector',
      promise: () => components(vector([1, 2]).add(vector([3, 4]))),
      result: [4, 6],
    }),
    define({
      desc: 'subtract: (1, 2) - (3, 5) = (-2, -3)',
      promise: () => components(vector([1, 2]).subtract([3, 5])),
      result: [-2, -3],
    }),
    define({
      desc: 'subtract: symbolic components are left as written',
      promise: () => vector(['2x', 'y']).subtract(['x', 'y']).latex(),
      result: '\\begin{bmatrix}2x-x\\\\y-y\\end{bmatrix}',
    }),
    define({
      desc: 'scale: 3 (1, -2) = (3, -6)',
      promise: () => components(vector([1, -2]).scale(3)),
      result: [3, -6],
    }),
    define({
      desc: 'scale: by a LaTeX factor',
      promise: () => components(vector([2, 4]).scale('\\frac{1}{2}')),
      result: [1, 2],
    }),
    define({
      desc: 'dot: accepts another vector',
      promise: () =>
        vector([1, 2])
          .dot(vector([3, 4]))
          .N(),
      result: 11,
    }),
    define({
      desc: 'isEqual: accepts another vector',
      promise: () => vector([1, 2]).isEqual(vector([1, 3])),
      result: false,
    }),
    define({
      desc: 'dot: (1, 2, 3) . (4, 5, 6) = 32',
      promise: () => vector([1, 2, 3]).dot([4, 5, 6]).N(),
      result: 32,
    }),
    define({
      desc: 'isEqual: (1, 2) != (1, 3)',
      promise: () => vector([1, 2]).isEqual([1, 3]),
      result: false,
    }),
    define({
      desc: 'isEqual: (1, 2) = (1, 2)',
      promise: () => vector([1, 2]).isEqual([1, 2]),
      result: true,
    }),
    define({
      desc: 'isEqual: different dimensions are not equal',
      promise: () => vector([1, 2]).isEqual([1, 2, 3]),
      result: false,
    }),
    define({
      desc: 'latex: (1, x)',
      promise: () => vector([1, 'x']).latex(),
      result: '\\begin{bmatrix}1\\\\x\\end{bmatrix}',
    }),
    define({
      desc: 'latex: (1, 2) between parentheses when the notation asks for them',
      promise: () => vector([1, 2]).latex({ matrixDelimiters: 'parentheses' }),
      result: '\\begin{pmatrix}1\\\\2\\end{pmatrix}',
    }),
    define({
      desc: 'dot: written out, a negative factor in parentheses wherever it stands',
      promise: () => vector([5, -1, 3]).dot([2, 4, -1]).latex(),
      result: '5 \\cdot 2 + \\left(-1\\right) \\cdot 4 + 3 \\cdot \\left(-1\\right)',
    }),
    define({
      desc: 'dot: a negative product of a symbol in parentheses, 3 · (-2t)',
      promise: () => vector([1, 3]).dot([5, '-2t']).latex(),
      result: '1 \\cdot 5 + 3 \\cdot \\left(-2t\\right)',
    }),
    define({
      desc: 'dot: a negative fraction in parentheses, without a double minus',
      promise: () => vector([1, 2]).dot(['-\\frac{1}{2}', 3]).latex(),
      result: '1 \\cdot \\left(-\\frac{1}{2}\\right) + 2 \\cdot 3',
    }),
    define({
      desc: 'dot: its value with N, and its comparison with isEqual',
      promise: async () => {
        const product = vector([5, -1, 3]).dot([2, 4, -1])
        return [product.N(), await product.isEqual(3)]
      },
      result: [3, true],
    }),
    define({
      desc: 'dot: its steps are the worked solution, down to its value',
      promise: async () => {
        const lines = await vector([5, -1, 3]).dot([2, 4, -1]).steps()
        return Promise.all(lines.map((line) => line.latex()))
      },
      result: [
        '5 \\cdot 2 + \\left(-1\\right) \\cdot 4 + 3 \\cdot \\left(-1\\right)',
        '10 + \\left(-4\\right) + \\left(-3\\right)',
        '3',
      ],
    }),
    define({
      desc: 'dot: with itself, a sum of squares, a negative number in parentheses',
      promise: async () => {
        const x = vector([5, -3, 0])
        const lines = await x.dot(x).steps()
        return Promise.all(lines.map((line) => line.latex()))
      },
      result: ['5^2 + \\left(-3\\right)^2 + 0^2', '25 + 9 + 0', '34'],
    }),
    define({
      desc: 'coefficientsIn: (5, 1) = 2(2, 1) - (-1, 1)',
      promise: async () =>
        (await vector([5, 1]).coefficientsIn([2, 1], [-1, 1]))?.map((c) => c.latex()),
      result: ['2', '-1'],
    }),
    define({
      desc: 'coefficientsIn: exact fractions, not decimals',
      promise: async () =>
        (await vector([1, 0]).coefficientsIn([3, 0], [0, 1]))?.map((c) => c.latex()),
      result: ['\\frac{1}{3}', '0'],
    }),
    define({
      desc: 'coefficientsIn: two vectors of ℝ³, with a pivot to find below the first row',
      promise: async () =>
        (await vector([2, 3, 1]).coefficientsIn([0, 1, -1], [1, 1, 1]))?.map((c) => c.N()),
      result: [1, 2],
    }),
    define({
      desc: 'coefficientsIn: in the plane of two vectors of ℝ³',
      promise: async () =>
        (await vector([2, 3, 1]).coefficientsIn([1, 0, 2], [0, 1, -1]))?.map((c) => c.N()),
      result: [2, 3],
    }),
    define({
      desc: 'coefficientsIn: nothing when the vector is outside the span',
      promise: () => vector([1, 1, 1]).coefficientsIn([1, 0, 0], [0, 1, 0]),
      result: undefined,
    }),
    define({
      desc: "transpose: a row, between the notation's delimiters",
      promise: () => vector([1, -2, 3]).transpose().latex({ matrixDelimiters: 'parentheses' }),
      result: '\\begin{pmatrix}1 & -2 & 3\\end{pmatrix}',
    }),
    define({
      desc: 'angle: from the values of the dot product and the norms, not their products',
      promise: () => vector([1, 2]).angle([3, 4]).latex(),
      result: '\\arccos(\\frac{11\\sqrt{5}}{25})',
    }),
    define({
      desc: 'norm: written out as the root of a sum of squares',
      promise: () => vector([3, -4]).norm().latex(),
      result: '\\sqrt{3^2 + \\left(-4\\right)^2}',
    }),
    define({
      desc: 'scaleFactorTo: (3, 6) is 3 times (1, 2)',
      promise: async () => (await vector([1, 2]).scaleFactorTo([3, 6]))?.json,
      result: 3,
    }),
    define({
      desc: 'scaleFactorTo: (-2, 1) is -1/2 times (4, -2)',
      promise: async () => (await vector([4, -2]).scaleFactorTo([-2, 1]))?.json,
      result: ['Rational', -1, 2],
    }),
    define({
      desc: 'scaleFactorTo: a zero first component is skipped',
      promise: async () => (await vector([0, 2, -1]).scaleFactorTo([0, -4, 2]))?.json,
      result: -2,
    }),
    define({
      desc: 'scaleFactorTo: undefined when the other is not a multiple',
      promise: () => vector([1, 2, -1]).scaleFactorTo([2, 4, 1]),
      result: undefined,
    }),
    define({
      desc: 'scaleFactorTo: undefined from the zero vector, of which only zero is a multiple',
      promise: () => vector([0, 0]).scaleFactorTo([1, 2]),
      result: undefined,
    }),
    define({
      desc: 'scaleFactorTo: (1, 2) is 1/t times (t, 2t), whatever t',
      promise: async () =>
        (await vector(['t', '2t']).scaleFactorTo([1, 2]))?.isEqual('\\frac{1}{t}'),
      result: true,
    }),
    define({
      desc: 'scaleFactorTo: pairs with scale',
      promise: async () => {
        const u = vector([2, -3, 1])
        const k = await u.scaleFactorTo(u.scale('\\frac{3}{2}'))
        return k?.isEqual('\\frac{3}{2}')
      },
      result: true,
    }),
    define({
      desc: 'areDependent: (1, 2) and (3, 6)',
      promise: () => vector.areDependent([1, 2], [3, 6]),
      result: true,
    }),
    define({
      desc: 'areDependent: (2, -1) and (4, 1) are independent',
      promise: () => vector.areDependent([2, -1], [4, 1]),
      result: false,
    }),
    define({
      desc: 'areDependent: a family with the zero vector is dependent',
      promise: () => vector.areDependent([0, 0, 0], [1, 2, 3]),
      result: true,
    }),
    define({
      desc: 'areDependent: x3 = 2 x1 - x2 in ℝ³',
      promise: () => vector.areDependent([1, 0, 2], [2, 1, 0], [0, 1, -4]),
      result: true,
    }),
    define({
      desc: 'areDependent: a basis of ℝ³ is independent',
      promise: () => vector.areDependent([1, 1, 0], [0, 1, 1], [1, 0, 1]),
      result: false,
    }),
    define({
      desc: 'areDependent: three vectors of ℝ² are dependent',
      promise: () => vector.areDependent([1, 0], [0, 1], [1, 1]),
      result: true,
    }),
    define({
      desc: 'areDependent: two vectors of ℝ⁴, one twice the other',
      promise: () => vector.areDependent([1, 0, 2, -1], [2, 0, 4, -2]),
      result: true,
    }),
    define({
      desc: 'areDependent: two independent vectors of ℝ³',
      promise: () => vector.areDependent([1, 2, -1], [2, 4, 1]),
      result: false,
    }),
    define({
      desc: 'isInSpan: (2, 3, 0) is in the plane z = 0',
      promise: () => vector([2, 3, 0]).isInSpan([1, 0, 0], [0, 1, 0]),
      result: true,
    }),
    define({
      desc: 'isInSpan: not dependence, (0, 1, 0) is outside the span of (1, 0, 0) and (2, 0, 0)',
      promise: async () => [
        await vector.areDependent([0, 1, 0], [1, 0, 0], [2, 0, 0]),
        await vector([0, 1, 0]).isInSpan([1, 0, 0], [2, 0, 0]),
      ],
      result: [true, false],
    }),
    define({
      desc: 'N: the components as numbers',
      promise: () => vector(['\\frac{1}{2}', 3]).N(),
      result: [0.5, 3],
    }),
    define({
      desc: 'norm: |(3, 4)| = 5',
      promise: () => vector([3, 4]).norm().N(),
      result: 5,
    }),
    define({
      desc: 'simplify: (x + x, 2 - 1) = (2x, 1)',
      promise: () => vector(['x + x', '2 - 1']).simplify().isEqual(['2x', 1]),
      result: true,
    }),
    define({
      desc: 'cross: (1, 2, 3) × (4, 5, 6) = (-3, 6, -3)',
      promise: () => components(vector([1, 2, 3]).cross([4, 5, 6])),
      result: [-3, 6, -3],
    }),
    define({
      desc: 'cross: is anticommutative',
      promise: () => components(vector([4, 5, 6]).cross([1, 2, 3])),
      result: [3, -6, 3],
    }),
    define({
      desc: 'cross: u × u = 0',
      promise: () => components(vector([1, 2, 3]).cross([1, 2, 3])),
      result: [0, 0, 0],
    }),
    define({
      desc: 'cross: is orthogonal to both factors',
      promise: () => {
        const n = vector([1, 2, 3]).cross([4, 5, 6])
        return [n.dot([1, 2, 3]).N(), n.dot([4, 5, 6]).N()]
      },
      result: [0, 0],
    }),
    define({
      desc: 'cross: with symbolic components',
      promise: () => vector(['a', 'b', 'c']).cross(['p', 'q', 'r']).latex(),
      result: '\\begin{bmatrix}br-cq\\\\cp-ar\\\\aq-bp\\end{bmatrix}',
    }),
    define({
      desc: 'dot: with symbolic components, written as they are given',
      promise: () => vector(['x', 'y']).dot(['y', 'x']).latex(),
      result: 'xy + yx',
    }),
    define({
      desc: 'dot: with LaTeX components',
      promise: () => vector(['\\frac{1}{2}', '\\sqrt{2}']).dot([2, '\\sqrt{2}']).N(),
      result: 3,
    }),
    define({
      desc: 'isEqual: compares components symbolically',
      promise: () => vector(['2x', 'x^2']).isEqual(['x + x', 'x \\cdot x']),
      result: true,
    }),
    define({
      desc: 'latex: LaTeX and MathJSON components',
      promise: () => vector(['\\frac{1}{2}', ['Power', 'x', 2]]).latex(),
      result: '\\begin{bmatrix}\\frac{1}{2}\\\\x^2\\end{bmatrix}',
    }),
    define({
      desc: 'latex: carries out instructions in components',
      promise: () => vector(['x + x', 1]).simplify().latex(),
      result: '\\begin{bmatrix}2 x\\\\1\\end{bmatrix}',
    }),
    define({
      desc: 'norm: with symbolic components',
      promise: () => vector(['x', 'y']).norm().latex(),
      result: '\\sqrt{x^2 + y^2}',
    }),
    define({
      desc: 'abs: the absolute value of each component, simplified',
      promise: () => vector(['-3', '\\sqrt{2}', 'a']).abs().latex(),
      result: '\\begin{bmatrix}3\\\\\\sqrt{2}\\\\\\vert a\\vert\\end{bmatrix}',
    }),
    define({
      desc: 'absWhereKnown: positive where the sign is known, as it is otherwise',
      promise: () => vector(['-3', '\\sqrt{2} - 2', 'c - a']).absWhereKnown().latex(),
      result: '\\begin{bmatrix}3\\\\2-\\sqrt{2}\\\\c-a\\end{bmatrix}',
    }),
    define({
      desc: 'norm: |(1, 2, 2)| = 3',
      promise: () => vector([1, 2, 2]).norm().N(),
      result: 3,
    }),
  ])('$desc', async ({ promise, result }) => {
    expect(await promise()).toEqual(result)
  })

  test.each<{ desc: string; f: () => unknown; error: string | RegExp }>([
    {
      desc: 'cross: non-3D vectors',
      f: () => vector([1, 2]).cross([3, 4]),
      error: 'only defined for 3-dimensional vectors',
    },
    {
      desc: 'cross: a 3D vector with a 2D one',
      f: () => vector([1, 2, 3]).cross([3, 4]),
      error: 'only defined for 3-dimensional vectors',
    },
    {
      desc: 'dot: different dimensions',
      f: () => vector([1, 2]).dot([1, 2, 3]),
      error: 'dot product of vectors of different dimensions',
    },
    {
      desc: 'add: different dimensions',
      f: () => vector([1, 2]).add([1, 2, 3]),
      error: 'sum of vectors of different dimensions',
    },
    {
      desc: 'subtract: different dimensions',
      f: () => vector([1, 2]).subtract([1]),
      error: 'difference of vectors of different dimensions',
    },
    {
      desc: 'unparsable LaTeX component',
      f: () => vector(['\\frac{1}']),
      error: /Invalid LaTeX/,
    },
  ])('throws: $desc', ({ f, error }) => {
    expect(f).toThrow(error)
  })

  test.each([
    {
      desc: 'areDependent: symbols, whose dependence can change with their values',
      promise: () => vector.areDependent(['a', 'b'], ['b', 'a']),
      error: 'only computed for numbers',
    },
    {
      desc: 'isInSpan: symbols',
      promise: () => vector(['a', 1]).isInSpan([1, 0]),
      error: 'only computed for numbers',
    },
    {
      desc: 'isInSpan: no vector to span',
      promise: () => vector([1, 2]).isInSpan(),
      error: 'at least one vector',
    },
    {
      desc: 'scaleFactorTo: different dimensions',
      promise: () => vector([1, 2]).scaleFactorTo([1, 2, 3]),
      error: 'scale factor of vectors of different dimensions',
    },
  ])('refuses: $desc', async ({ promise, error }) => {
    await expect(promise()).rejects.toThrow(error)
  })
})

describe('requests to SymAPI', () => {
  const x2 = expr('x^2')
  const asked = async (promise: () => unknown) => {
    takeSymapiRequests()
    const result = await promise()
    return { result, requests: takeSymapiRequests() }
  }

  test.each<{ desc: string; promise: () => unknown; requests: { path: string; body: unknown }[] }>([
    {
      desc: 'isEqual asks nothing when Compute Engine is sure',
      promise: () => x2.isEqual('x \\cdot x'),
      requests: [],
    },
    {
      desc: 'isEqual asks equal with both expressions when Compute Engine is not sure',
      promise: () => expr('\\sqrt{x^2}').isEqual('x'),
      requests: [{ path: '/expr/equal', body: { expr1: expr('\\sqrt{x^2}').json, expr2: 'x' } }],
    },
    {
      desc: 'isEqual awaits a promised expression first',
      promise: () => expr('\\sqrt{x^2}').isEqual(Promise.resolve('x')),
      requests: [{ path: '/expr/equal', body: { expr1: expr('\\sqrt{x^2}').json, expr2: 'x' } }],
    },
    {
      desc: 'checkRoot decides a number without asking SymAPI',
      promise: () => expr('x - 2').checkRoot(2),
      requests: [],
    },
    {
      desc: 'degree asks in x by default',
      promise: () => x2.degree(),
      requests: [{ path: '/expr/degree', body: { expr: x2.json, x: 'x' } }],
    },
    {
      desc: 'degree asks in the given variable',
      promise: () => x2.degree('y'),
      requests: [{ path: '/expr/degree', body: { expr: x2.json, x: 'y' } }],
    },
    ...(['gt', 'geq', 'lt', 'leq'] as const).map((comparison) => ({
      desc: `${comparison} asks compare with comparison ${comparison}`,
      promise: () => x2[comparison](0),
      requests: [{ path: '/expr/compare', body: { expr1: x2.json, expr2: 0, comparison } }],
    })),
    {
      desc: 'in asks inSet with the set second',
      promise: () => expr('a').in('\\mathbb{N}'),
      requests: [{ path: '/expr/inSet', body: { expr1: 'a', expr2: expr('\\mathbb{N}').json } }],
    },
    {
      desc: 'in decides a number without asking SymAPI',
      promise: () =>
        Promise.all([
          expr(-6).in('\\mathbb{Z}'),
          expr('\\frac{1}{2}').in('\\mathbb{Z}'),
          expr('\\frac{1}{2}').in('\\mathbb{Q}'),
          expr(-2).in('\\mathbb{N}'),
          expr('\\sqrt{2}').in('\\mathbb{R}'),
        ]),
      requests: [],
    },
    {
      desc: 'isEquivalent asks equivalent',
      promise: () => expr('x = 2').isEquivalent('2x = 4'),
      requests: [
        {
          path: '/expr/equivalent',
          body: { expr1: expr('x = 2').json, expr2: expr('2x = 4').json },
        },
      ],
    },
    ...(['isExpanded', 'isFactored', 'isTrue', 'isPartialFractionDecomposition'] as const).map(
      (method) => ({
        desc: `${method} asks ${method} with the expression`,
        promise: () => x2[method](),
        requests: [{ path: `/expr/${method}`, body: { expr: x2.json } }],
      }),
    ),
    {
      desc: 'match asks match with the pattern second',
      promise: () => x2.match('a^2'),
      requests: [{ path: '/expr/match', body: { expr1: x2.json, expr2: expr('a^2').json } }],
    },
    {
      desc: 'roots asks for real roots by default',
      promise: () => x2.roots(),
      requests: [{ path: '/expr/roots', body: { expr: x2.json, complex: false } }],
    },
    {
      desc: 'roots asks for complex roots on demand',
      promise: () => x2.roots(true),
      requests: [{ path: '/expr/roots', body: { expr: x2.json, complex: true } }],
    },
    {
      desc: 'latex leaves expressions without instructions to Compute Engine',
      promise: () => x2.latex(),
      requests: [],
    },
    {
      desc: 'latex differentiates a polynomial without asking SymAPI',
      promise: () => x2.diff().latex(),
      requests: [],
    },
    {
      desc: 'latex asks SymAPI to carry out other instructions',
      promise: () => x2.factor().latex(),
      requests: [{ path: '/expr/latex', body: { expr: ['Factor', x2.json] } }],
    },
    {
      desc: 'apply asks once for the result',
      promise: () => x2.expand().apply(),
      requests: [{ path: '/expr/apply', body: { expr: ['Expand', x2.json] } }],
    },
    {
      desc: 'python with sympy carries out instructions first',
      promise: () => x2.diff().python(true),
      requests: [{ path: '/expr/apply', body: { expr: ['Derivative', x2.json, 'x'] } }],
    },
    {
      desc: 'isEqual with an error is decided by Compute Engine',
      promise: () => expr('\\pi').isEqual(3.14, { tolerance: 0.01 }),
      requests: [],
    },
    {
      desc: 'isEqual with an error carries out instructions first',
      promise: () => x2.diff().subs({ x: 1 }).isEqual(2, { tolerance: 0.01 }),
      requests: [
        { path: '/expr/apply', body: { expr: ['Subs', ['Derivative', x2.json, 'x'], 'x', 1] } },
      ],
    },
    {
      desc: 'isEqual with an error carries out the instructions of the other expression too',
      promise: () => expr(3).isEqual(x2.diff().subs({ x: 1.5 }), { tolerance: 0.01 }),
      requests: [
        { path: '/expr/apply', body: { expr: ['Subs', ['Derivative', x2.json, 'x'], 'x', 1.5] } },
      ],
    },
    {
      desc: 'apply carried out by Compute Engine asks nothing',
      promise: () => expr('2 + 3').apply(),
      requests: [],
    },
    {
      desc: 'set isEqual asks setEqual',
      promise: () => expr('\\{1\\}', 'set').isEqual('\\{1\\}'),
      requests: [
        {
          path: '/expr/setEqual',
          body: { expr1: expr('\\{1\\}').json, expr2: expr('\\{1\\}').json },
        },
      ],
    },
    {
      desc: 'set isSubset asks subset',
      promise: () => expr('\\{1\\}', 'set').isSubset('\\{1, 2\\}'),
      requests: [
        {
          path: '/expr/subset',
          body: { expr1: expr('\\{1\\}').json, expr2: expr('\\{1, 2\\}').json },
        },
      ],
    },
    {
      desc: 'solve sends a Solve instruction over the reals by default',
      promise: () => x2.solve().isEqual('\\{0\\}'),
      requests: [
        {
          path: '/expr/setEqual',
          body: {
            expr1: ['Solve', x2.json, 'x', 'RealNumbers'],
            expr2: expr('\\{0\\}').json,
          },
        },
      ],
    },
    {
      desc: 'vector isEqual asks equal only for the components Compute Engine is not sure of',
      promise: () => vector([1, '\\sqrt{x^2}']).isEqual([1, 'x']),
      requests: [{ path: '/expr/equal', body: { expr1: expr('\\sqrt{x^2}').json, expr2: 'x' } }],
    },
    {
      desc: 'vector isEqual does not ask when dimensions differ',
      promise: () => vector([1]).isEqual([1, 2]),
      requests: [],
    },
    {
      desc: 'quantity isEqual is decided by Compute Engine',
      promise: () => quantity(1000, 'g').isEqual([1, 'kg']),
      requests: [],
    },
    {
      desc: 'Compute Engine methods do not ask SymAPI',
      promise: () => [
        x2.evaluate(),
        x2.N(),
        x2.subs({ x: 2 }).N(),
        x2.count('x'),
        x2.hasSymbol(),
        x2.python(),
        expr('1 + i').isComplexRectangular(),
      ],
      requests: [],
    },
  ])('$desc', async ({ promise, requests }) => {
    expect((await asked(promise)).requests).toEqual(requests)
  })

  test.each<{ desc: string; promise: () => Promise<unknown>; result: unknown }>([
    {
      desc: 'an undecidable comparison is undefined, not null',
      promise: () => expr('x').gt(0),
      result: undefined,
    },
    {
      desc: 'an undecidable membership is undefined, not null',
      promise: () => expr('x').in('\\mathbb{Q}'),
      result: undefined,
    },
    {
      desc: 'the degree of 0 is -Infinity, not null',
      promise: () => expr(0).degree(),
      result: -Infinity,
    },
    {
      desc: 'roots are returned as latex strings',
      promise: () => expr('x^2 - 1').roots(),
      result: ['-1', '1'],
    },
  ])('$desc', async ({ promise, result }) => {
    expect(await promise()).toEqual(result)
  })

  test('errors from SymAPI reject with its status and detail', async () => {
    await expect(expr('\\sin x').degree()).rejects.toThrow(
      /^HTTP 422: .* is not a polynomial in x$/,
    )
  })
})

describe('Expression schema', () => {
  test('accepts an expression', () => {
    expect(v.is(Expression, expr('x^2'))).toBe(true)
  })

  test('refuses LaTeX left unfinished, such as an empty bracket MathLive writes as one is typed', () => {
    expect(() => expr('\\left(x-2\\right)\\left(\\right)')).toThrow()
    expect(() => expr('(x-2)(')).toThrow()
    expect(expr('\\left(x-2\\right)\\left(x+2\\right)').toString()).toBeTruthy()
  })

  test('takes neither a quantity nor a vector for an expression', () => {
    expect(v.is(Expression, quantity('3', 'm'))).toBe(false)
    expect(v.is(Expression, vector(['1', '2']))).toBe(false)
  })
})

describe('grading the form of an answer', () => {
  test.each<Test>([
    ...(
      [
        ['\\frac{3}{4}', true],
        ['\\frac{6}{8}', false],
        ['\\frac{3}{1}', false],
        ['\\frac{3}{-4}', false],
        ['\\frac{1.5}{2}', false],
        ['\\frac{\\frac{1}{2}}{3}', false],
        ['\\sqrt{8}', false],
        ['\\sqrt{1}', false],
        ['2\\sqrt{2} + 1', true],
        ['\\frac{1}{\\sqrt{2}}', false],
        ['\\frac{\\sqrt{2}}{2}', true],
        ['\\frac{2\\sqrt{3}}{4}', false],
        ['\\frac{2x + 4}{6}', false],
        ['\\frac{x + 2}{3}', true],
        ['\\sqrt[3]{16}', false],
        ['\\sqrt[3]{5}', true],
      ] as const
    ).map(([latex, result]) =>
      define({ desc: `isSimplified: ${latex}`, promise: () => expr(latex).isSimplified(), result }),
    ),
    define({
      desc: 'numerator and denominator: as written',
      promise: () => [
        expr('\\frac{6}{8}').numerator().json,
        expr('\\frac{6}{8}').denominator().json,
      ],
      result: [6, 8],
    }),
    define({
      desc: 'numerator and denominator: of a negative fraction, and of what is not a fraction',
      promise: () => [expr('-\\frac{3}{4}').numerator().json, expr('x + 1').denominator().json],
      result: [['Negate', 3], 1],
    }),
    define({
      desc: 'denominator: of the simplified fraction',
      promise: async () => (await expr('\\frac{6}{8}').simplify().apply()).denominator().json,
      result: 4,
    }),
    ...(
      [
        ['\\frac{\\sqrt{2}}{2}', true],
        ['0.707', false],
        ['3{,}14', false],
        ['0.\\overline{3}', true],
        [2, true],
        [0.5, false],
      ] as const
    ).map(([input, result]) =>
      define({ desc: `isExact: ${input}`, promise: () => expr(input).isExact(), result }),
    ),
    define({
      desc: 'a decimal comma written 3{,}14 is read as 3.14',
      promise: () => expr('3{,}14').N(),
      result: 3.14,
    }),
    ...(
      [
        ['3.14', '\\pi', 2, true],
        ['3{,}14', '\\pi', 2, true],
        ['3.1416', '\\pi', 2, false],
        ['3.15', '\\pi', 2, false],
        ['3.1', '\\pi', 2, false],
        ['3', '\\pi', 0, true],
        ['2.67', '2.675', 2, true],
        ['2.68', '2.675', 2, true],
        ['1.40', '\\sqrt{2}', 2, false],
        ['\\frac{157}{50}', '\\pi', 2, false],
      ] as const
    ).map(([attempt, value, decimals, result]) =>
      define({
        desc: `isRoundingOf: ${attempt} rounds ${value} to ${decimals} decimals: ${result}`,
        promise: () => expr(attempt).isRoundingOf(value, decimals),
        result,
      }),
    ),
    define({
      desc: 'isRoundingOf: of a value still to compute',
      promise: () => expr('2.67').isRoundingOf(expr('x^2').integrate('x', 0, 2), 2),
      result: true,
    }),
    ...(
      [
        ['0.0450', 3],
        ['1.20 \\times 10^{3}', 3],
        ['1200', 2],
        ['9{,}81', 3],
        ['-0.5', 1],
      ] as const
    ).map(([latex, n]) =>
      define({
        desc: `hasSignificantFigures: ${latex} has ${n}`,
        promise: () => [
          expr(latex).hasSignificantFigures(n),
          expr(latex).hasSignificantFigures(n + 1),
        ],
        result: [true, false],
      }),
    ),
    define({
      desc: 'hasSignificantFigures: an expression has none',
      promise: () => expr('x + 1').hasSignificantFigures(1),
      result: false,
    }),
    ...(
      [
        ['x = 3', 'x', true],
        ['3 = x', 'x', true],
        ['x = \\frac{\\sqrt{5}}{2}', 'x', true],
        ['2x = 6', 'x', false],
        ['x = 2x + 1', 'x', false],
        ['y = 3', 'y', true],
        ['x + 1', 'x', false],
      ] as const
    ).map(([latex, x, result]) =>
      define({ desc: `isSolvedFor: ${latex}`, promise: () => expr(latex).isSolvedFor(x), result }),
    ),
    ...(
      [
        ['2(x - 1)^2 + 3', true],
        ['-(x + 2)^2', true],
        ['2x^2 - 4x + 5', false],
        ['(x - 1)^3', false],
      ] as const
    ).map(([latex, result]) =>
      define({
        desc: `isVertexForm: ${latex}`,
        promise: () => expr(latex).isVertexForm('x'),
        result,
      }),
    ),
    define({
      desc: 'lhs and rhs: the sides of an equation',
      promise: () => [expr('2x + 1 = 5').lhs().json, expr('2x + 1 < 5').rhs().json],
      result: [expr('2x + 1').json, 5],
    }),
    define({
      desc: 'coefficients: from degree 0',
      promise: async () => (await expr('2x^2 - 3x + 1').coefficients()).map((c) => c.N()),
      result: [1, -3, 2],
    }),
    define({
      desc: 'coefficients: symbolic, in another variable',
      promise: async () => (await expr('a t^2 + b').coefficients('t')).map((c) => c.json),
      result: ['b', 0, 'a'],
    }),
    define({
      desc: 'commonRoots: the roots shared',
      promise: () => expr('x^2 - 1').commonRoots('x^2 + x'),
      result: ['-1'],
    }),
    define({
      desc: 'domain: compared with a set minus and with French intervals',
      promise: async () => {
        const domain = await expr('\\frac{1}{x - 1}').domain()
        return Promise.all([
          domain.isEqual('\\mathbb{R} \\setminus \\{1\\}'),
          domain.isEqual(']-\\infty, 1[ \\cup ]1, +\\infty['),
          domain.isEqual(']-\\infty, 1]'),
        ])
      },
      result: [true, true, false],
    }),
    define({
      desc: 'domain: of a square root, displayed in French',
      promise: async () => {
        const domain = await expr('\\sqrt{x - 2}').domain()
        return [await domain.isEqual('[2 ; +\\infty['), await domain.latex()]
      },
      result: [true, '[2 ; +\\infty['],
    }),
    define({
      desc: 'limit: at a point, from each side and at infinity',
      promise: () =>
        Promise.all([
          expr('\\frac{\\sin x}{x}').limit('x', 0).isEqual(1),
          expr('\\frac{1}{x}').limit('x', 0, 'right').isEqual('\\infty'),
          expr('\\frac{1}{x}').limit('x', 0, 'left').isEqual('-\\infty'),
          expr('\\frac{2x + 1}{x}').limit('x', '\\infty').isEqual(2),
        ]),
      result: [true, true, true, true],
    }),
    define({
      desc: 'limit: displays its value',
      promise: () => expr('\\frac{2x + 1}{x}').limit('x', '\\infty').latex(),
      result: '2',
    }),
    define({
      desc: 'French intervals: open, closed, with ; and a decimal comma, joined, as sets',
      promise: () =>
        [
          ']2, 5]',
          '[1 ; 3[',
          '\\left]2, 5\\right]',
          '[1,5 ; 3]',
          '[\\sqrt[3]{2}, 5]',
          ']-\\infty, 0[ \\cup ]0, +\\infty[',
        ].map((latex) => expr(latex, 'set').json),
      result: [
        ['Interval', ['Open', 2], 5],
        ['Interval', 1, ['Open', 3]],
        ['Interval', ['Open', 2], 5],
        ['Interval', 1.5, 3],
        ['Interval', ['Root', 2, 3], 5],
        [
          'Union',
          ['Interval', ['Open', ['Negate', 'PositiveInfinity']], ['Open', 0]],
          ['Interval', ['Open', 0], ['Open', 'PositiveInfinity']],
        ],
      ],
    }),
    define({
      desc: 'French intervals: an expression that does not parse otherwise',
      promise: () => expr(']2, 5]').json,
      result: ['Interval', ['Open', 2], 5],
    }),
    define({
      desc: 'French intervals: a closed one is a list for an expression, an interval for a set',
      promise: () => [expr('[0, 10]').json, expr('[0, 10]', 'set').json],
      result: [
        ['List', 0, 10],
        ['Interval', 0, 10],
      ],
    }),
    define({
      desc: 'French intervals: compared as sets',
      promise: () => expr(']2, 5]', 'set').isSubset('[0 ; 10]'),
      result: true,
    }),
    define({
      desc: 'French intervals: displayed in French',
      promise: () => expr(']-\\infty, 0[ \\cup ]0, 1]', 'set').latex(),
      result: ']-\\infty ; 0[ \\cup ]0 ; 1]',
    }),
  ])('$desc', async ({ promise, result }) => {
    expect(await promise()).toEqual(result)
  })

  test('lhs throws for what is not an equation', () => {
    expect(() => expr('x + 1').lhs()).toThrow(/Only equations and inequalities have sides/)
  })
})

describe('vector.fromLatex', () => {
  const read = (latex: string) => vector.fromLatex(latex).components.map((c) => c.rawInput)

  test('reads components between parentheses or brackets, as a teacher writes them', () => {
    expect(read('(1, -2)')).toEqual(['1', '-2'])
    expect(read('[1,-2,3]')).toEqual(['1', '-2', '3'])
    expect(read('\\left(1, -2\\right)')).toEqual(['1', '-2'])
  })

  test('splits only between components: a fraction or a function of two arguments stays whole', () => {
    expect(read('(\\frac{1}{2}, f(1, 2))')).toHaveLength(2)
  })

  test('reads a column or a row of a matrix environment', () => {
    expect(read('\\begin{pmatrix}1\\\\-2\\end{pmatrix}')).toEqual(['1', '-2'])
    expect(read('\\begin{bmatrix}1 & -2 & 0\\end{bmatrix}')).toEqual(['1', '-2', '0'])
    expect(read('\\begin{pmatrix}1\\\\-2\\\\\\end{pmatrix}')).toEqual(['1', '-2'])
  })

  test('refuses a component left empty, a matrix, or components without delimiters', () => {
    expect(() => vector.fromLatex('(1, )')).toThrow()
    expect(() => vector.fromLatex('()')).toThrow()
    expect(() => vector.fromLatex('\\begin{pmatrix}1 & 2\\\\3 & 4\\end{pmatrix}')).toThrow()
    expect(() => vector.fromLatex('1, 2')).toThrow()
  })

  test('is saved as written, so that it reads the same again', () => {
    expect(JSON.stringify(vector.fromLatex('(1, -2)'))).toBe('"(1, -2)"')
  })
})

describe('vector methods for grading', () => {
  const u = vector(['1', '2'])
  test.each<Test>([
    define({ desc: 'dimension', promise: () => vector(['1', '2', '3']).dimension, result: 3 }),
    define({
      desc: 'fromPoints: from A to B',
      promise: () => vector.fromPoints(['1', '2'], ['4', '6']).N(),
      result: [3, 4],
    }),
    define({
      desc: 'isParallel: multiples, not, the zero vector, and in 3D',
      promise: () =>
        Promise.all([
          u.isParallel(['-2', '-4']),
          u.isParallel(['2', '1']),
          u.isParallel(['0', '0']),
          vector(['1', '0', 'a']).isParallel(['2', '0', '2a']),
        ]),
      result: [true, false, true, true],
    }),
    define({
      desc: 'isOrthogonal',
      promise: () => Promise.all([u.isOrthogonal(['-2', '1']), u.isOrthogonal(['1', '1'])]),
      result: [true, false],
    }),
    define({
      desc: 'isUnit',
      promise: () => Promise.all([vector(['\\frac{3}{5}', '\\frac{4}{5}']).isUnit(), u.isUnit()]),
      result: [true, false],
    }),
    define({
      desc: 'angle: in radians',
      promise: () => vector(['1', '0']).angle(['1', '1']).isEqual('\\frac{\\pi}{4}'),
      result: true,
    }),
    define({
      desc: 'normalize: the unit vector',
      promise: () => vector(['3', '4']).normalize().N(),
      result: [0.6, 0.8],
    }),
    define({
      desc: 'projection: onto another vector',
      promise: () => vector(['2', '3']).projection(['1', '1']).N(),
      result: [2.5, 2.5],
    }),
    define({
      desc: 'isEqual: within an error',
      promise: () => vector(['\\sqrt{2}', '1']).isEqual(['1.414', '1'], { tolerance: 0.001 }),
      result: true,
    }),
    define({
      desc: 'N: rounded',
      promise: () => vector(['\\sqrt{2}', '\\pi']).N(2),
      result: [1.41, 3.14],
    }),
  ])('$desc', async ({ promise, result }) => {
    expect(await promise()).toEqual(result)
  })
})

describe('quantity methods for grading', () => {
  const magnitudeAndUnit = (q: ReturnType<typeof quantity>) => [q.magnitude.N(), q.unit]
  test.each<Test>([
    define({
      desc: 'add: in the unit of the first',
      promise: () => magnitudeAndUnit(quantity('1', 'km').add(['200', 'm'])),
      result: [1.2, 'km'],
    }),
    define({
      desc: 'multiply: by a quantity and by a number',
      promise: () => [
        magnitudeAndUnit(quantity('3', 'm').multiply(['2', 's'])),
        magnitudeAndUnit(quantity('3', 'm').multiply(2)),
      ],
      result: [
        [6, ['Multiply', 'm', 's']],
        [6, 'm'],
      ],
    }),
    define({
      desc: 'divide: a distance by a time is a speed',
      promise: () => magnitudeAndUnit(quantity('100', 'km').divide(['2', 'h'])),
      result: [50, ['Divide', 'km', 'h']],
    }),
    define({
      desc: 'pow: the unit too',
      promise: () => magnitudeAndUnit(quantity('3', 'm').pow(2)),
      result: [9, ['Power', 'm', 2]],
    }),
    define({
      desc: 'measuresSameAs: a unit or a quantity',
      promise: () => [
        quantity('25', 'm/s').measuresSameAs('km/h'),
        quantity('25', 'm').measuresSameAs('km/h'),
        quantity('25', 'm/s').measuresSameAs(['90', 'km/h']),
      ],
      result: [true, false, true],
    }),
    define({
      desc: 'isInUnit: the same unit or one equal to it',
      promise: () => [
        quantity('1.2', 'km').isInUnit('km'),
        quantity('1200', 'm').isInUnit('km'),
        quantity('3', 'J').isInUnit('kg*m^2/s^2'),
        quantity('3', 'J').isInUnit('s'),
      ],
      result: [true, false, true, false],
    }),
    define({
      desc: 'isEqual: with a relative tolerance',
      promise: () =>
        Promise.all([
          quantity('98', 'cm').isEqual(['1', 'm'], { tolerance: '5%' }),
          quantity('90', 'cm').isEqual(['1', 'm'], { tolerance: '5%' }),
        ]),
      result: [true, false],
    }),
    define({
      desc: 'hasSignificantFigures: of the magnitude as written',
      promise: () => [
        quantity('9.81', 'm/s^2').hasSignificantFigures(3),
        quantity(['Quantity', '1.20 \\times 10^{3}', 'm']).hasSignificantFigures(3),
        quantity({ magnitude: '0.050', unit: 'kg' }).hasSignificantFigures(2),
        quantity('9.81', 'm/s^2').hasSignificantFigures(2),
      ],
      result: [true, true, true, false],
    }),
    define({
      desc: 'toSI: a named unit, or base units',
      promise: () => [
        magnitudeAndUnit(quantity('2', 'kN').toSI()),
        magnitudeAndUnit(quantity('90', 'km/h').toSI()),
      ],
      result: [
        [2000, 'N'],
        [25, ['Divide', 'm', 's']],
      ],
    }),
  ])('$desc', async ({ promise, result }) => {
    expect(await promise()).toEqual(result)
  })
})

describe('quantity from LaTeX', () => {
  const field = (magnitude: string, unit: string) =>
    `\\placeholder[magnitude]{${magnitude}}\\,\\placeholder[unit]{${unit}}`

  test.each([
    ['km/h', '90\\,\\mathrm{km/h}'],
    ['\\frac{m}{s^{2}}', '90\\,\\mathrm{m/s^{2}}'],
    ['kg\\cdot m/s^2', '90\\,\\mathrm{kg\\cdot m/s^{2}}'],
    ['\\frac{\\mathrm{km}}{\\mathrm{h}}', '90\\,\\mathrm{km/h}'],
    ['\\Omega', '90\\,\\mathrm{ohm}'],
    ['\\min', '90\\,\\mathrm{min}'],
    ['^{\\circ}C', '90\\,\\mathrm{degC}'],
  ])('reads the unit %p as a student types it', (unit, latex) => {
    expect(quantity(field('90', unit)).latex()).toBe(latex)
  })

  test('reads the magnitude as written, for its significant figures', () => {
    const answer = quantity(field('9{,}810', 'm/s^2'))
    expect(answer.magnitude.N()).toBe(9.81)
    expect(answer.hasSignificantFigures(4)).toBe(true)
  })

  test('compares with any unit that measures the same thing', async () => {
    expect(await quantity(field('90', 'km/h')).isEqual(['25', 'm/s'])).toBe(true)
  })

  test('reads a quantity written in LaTeX', () => {
    expect(quantity('9.81\\,\\mathrm{m/s^2}').json).toEqual(quantity('9.81', 'm/s^2').json)
  })

  test('reads a magnitude and a unit', () => {
    expect(quantity(['90', 'km/h']).latex()).toBe('90\\,\\mathrm{km/h}')
  })

  test('is saved as the LaTeX it was read from', () => {
    expect(JSON.stringify(quantity(field('90', 'km/h')))).toBe(JSON.stringify(field('90', 'km/h')))
  })

  test.each([
    ['an empty magnitude', field('', 'm'), /Incomplete quantity/],
    ['an empty unit', field('2', ''), /Incomplete quantity/],
    ['an unknown unit', field('2', 'xyz'), /Invalid quantity/],
    ['no unit', '9.81', /Not a quantity/],
  ])('throws on %s', (_, latex, error) => {
    expect(() => quantity(latex)).toThrow(error)
  })
})

describe('the variable of an operation', () => {
  test('is the only unknown when none is given', () => {
    expect(expr('t^3').diff().json).toEqual(['Derivative', ['Power', 't', 3], 't'])
    expect((expr('e^{2t}').diff().json as unknown as unknown[])[2]).toBe('t')
  })

  test('is any for a constant', () => {
    expect(expr('5').diff().json).toEqual(['Derivative', 5, 'x'])
  })

  test('must be named when there are several unknowns, rather than guessed', () => {
    expect(() => expr('ax^2').diff()).toThrow(/Name the variable .* a, x/)
    expect(() => expr('ax^2').checkRoot(1)).toThrow(/Name the variable/)
    expect(() => expr('x^2 y^3').degree()).toThrow(/Name the variable/)
    expect((expr('ax^2').diff('x').json as unknown as unknown[])[2]).toBe('x')
  })
})

describe('matrix', () => {
  const squeeze = (latex: string | number) => String(latex).replace(/\s+/g, '')

  test('is read from its rows, as LaTeX and NumPy write it', async () => {
    const A = matrix([
      ['1', '2', '3'],
      ['4', '5', '6'],
    ])
    expect(A.rows.map(components)).toEqual([
      [1, 2, 3],
      [4, 5, 6],
    ])
    expect(A.columns.map(components)).toEqual([
      [1, 4],
      [2, 5],
      [3, 6],
    ])
    expect(squeeze(await A.latex())).toBe('\\begin{bmatrix}1&2&3\\\\4&5&6\\end{bmatrix}')
  })

  test('fromRows takes the rows, and fromColumns the columns, vectors included', () => {
    const u = vector(['1', '2'])
    expect(matrix.fromRows(u, ['3', '4']).json).toEqual(
      matrix([
        ['1', '2'],
        ['3', '4'],
      ]).json,
    )
    expect(matrix.fromColumns(u, ['3', '4']).json).toEqual(
      matrix([
        ['1', '3'],
        ['2', '4'],
      ]).json,
    )
    expect(matrix.fromColumns(['1', '2', '3'], ['4', '5', '6']).columns.map(components)).toEqual([
      [1, 2, 3],
      [4, 5, 6],
    ])
  })

  test.each([
    ['no rows', () => matrix([])],
    ['empty rows', () => matrix([[], []])],
    ['rows of different lengths', () => matrix([['1', '2'], ['3']])],
    ['columns of different lengths', () => matrix.fromColumns(['1', '2'], ['3'])],
  ])('refuses %s', (_, make) => {
    expect(make).toThrow(/matrix/)
  })

  test('shows its determinant written out, as a vmatrix', async () => {
    const det = matrix([
      ['1', '-2'],
      ['\\frac{1}{2}', 'a'],
    ]).det()
    expect(squeeze(await det.latex())).toBe('\\begin{vmatrix}1&-2\\\\\\frac{1}{2}&a\\end{vmatrix}')
    expect(squeeze(await writeLatex(det))).toBe(
      '\\begin{vmatrix}1&-2\\\\\\frac{1}{2}&a\\end{vmatrix}',
    )
  })

  test.each([
    ['1×1', [['7']], '7'],
    [
      '2×2',
      [
        ['1', '2'],
        ['3', '4'],
      ],
      '-2',
    ],
    [
      '3×3',
      [
        ['2', '0', '1'],
        ['1', '3', '2'],
        ['1', '1', '1'],
      ],
      '0',
    ],
    [
      '3×3, invertible',
      [
        ['1', '2', '3'],
        ['0', '1', '4'],
        ['5', '6', '0'],
      ],
      '1',
    ],
    [
      'with fractions',
      [
        ['\\frac{1}{2}', '1'],
        ['\\frac{1}{3}', '2'],
      ],
      '\\frac{2}{3}',
    ],
  ])('gives the value of a %s determinant', async (_, rows, value) => {
    const det = matrix(rows).det()
    expect(det.N()).toBeCloseTo(expr(value).N(), 12)
    expect(await det.isEqual(value)).toBe(true)
  })

  test('gives the determinant of symbols and roots exactly', async () => {
    expect(
      await matrix([
        ['a', 'b'],
        ['c', 'd'],
      ])
        .det()
        .isEqual('ad - bc'),
    ).toBe(true)
    // Compute Engine's own determinant gives 4.4e-16 here.
    expect(
      await matrix([
        ['\\sqrt{2}', '1'],
        ['2', '\\sqrt{2}'],
      ])
        .det()
        .isEqual(0),
    ).toBe(true)
  })

  test("gives the determinant's value as its steps", async () => {
    const steps = await matrix([
      ['1', '2'],
      ['3', '4'],
    ])
      .det()
      .steps()
    expect(steps.at(-1)!.N()).toBe(-2)
  })

  test('has a determinant only when square', () => {
    expect(() =>
      matrix([
        ['1', '2', '3'],
        ['4', '5', '6'],
      ]).det(),
    ).toThrow(/square/)
    expect(() => matrix.fromColumns(['1', '2', '3'], ['4', '5', '6']).det()).toThrow(/3×2/)
  })

  test.each([
    [
      'an invertible 2×2 matrix',
      [
        ['1', '2'],
        ['3', '4'],
      ],
      2,
    ],
    [
      'two parallel rows',
      [
        ['1', '2'],
        ['2', '4'],
      ],
      1,
    ],
    [
      'the zero matrix',
      [
        ['0', '0'],
        ['0', '0'],
      ],
      0,
    ],
    [
      'a pivot in a later row',
      [
        ['0', '1'],
        ['1', '0'],
      ],
      2,
    ],
    [
      'a column of zeros',
      [
        ['0', '1', '2'],
        ['0', '2', '4'],
        ['0', '0', '1'],
      ],
      2,
    ],
    [
      'three vectors of the plane, as columns',
      [
        ['1', '0', '1'],
        ['0', '1', '1'],
      ],
      2,
    ],
    [
      'a dependent 3×3 matrix',
      [
        ['2', '0', '1'],
        ['1', '3', '2'],
        ['1', '1', '1'],
      ],
      2,
    ],
    [
      'fractions',
      [
        ['\\frac{1}{2}', '1'],
        ['1', '2'],
      ],
      1,
    ],
    [
      'decimals',
      [
        ['0.5', '1'],
        ['1', '2'],
      ],
      1,
    ],
    [
      'roots',
      [
        ['\\sqrt{2}', '1'],
        ['2', '\\sqrt{2}'],
      ],
      1,
    ],
    [
      'multiples of π',
      [
        ['\\pi', '1'],
        ['2\\pi', '2'],
      ],
      1,
    ],
  ])('gives the rank of %s', async (_, rows, rank) => {
    expect(await matrix(rows).rank()).toBe(rank)
  })

  test('gives the rank of vectors of ℝ⁴, the case isDependent threw on', async () => {
    const u = ['1', '2', '3', '4']
    expect(await matrix.fromColumns(u, ['2', '4', '6', '8']).rank()).toBe(1)
    expect(await matrix.fromColumns(u, ['0', '1', '0', '1']).rank()).toBe(2)
  })

  test('refuses the rank of symbols, which can depend on their values', async () => {
    // (a, b) and (b, a) are dependent when a = ±b, though a generic rank says 2.
    await expect(
      matrix([
        ['a', 'b'],
        ['b', 'a'],
      ]).rank(),
    ).rejects.toThrow(/only computed for numbers.*a, b/)
    await expect(matrix.fromColumns(['t', '2t'], ['1', '2']).isInvertible()).rejects.toThrow(
      /numbers/,
    )
  })

  test('is invertible when its rank is its size', async () => {
    expect(
      await matrix([
        ['1', '2'],
        ['3', '4'],
      ]).isInvertible(),
    ).toBe(true)
    expect(await matrix.fromColumns(['1', '2'], ['2', '4']).isInvertible()).toBe(false)
    expect(
      await matrix([
        ['\\sqrt{2}', '1'],
        ['2', '\\sqrt{2}'],
      ]).isInvertible(),
    ).toBe(false)
    await expect(
      matrix([
        ['1', '2', '3'],
        ['4', '5', '6'],
      ]).isInvertible(),
    ).rejects.toThrow(/square/)
  })
})

describe('fill', () => {
  const square = expr('(x + 1)^2')
  const filled = (latex: string, values: Record<string, Expression>) => expr(latex).fill(values)

  test.each([
    ['a value under a function', filled('\\sin(u x)', { u: -3 }), '\\sin(-3x)'],
    ['a power of a negative value, or of a sum', filled('u^2', { u: 'x - 3' }), '(x - 3)^2'],
    ['two values that name each other', filled('u - v', { u: 'v', v: 'u' }), 'v - u'],
    [
      'values still to be computed',
      filled('\\sin(u + v)', { u: square.expand(), v: square.diff() }),
      '\\sin(x^2 + 4x + 3)',
    ],
    ['an equation', filled('u x + v = 0', { u: 2, v: -6 }), 'x = 3'],
    ['what an integral integrates', filled('\\int_0^1 u dx', { u: square.diff() }), 3],
    ['the bounds of an integral', filled('\\int_u^v x dx', { u: 1, v: 3 }), 4],
  ] as const)('puts values in an expression: %s', async (_, value, expected) => {
    expect(await value.isEqual(expected)).toBe(true)
  })

  test('shows the signs and coefficients as written by hand', async () => {
    expect(await expr('u x^2 + v x + w').fill({ u: 1, v: -5, w: 6 }).latex()).toBe('x^2 - 5x + 6')
  })
})
