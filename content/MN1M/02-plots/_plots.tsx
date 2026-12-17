/* eslint-disable @typescript-eslint/no-deprecated -- Replacing these steps with PythonCode changes what they save: it waits for `next`. */
import { Remark } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { Matplotlib } from '@learning/exercises/python/Matplotlib'
import { dedent } from 'es-toolkit/string'
import { Code } from './_functions'

export const PiecewiseLinear = () => (
  <Sequence id="piecewise-linear">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe d'une fonction linéaire par morceaux passant par les points {tex`(0, 0)`}
          , {tex`(1, 1)`}, et {tex`(2, 0)`}.
        </p>
      }
      tests={[{ type: 'points', x: [0, 1, 2], y: [0, 1, 0] }]}
      solution={{
        code: dedent /* python */ `
          import matplotlib.pyplot as plt

          plt.plot([0, 1, 2], [0, 1, 0])
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe d'une fonction linéaire par morceaux passant par les points{' '}
          {tex`(3, -2)`}, {tex`(5, 7)`}, et {tex`(7, 3)`}.
        </p>
      }
      tests={[{ type: 'points', x: [3, 5, 7], y: [-2, 7, 3] }]}
      solution={{
        code: dedent /* python */ `
          import matplotlib.pyplot as plt

          plt.plot([3, 5, 7], [-2, 7, 3])
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe d'une fonction linéaire par morceaux passant par les points{' '}
          {tex`(-1, 4)`}, {tex`(2, 10)`}, et {tex`(5, -11)`}.
        </p>
      }
      tests={[{ type: 'points', x: [-1, 2, 5], y: [4, 10, -11] }]}
      solution={{
        code: dedent /* python */ `
          import matplotlib.pyplot as plt

          plt.plot([-1, 2, 5], [4, 10, -11])
        `,
      }}
    />
  </Sequence>
)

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
      tests={[
        {
          desc: 'La variable x est un vecteur de 100 points',
          test: 'len(x)',
          check: (output) => output.result === '100',
        },
        {
          desc: 'La première composante de x est 0',
          test: 'x[0]',
          check: (output) => output.result === '0',
        },
        {
          desc: 'La dernière composante de x est 10',
          test: 'x[-1]',
          check: (output) => output.result === '10',
        },
        {
          desc: 'Les points de x sont uniformément répartis entre 0 et 10',
          test: dedent /* python */ `
            import numpy as np
            np.allclose(np.diff(x), np.diff(x)[0])
          `,
          check: (output) => output.result?.toLowerCase() === 'true',
        },
      ]}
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
      tests={[
        {
          desc: 'La variable x est un vecteur de 50 points',
          test: 'len(x)',
          check: (output) => output.result === '50',
        },
        {
          desc: 'La première composante de x est -pi',
          test: 'x[0]',
          check: (output) => output.result === (-Math.PI).toString(),
        },
        {
          desc: 'La dernière composante de x est pi',
          test: 'x[-1]',
          check: (output) => output.result === Math.PI.toString(),
        },
        {
          desc: 'Les points de x sont uniformément répartis',
          test: dedent /* python */ `
            import numpy as np
            np.allclose(np.diff(x), np.diff(x)[0])
          `,
          check: (output) => output.result?.toLowerCase() === 'true',
        },
      ]}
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
      tests={[
        {
          desc: 'La variable x a le bon nombre de composantes',
          test: 'len(x)',
          check: (output) => output.result === '11',
        },
        {
          desc: 'La première composante de x est 0',
          test: 'x[0]',
          check: (output) => output.result === '0',
        },
        {
          desc: 'La dernière composante de x est 10',
          test: 'x[-1]',
          check: (output) => output.result === '10',
        },
        {
          desc: 'Les points de x sont uniformément répartis',
          test: dedent /* python */ `
            import numpy as np
            np.allclose(np.diff(x), np.diff(x)[0])
          `,
          check: (output) => output.result?.toLowerCase() === 'true',
        },
        {
          desc: 'La variable y est la suite géométrique de raison 2 et de premier terme 3',
          test: dedent /* python */ `
            import numpy as np
            np.allclose(y, 3 * 2 ** x)
          `,
          check: (output) => output.result?.toLowerCase() === 'true',
        },
      ]}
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

