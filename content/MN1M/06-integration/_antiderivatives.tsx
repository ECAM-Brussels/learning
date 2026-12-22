import { createDerivedStep, Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { all, plotMistakes } from '@learning/exercises/python/mistakes'
import * as v from 'valibot'

const Antiderivative = createDerivedStep(PythonCode, {
  schema: {
    f: 'expr',
    domain: v.tuple([v.number(), v.number()]),
  },
  data: (props) => ({
    math: true,
    prompt: (
      <p>
        Soit la fonction {tex`f(x) = ${props.f}`}. Calculez {tex`F(x)`}, l'intégrale{' '}
        <strong>indéfinie</strong> de {tex`f(x)`}. Ensuite, tracez {tex`F'(x)`} (calculée
        numériquement avec la différence centrale et un pas fin) et {tex`f(x)`} sur l'intervalle{' '}
        {tex`[${props.domain[0]}, ${props.domain[1]}]`}. Nommez les axes.
      </p>
    ),
    tests: (expect) => ({
      "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/),
      "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/),
      'Graphe de f': expect.matplotlib.plot(props.f, ...props.domain),
      'Graphe de la dérivée de F': expect.matplotlib.plot(props.f, ...props.domain),
      "Calcul d'intégrale indéfinie": expect.code.toMatch(/^\s+.*\bsum\b.*$/m),
      'Vectorisation de F': expect.code.toMatch(/vectorize/),
    }),
    mistakes: (expect) => ({
      '`F` calcule une somme pour un seul x à la fois\u00a0: `np.vectorize(F)` en fait une fonction qui accepte un vecteur.':
        all(expect.toError(), expect.code.not.toMatch(/vectorize/)),
      ...plotMistakes(expect),
    }),
  }),
  skill: 'numerical/integration/antiderivative',
})

export const FundamentalTheorem = () => (
  <Sequence id="fundamental-theorem">
    <Antiderivative f="\exp(-x^2)" domain={[-1, 1]} />
    <Antiderivative f="\sin(\exp(x))" domain={[-1, 1]} />
  </Sequence>
)
