import { Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit/string'
import { Code } from './_functions'

/** Whether the points of `x` are evenly spaced. */
const uniform = dedent /* python */ `
  import numpy as np
  np.allclose(np.diff(x), np.diff(x)[0])
`

/** What goes wrong in the length of a vector asked to `np.linspace` with `n` points. */
const lengthMistakes = (n: number) => ({
  [`Ton vecteur a ${n + 1} points\u00a0: \`np.linspace\` prend le nombre de points, pas celui d’intervalles.`]:
    n + 1,
  ...(n === 50
    ? {}
    : {
        'Par défaut, `np.linspace` donne 50 points\u00a0: le nombre de points est son troisième argument.': 50,
      }),
})

/** The last point of a vector asked to `np.linspace` with its arguments in another order. */
const orderMistake = (n: number) => ({
  'Les arguments de `np.linspace` sont, dans l’ordre, le début, la fin, puis le nombre de points.':
    n,
})

export const Discretization = () => (
  <Sequence id="discretization">
    <PythonCode
      skill="python/numpy/linspace"
      prompt={
        <p>
          Créez une variable <Code>x</Code> contenant {tex`100`} points uniformément répartis entre{' '}
          {tex`0`} et {tex`10`}.
        </p>
      }
      tests={(expect) => ({
        'La variable x est un vecteur de 100 points': expect
          .with('len(x)')
          .toReturn(100, { mistakes: lengthMistakes(100) }),
        'La première composante de x est 0': expect.with('x[0]').toReturn(0),
        'La dernière composante de x est 10': expect
          .with('x[-1]')
          .toReturn(10, { mistakes: orderMistake(100) }),
        'Les points de x sont uniformément répartis entre 0 et 10': expect
          .with(uniform)
          .toReturn(true),
      })}
      mistakes={(code) => ({
        '`np.arange` s’arrête avant la borne de fin\u00a0: `np.linspace` donne des points de 0 à 10 inclus.':
          code.toCall('np.arange'),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          x = np.linspace(0, 10, 100)
        `,
      }}
    />
    <PythonCode
      skill="python/numpy/linspace"
      prompt={
        <p>
          Définissez un vecteur <Code>x</Code> contenant {tex`50`} points uniformément répartis
          entre {tex`-\pi`} et {tex`\pi`}.
        </p>
      }
      tests={(expect) => ({
        'La variable x est un vecteur de 50 points': expect
          .with('len(x)')
          .toReturn(50, { mistakes: lengthMistakes(50) }),
        'La première composante de x est -pi': expect.with('x[0]').toReturn(-Math.PI),
        'La dernière composante de x est pi': expect
          .with('x[-1]')
          .toReturn(Math.PI, { mistakes: orderMistake(50) }),
        'Les points de x sont uniformément répartis': expect.with(uniform).toReturn(true),
      })}
      mistakes={(code) => ({
        '`np.arange` s’arrête avant la borne de fin\u00a0: `np.linspace` donne des points de -π à π inclus.':
          code.toCall('np.arange'),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          x = np.linspace(-np.pi, np.pi, 50)
        `,
      }}
    />
    <PythonCode
      skill="python/numpy/linspace"
      prompt={
        <>
          <p>
            Définissez un vecteur <Code>x</Code> contenant les nombres entiers naturels de {tex`0`}{' '}
            à {tex`10`}. Ensuite, utilisez <Code>x</Code> pour définir un vecteur <Code>y</Code>{' '}
            contenant les 11 premiers termes de la suite géométrique {tex`3, 6, 12, \dots`}.
          </p>
          <p>
            <em>Indication</em>: l'exponentielle est bien vectorisée également.
          </p>
        </>
      }
      tests={(expect) => ({
        'La variable x a le bon nombre de composantes': expect.with('len(x)').toReturn(11, {
          mistakes: {
            '`np.arange(10)` s’arrête à 9\u00a0: la borne de fin n’est pas incluse.': 10,
          },
        }),
        'La première composante de x est 0': expect.with('x[0]').toReturn(0),
        'La dernière composante de x est 10': expect.with('x[-1]').toReturn(10),
        'Les points de x sont uniformément répartis': expect.with(uniform).toReturn(true),
        // Once x is right, as the tests above ask, y is the very sequence.
        'La variable y est la suite géométrique de raison 2 et de premier terme 3': expect
          .with('y')
          .result()
          .toEqualThatOf(
            dedent /* python */ `
              import numpy as np
              3 * 2 ** np.arange(11)
            `,
            {
              mistakes: {
                'Ta suite multiplie chaque terme par 3\u00a0: ici, chaque terme est le double du précédent.': dedent /* python */ `
                  import numpy as np
                  3 * 3 ** np.arange(11)
                `,
                'Ta suite commence à 6\u00a0: son premier terme, pour `x = 0`, est 3.': dedent /* python */ `
                  import numpy as np
                  6 * 2 ** np.arange(11)
                `,
              },
            },
          ),
      })}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          x = np.arange(11)
          y = 3 * 2**x
        `,
      }}
    />
  </Sequence>
)
