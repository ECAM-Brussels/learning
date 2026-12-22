import type { Check, python } from '@learning/repl'

/** The checks a step's `tests` and `mistakes` receive. */
export type Expect = ReturnType<typeof python.expect>

/**
 * The frequent mistakes of an exercise, as `PythonCode`'s `mistakes` gives them:
 * what the coach tells a student whose answer is wrong, keyed to a check that passes when the code makes the mistake.
 * Code in the text goes between backticks.
 */
export type Mistakes = Record<string, Check>

/** The code without its comments and the contents of its strings, whose characters aren't Python's operators. */
export const stripLiterals = (code: string) =>
  code.replaceAll(
    /#.*$|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/gm,
    (match) => (match.startsWith('#') ? '' : match.slice(0, 1).repeat(2)),
  )

/** Passes when every check passes: a mistake that needs several signs. */
export const all =
  (...checks: Check[]): Check =>
  async () => {
    for (const check of checks) {
      const result = await check()
      if (typeof result === 'boolean' ? !result : !result.passed) return false
    }
    return true
  }

/**
 * The code gives what a wrong program gives, which the mistake writes:
 * its result, or what it printed, is that of `model`, compared as `toEqualThatOf` compares them.
 * With `right`, the program that gives the right answer, only when the two give different values:
 * with some data, the mistake gives the right answer, and is then no mistake.
 *
 * @example
 * 'Ton angle est en radians…': gives(expect, 'import numpy as np\nnp.arccos(0.5)')
 */
export const gives = (expect: Expect, model: string, error?: number, right?: string) =>
  right === undefined
    ? expect.output().toEqualThatOf(model, error)
    : all(
        expect.output().toEqualThatOf(model, error),
        expect.not().output().toEqualThatOf(right, error),
      )

/** The code runs, but neither prints anything nor ends on a value: the student forgot to show the answer. */
export const showsNothing = (expect: Expect): Mistakes => ({
  'Ton code calcule, mais ne montre rien\u00a0: écris le résultat seul sur la dernière ligne, ou affiche-le avec `print(…)`.':
    all(expect.not().toError(), expect.not().output().toMatch(/\S/)),
})

/** The mistakes any exercise looks for once its own have found nothing: they are mistakes whatever is asked. */
export const commonMistakes = (expect: Expect): Mistakes => ({
  'En Python, la puissance s’écrit `**`\u00a0: `^` est un tout autre opérateur, qui compare les bits.':
    expect.code.toSatisfy((code) => stripLiterals(code).includes('^')),
  'Écris `math.pi` ou `np.pi` plutôt que `3.14`\u00a0: π a bien plus de décimales.':
    expect.code.toSatisfy((code) => /(?<![\d.])3\.14/.test(stripLiterals(code))),
  'En Python, `1e-6` vaut 10⁻⁶\u00a0: `10e-6` vaut dix fois plus, 10 × 10⁻⁶.':
    expect.code.toSatisfy((code) => /(?<![\w.])10e[-+]?\d/.test(stripLiterals(code))),
})

/**
 * A function that prints its result where it should return it: the code prints, and never returns.
 * For an exercise that asks for a function that returns a value.
 */
export const printsInsteadOfReturning = (expect: Expect): Mistakes => ({
  'La fonction affiche son résultat sans le renvoyer\u00a0: termine-la par `return …`, pour que l’appel donne la valeur.':
    expect.code.toSatisfy((code) => /\bprint\s*\(/.test(code) && !/\breturn\b/.test(code)),
})

/**
 * Lists used as vectors, which Python doesn't add or multiply term by term: an error names a `list` once `call` runs.
 * `call` runs the student's function, when the lists are its parameters.
 */
export const listsAsVectors = (expect: Expect, call = ''): Mistakes => ({
  'Python ne calcule pas avec des listes comme avec des vecteurs\u00a0: convertis-les d’abord en vecteurs NumPy, `np.array(…)`.':
    (call ? expect.with(call) : expect).error().toMatch(/'list'/),
})

/** What goes wrong in a plot whatever it shows: functions of `plt` named without being called, `math` given a vector, `np.arange` for a curve. */
export const plotMistakes = (expect: Expect): Mistakes => ({
  'Une fonction de `plt` s’appelle avec des parenthèses, comme `plt.grid()`\u00a0: sans elles, elle ne fait rien.':
    expect.code.toMatch(/\bplt\.(?!show\b)\w+\s*$/m),
  '`plt.xlabel` et ses semblables sont des fonctions\u00a0: appelle-les, `plt.xlabel("x")`, plutôt que de leur donner une valeur avec `=`.':
    expect.code.toMatch(/\bplt\.\w+\s*=(?!=)/),
  'Les fonctions de `math` ne prennent qu’un nombre\u00a0: pour un vecteur, utilise celles de NumPy, comme `np.sqrt(x)`.':
    all(expect.toError(), expect.code.toMatch(/\bmath\.(?!pi\b|e\b|factorial\b)\w+\s*\(/)),
  '`np.arange` avance par pas de 1 et s’arrête avant la borne de fin\u00a0: `np.linspace(a, b, 100)` donne 100 points de `a` à `b` inclus.':
    expect.code.toCall('np.arange'),
})

/** What goes wrong in computing with dual numbers, whatever the function. */
export const dualMistakes = (expect: Expect): Mistakes => ({
  'Les fonctions de `math` ne connaissent pas les nombres duaux\u00a0: utilise celles de NumPy, comme `np.cos`.':
    all(expect.toError(), expect.code.toMatch(/\bmath\.(?!pi\b|e\b)\w+\s*\(/)),
  'Le nombre dual s’ajoute à x, avant d’appliquer f\u00a0: `f(a + epsilon)`, pas `f(a) + epsilon`.':
    expect.code.toMatch(/\)\s*\+\s*(epsilon|delta)\b/),
})