export const Polynomials = () => (
  <Sequence id="polynomials">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = x^2 - 5x + 3`} sur {tex`[-4, 4]`}.
        </p>
      }
      tests={[{ type: 'plot', x: [-4, 4], y: 'x**2 - 5*x + 3', n: 40 }]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-4, 4, 100)
          plt.plot(x, x**2 - 5*x + 3)
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = 1 / (x^2 + 1)`} sur {tex`[-1, 1]`}.
        </p>
      }
      tests={[{ type: 'plot', x: [-1, 1], y: '1 / (x**2 + 1)', n: 40 }]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-1, 1, 100)
          plt.plot(x, 1 / (x**2 + 1))
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = x^3 - 3x^2 + 5x - 1`} sur {tex`[0, 7]`}.
        </p>
      }
      tests={[{ type: 'plot', x: [0, 7], y: 'x**3 - 3*x**2 + 5*x - 1', n: 40 }]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(0, 7, 100)
          plt.plot(x, x**3 - 3*x**2 + 5*x - 1)
        `,
      }}
    />
  </Sequence>
)

export const Vectorization = () => (
  <Sequence id="vectorization">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = \ln x`} sur {tex`[3, 7]`}.
        </p>
      }
      tests={[{ type: 'plot', x: [3, 7], y: 'np.log(x)', n: 40 }]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(3, 7, 100)
          plt.plot(x, np.log(x))
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = \sqrt x`} sur {tex`[0, 9]`}.
        </p>
      }
      tests={[{ type: 'plot', x: [0, 9], y: 'np.sqrt(x)', n: 40 }]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(0, 9, 100)
          plt.plot(x, np.sqrt(x))
        `,
      }}
    />
  </Sequence>
)

export const PrettyPlots = () => (
  <Sequence id="pretty-plots">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = x^3`} sur {tex`[-1, 1]`}. Assurez-vous que les axes sont
          affichés et correctement nommés.
        </p>
      }
      tests={[
        { type: 'axes', value: 'both' },
        { type: 'axisLabels', x: /x/i, y: /y/i },
        { type: 'plot', x: [-1, 1], y: 'x**3', n: 40 },
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-1, 1, 100)
          plt.plot(x, x**3)
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = x^2`} sur {tex`[-2, 2]`}. Assurez-vous que les axes sont
          affichés et correctement nommés.
        </p>
      }
      tests={[
        { type: 'axes', value: 'both' },
        { type: 'axisLabels', x: /x/i, y: /y/i },
        { type: 'plot', x: [-2, 2], y: 'x**2', n: 40 },
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-2, 2, 100)
          plt.plot(x, x**2)
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
        `,
      }}
    />
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez le graphe de {tex`f(x) = \cos x`} sur {tex`[-\pi, \pi]`}. Assurez-vous que les axes
          sont affichés, correctement nommés et que la grille est affichée. Le titre de la figure
          doit être {tex`\cos x`}.
        </p>
      }
      tests={[
        { type: 'axes', value: 'both' },
        { type: 'axisLabels', x: /x/i, y: /y/i },
        { type: 'grid', value: true },
        { type: 'title', pattern: /cos x/i },
        { type: 'plot', x: [-Math.PI, Math.PI], y: `np.cos(x)`, n: 40 },
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-np.pi, np.pi, 100)
          plt.plot(x, np.cos(x))
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
          plt.grid()
          plt.title("cos x")
        `,
      }}
    />
  </Sequence>
)

export const MultiplePlots = () => (
  <Sequence id="multiple-plots">
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez les graphes de {tex`f(x) = x^2`}, {tex`g(x) = \sqrt x`} et {tex`h(x) = x`} sur{' '}
          {tex`[0, 1]`}. Assurez-vous que les axes sont affichés, correctement nommés, que la grille
          est affichée, et que vous employez la <strong>même échelle</strong> pour {tex`x`} et{' '}
          {tex`y`}.
        </p>
      }
      tests={[
        { type: 'axes', value: 'both' },
        { type: 'axisLabels', x: /x/i, y: /y/i },
        { type: 'grid', value: true },
        { type: 'lineCount', value: 5 },
        { type: 'sameScale' },
        { type: 'plot', x: [0, 1], y: 'x**2', n: 40 },
        { type: 'plot', x: [0, 1], y: 'x', n: 40 },
        { type: 'plot', x: [0, 1], y: 'np.sqrt(x)', n: 40 },
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(0, 1, 100)
          plt.plot(x, x**2)
          plt.plot(x, np.sqrt(x))
          plt.plot(x, x)
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
          plt.grid()
          plt.axis("equal")
        `,
      }}
    >
      <Remark>
        <p>
          Observez que les graphes sont symétriques par rapport à la droite {tex`y = x`}. Ceci n'est
          pas accidentel. Ceci se produit lorsque {tex`f(x)`} et {tex`g(x)`} sont{' '}
          <strong>réciproques</strong>.
        </p>
      </Remark>
    </Matplotlib>
    <Matplotlib
      skill="python/plotting"
      prompt={
        <p>
          Tracez les graphes de {tex`f(x) = \sin x`} et{' '}
          {tex`g(x) = x - \frac{x^3} 6 + \frac{x^5} {120}`} sur {tex`[-\pi, \pi]`}. Assurez-vous que
          les axes sont correctement nommés et que la grille est affichée. Le titre de la figure
          doit être <Code>Approximation polynomiale</Code>.
        </p>
      }
      tests={[
        { type: 'axes', value: 'both' },
        { type: 'axisLabels', x: /x/i, y: /y/i },
        { type: 'grid', value: true },
        { type: 'lineCount', value: 4 },
        { type: 'title', pattern: /Approximation polynomiale/i },
        { type: 'plot', x: [-Math.PI, Math.PI], y: `np.sin(x)`, n: 40 },
        { type: 'plot', x: [-Math.PI, Math.PI], y: `x - x**3/6 + x**5/120`, n: 40 },
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          import matplotlib.pyplot as plt

          x = np.linspace(-np.pi, np.pi, 100)
          plt.plot(x, np.sin(x))
          plt.plot(x, x - x**3 / 6 + x**5 / 120)
          plt.axhline(0, color="black")
          plt.axvline(0, color="black")
          plt.xlabel("x")
          plt.ylabel("y")
          plt.grid()
          plt.title("Approximation polynomiale")
        `,
      }}
    >
      <Remark>
        <p>
          Remarquez que les deux graphes sont très proches autour de {tex`0`}. Ceci n'est pas une
          coïncidence, et nous verrons plus tard que {tex`g(x)`} un <em>développement de Taylor</em>{' '}
          de {tex`\sin x`}.
        </p>
        <p>
          En pratique, pour une valeur {tex`x`} proche de {tex`0`}, on peut donc utiliser{' '}
          {tex`g(x)`} au lieu de {tex`\sin x`}. En pratique, c'est exactement ce que fait
          l'ordinateur.
        </p>
        {tex`
          \sin x \approx x - \frac{x^3} {3 \cdot 2 \cdot 1}
          + \frac{x^5} {5 \cdot 4 \cdot 3 \cdot 2 \cdot 1}
          - \frac{x^7} {7 \cdot 6 \cdot 5 \cdot 4 \cdot 3 \cdot 2 \cdot 1}
          + \frac{x^9} {9 \cdot 8 \cdot 7 \cdot 6 \cdot 5 \cdot 4 \cdot 3 \cdot 2 \cdot 1}
        `}
      </Remark>
    </Matplotlib>
  </Sequence>
)
