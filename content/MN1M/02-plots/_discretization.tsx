import { Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { all, type Expect, type Mistakes } from '@learning/exercises/python/mistakes'
import { dedent } from 'es-toolkit/string'
import { Code } from './_functions'

/** Whether the points of `x` are evenly spaced. */
const uniform = dedent /* python */ `
  import numpy as np
  np.allclose(np.diff(x), np.diff(x)[0])
`

/** What goes wrong in asking `np.linspace` for `n` points. */
const linspaceMistakes = (expect: Expect, n: number): Mistakes => ({
  'Les arguments de `np.linspace` sont, dans l’ordre, le début, la fin, puis le nombre de points.':
    expect.with('x[-1]').toReturn(n),
  [`Ton vecteur a ${n + 1} points\u00a0: \`np.linspace\` prend le nombre de points, pas celui d’intervalles.`]:
    expect.with('len(x)').toReturn(n + 1),
  ...(n === 50
    ? {}
    : {
        'Par défaut, `np.linspace` donne 50 points\u00a0: le nombre de points est son troisième argument.':
          expect.with('len(x)').toReturn(50),
      }),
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
        'La variable x est un vecteur de 100 points': expect.with('len(x)').toReturn(100),
        'La première composante de x est 0': expect.with('x[0]').toReturn(0),
        'La dernière composante de x est 10': expect.with('x[-1]').toReturn(10),
        'Les points de x sont uniformément répartis entre 0 et 10': expect
          .with(uniform)
          .toReturn(true),
      })}
      mistakes={(expect) => ({
        ...linspaceMistakes(expect, 100),
        '`np.arange` s’arrête avant la borne de fin\u00a0: `np.linspace` donne des points de 0 à 10 inclus.':
          all(expect.code.toCall('np.arange'), expect.not().with('x[-1]').toReturn(10)),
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
        'La variable x est un vecteur de 50 points': expect.with('len(x)').toReturn(50),
        'La première composante de x est -pi': expect.with('x[0]').toReturn(-Math.PI),
        'La dernière composante de x est pi': expect.with('x[-1]').toReturn(Math.PI),
        'Les points de x sont uniformément répartis': expect.with(uniform).toReturn(true),
      })}
      mistakes={(expect) => ({
        ...linspaceMistakes(expect, 50),
        '`np.arange` s’arrête avant la borne de fin\u00a0: `np.linspace` donne des points de -π à π inclus.':
          expect.code.toCall('np.arange'),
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
        'La variable x a le bon nombre de composantes': expect.with('len(x)').toReturn(11),
        'La première composante de x est 0': expect.with('x[0]').toReturn(0),
        'La dernière composante de x est 10': expect.with('x[-1]').toReturn(10),
        'Les points de x sont uniformément répartis': expect.with(uniform).toReturn(true),
        'La variable y est la suite géométrique de raison 2 et de premier terme 3': expect
          .with(
            dedent /* python */ `
            import numpy as np
            np.allclose(y, 3 * 2 ** x)
          `,
          )
          .toReturn(true),
      })}
      mistakes={(expect) => ({
        'Avec une liste ou un `range`, `2**x` n’est pas calculé terme à terme\u00a0: crée `x` avec NumPy.':
          expect.error().toMatch(/'(list|range)'/),
        '`np.arange(10)` s’arrête à 9\u00a0: la borne de fin n’est pas incluse.': expect
          .with('len(x)')
          .toReturn(10),
        'Ta suite multiplie chaque terme par 3\u00a0: ici, chaque terme est le double du précédent.':
          expect
            .with(
              dedent /* python */ `
            import numpy as np
            np.allclose(y[1:] / y[:-1], 3)
          `,
            )
            .toReturn(true),
        'Ta suite commence à 6\u00a0: son premier terme, pour `x = 0`, est 3.': expect
          .with('y[0]')
          .toReturn(6),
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
