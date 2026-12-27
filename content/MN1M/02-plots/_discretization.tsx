import { Sequence } from '@learning/core'
import { dedent } from 'es-toolkit/string'
import { GeometricSequence, MinusPiToPi, ZeroToTen } from './_discretization.step.tsx'

/** Whether the points of `x` are evenly spaced. */
export const uniform = dedent /* python */ `
  import numpy as np
  np.allclose(np.diff(x), np.diff(x)[0])
`

/** What goes wrong in the length of a vector asked to `np.linspace` with `n` points. */
export const lengthMistakes = (n: number) => ({
  [`Ton vecteur a ${n + 1} points\u00a0: \`np.linspace\` prend le nombre de points, pas celui d’intervalles.`]:
    n + 1,
  ...(n === 50
    ? {}
    : {
        'Par défaut, `np.linspace` donne 50 points\u00a0: le nombre de points est son troisième argument.': 50,
      }),
})

/** The last point of a vector asked to `np.linspace` with its arguments in another order. */
export const orderMistake = (n: number) => ({
  'Les arguments de `np.linspace` sont, dans l’ordre, le début, la fin, puis le nombre de points.':
    n,
})

export const Discretization = () => (
  <Sequence id="discretization">
    <ZeroToTen />
    <MinusPiToPi />
    <GeometricSequence />
  </Sequence>
)
