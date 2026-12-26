import * as v from 'valibot'

export const quotients = {
  forward: '(f(x + h) - f(x)) / h',
  backward: '(f(x) - f(x - h)) / h',
  central: '(f(x + h) - f(x - h)) / (2 * h)',
}

/** Each quotient as the prompt writes it, at `a`. */
const formulas = {
  forward: '(f(a + h) - f(a)) / h',
  backward: '(f(a) - f(a - h)) / h',
  central: '(f(a + h) - f(a - h)) / (2 * h)',
}

/** What students compute instead of the quotient asked. */
export const wrongQuotients = (type: keyof typeof quotients) => ({
  ...Object.fromEntries(
    (['forward', 'backward', 'central'] as const)
      .filter((other) => other !== type)
      .map((other) => [
        `Tu as calculé le quotient ${translations[other]}\u00a0: le quotient ${translations[type]} est \`${formulas[type]}\`.`,
        quotients[other],
      ]),
  ),
  ...(type === 'central'
    ? {
        'Le quotient central divise par `2 * h`, la distance entre `a - h` et `a + h`.':
          '(f(x + h) - f(x - h)) / h',
        'Sans parenthèses, `/ 2 * h` divise par 2 puis multiplie par `h`\u00a0: écris `/ (2 * h)`.':
          '(f(x + h) - f(x - h)) / 2 * h',
      }
    : {}),
  'Il manque la division par `h`\u00a0: le quotient divise la différence des images par le pas.':
    quotients[type].replace(/ \/ .*$/, ''),
  'Sans parenthèses, `/` ne divise que le dernier terme\u00a0: mets la différence entre parenthèses avant de la diviser.':
    quotients[type].replaceAll(/(?:^\()|(?:\)(?= \/))/g, ''),
})

export const translations = {
  forward: 'avant',
  backward: 'arrière',
  central: 'centrale',
  undefined: '',
} as const

export const DifferentialQuotientData = {
  /** The function of `x`, in LaTeX. */
  f: 'expr',
  /** The point, in LaTeX. */
  x: 'expr',
  /** The step, in LaTeX. */
  h: 'expr',
  /** `'forward'` (the default), `'backward'` or `'central'`. */
  type: v.optional(v.union([v.literal('forward'), v.literal('backward'), v.literal('central')])),
} as const
