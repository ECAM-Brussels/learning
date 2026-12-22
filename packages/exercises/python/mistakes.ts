import type { Check, python } from '@learning/repl'

/** The checks a step's `tests` receive. */
export type Expect = ReturnType<typeof python.expect>

/** The checks of the code's text, which a step's `mistakes` receive. */
export type CodeChecks = Expect['code']

/**
 * The frequent mistakes an exercise reads in the code itself, as `PythonCode`'s `mistakes` gives them:
 * what the coach says, keyed to a check of the code's text that passes when the code makes the mistake.
 * Code in the text goes between backticks.
 */
export type Mistakes = Record<string, Check>

/** The code without its comments and the contents of its strings, whose characters aren't Python's operators. */
export const stripLiterals = (code: string) =>
  code.replaceAll(
    /#.*$|"""(?:[^"]|"(?!""))*"""|'''(?:[^']|'(?!''))*'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/gm,
    (match) => (match.startsWith('#') ? '' : match.slice(0, 1).repeat(2)),
  )

/** A check that the code, without its comments and strings, matches `regex`. */
export const writes = (code: CodeChecks, regex: RegExp) =>
  code.toSatisfy((text) => regex.test(stripLiterals(text)))

/** The mistakes any exercise looks for once its own have found nothing: they are mistakes whatever is asked. */
export const commonMistakes = (code: CodeChecks): Mistakes => ({
  'En Python, la puissance s’écrit `**`\u00a0: `^` est un tout autre opérateur, qui compare les bits.':
    writes(code, /\^/),
  'Écris `math.pi` ou `np.pi` plutôt que `3.14`\u00a0: π a bien plus de décimales.': writes(
    code,
    /(?<![\d.])3\.14/,
  ),
  'En Python, `1e-6` vaut 10⁻⁶\u00a0: `10e-6` vaut dix fois plus, 10 × 10⁻⁶.': writes(
    code,
    /(?<![\w.])10e[-+]?\d/,
  ),
})

/**
 * A function that prints its result where it should return it: the code prints, and never returns.
 * For an exercise that asks for a function that returns a value.
 */
export const printsInsteadOfReturning = (code: CodeChecks): Mistakes => ({
  'La fonction affiche son résultat sans le renvoyer\u00a0: termine-la par `return …`, pour que l’appel donne la valeur.':
    code.toSatisfy((text) => /\bprint\s*\(/.test(text) && !/\breturn\b/.test(text)),
})

/** What goes wrong in a plot whatever it shows: functions of `plt` named without being called, `np.arange` for a curve. */
export const plotMistakes = (code: CodeChecks): Mistakes => ({
  'Une fonction de `plt` s’appelle avec des parenthèses, comme `plt.grid()`\u00a0: sans elles, elle ne fait rien.':
    code.toMatch(/\bplt\.(?!show\b)\w+\s*$/m),
  '`plt.xlabel` et ses semblables sont des fonctions\u00a0: appelle-les, `plt.xlabel("x")`, plutôt que de leur donner une valeur avec `=`.':
    code.toMatch(/\bplt\.\w+\s*=(?!=)/),
  '`np.arange` avance par pas de 1 et s’arrête avant la borne de fin\u00a0: `np.linspace(a, b, 100)` donne 100 points de `a` à `b` inclus.':
    code.toCall('np.arange'),
})

/** What goes wrong in placing a dual number, whatever the function. */
export const dualMistakes = (code: CodeChecks): Mistakes => ({
  'Le nombre dual s’ajoute à x, avant d’appliquer f\u00a0: `f(a + epsilon)`, pas `f(a) + epsilon`.':
    code.toMatch(/\)\s*\+\s*(epsilon|delta)\b/),
})
