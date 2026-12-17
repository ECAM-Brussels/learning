/* eslint-disable @typescript-eslint/no-deprecated -- Replacing these steps with PythonCode changes what they save: it waits for `next`. */
import { CheckMark, Code } from '@learning/components'
import { Sequence, tex } from '@learning/core'
import { Simple } from '@learning/exercises/math/Simple'
import { PythonFunction } from '@learning/exercises/python/Function'
import { Matplotlib } from '@learning/exercises/python/Matplotlib'
import { dedent } from 'es-toolkit/string'

export function Slope() {
  return (
    <PythonFunction
      skill="numerical/finite-differences/secant"
      id="slope"
      fnName="pente"
      prompt={
        <>
          <p>
            Définissez une fonction <code>pente</code> qui prend deux listes en argument
            représentant deux points dans le plan et qui retourne la pente de la droite passant par
            ces deux points.
          </p>
          <p>
            Vous pouvez appeler la fonction pour la tester, par exemple{' '}
            <code>pente([1, 2], [3, 4])</code> devrait retourner
          </p>
          {tex`
            \frac{\Delta y}{\Delta x} = \frac{4 - 2}{3 - 1} = 1
          `}
          <p class="text-sm italic">
            Remarque{'\u00a0'}: cette exercice comporte deux parties. La deuxième apparaîtra après
            complétion de la première.
          </p>
        </>
      }
      tests={[
        { input: ['[1, 2]', '[3, 4]'], correct: (output) => output === '1' },
        { input: ['[0, 0]', '[1, 4]'], correct: (output) => output === '4' },
        { input: ['[0, 0]', '[1, -3]'], correct: (output) => output === '-3' },
        { input: ['[-2, 8]', '[-1, 5]'], correct: (output) => output === '-3' },
      ]}
      solution={{
        code: dedent /* python */ `
          def pente(a, b):
              return (b[1] - a[1]) / (b[0] - a[0])
        `,
      }}
    >
      {(ctx) => (
        <>
          <p />
          <p>
            Votre fonction est correcte{'\u202f'}! <CheckMark value={true} /> Cependant, regardons
            ce qui se passe lorsque nous utilisons votre code avec deux points dont les ordonnées
            sont proches, tels que {tex`(1, 1)`} et {tex`(1 + 10^{-15}, 1 + 10^{-16})`}.
          </p>
          <Code
            lang="python"
            run
            highlight={[-1]}
            children={
              ctx.inputs.code +
              '\n\n' +
              dedent /* python */ `
                pente([1, 1], [1 + 1e-15, 1 + 1e-16])
              `
            }
          />
          <Simple
            skill="numerical/finite-differences/secant"
            prompt={
              <p>
                Quel aurait dû être la réponse{'\u202f'}? Calculez la <strong>pente réelle</strong>.
              </p>
            }
            grade={(attempt) => attempt.isEqual(`\\frac{1}{10}`)}
          >
            <p>
              Ceci est dû au fait que Python utilise environ {tex`15`} chiffres significatifs, et
              donc
            </p>
            {tex`
              \Delta y = \overbrace{(1 + 10^{-16})}^{\approx 1 \ \text{(15 ch. sig.)}} - 1 \approx 0
            `}
          </Simple>
        </>
      )}
    </PythonFunction>
  )
}

export function Secant() {
  return (
    <Sequence id="secant">
      <Matplotlib
        skill="python/plotting"
        prompt={
          <p>
            Sur {tex`[-5, 5]`}, tracez le graphe de la droite ayant pour pente {tex`-2`} et passant
            par le point {tex`(-3, -4)`}. Nommez les axes.
          </p>
        }
        tests={[
          { type: 'plot', x: [-5, 5], y: '-2 * (x + 3) - 4' },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            x = np.linspace(-5, 5, 100)
            plt.plot(x, -2 * (x - (-3)) + (-4))
            plt.xlabel("x")
            plt.ylabel("y")
          `,
        }}
      />
      <Matplotlib
        skill="numerical/finite-differences/secant"
        prompt={
          <p>
            Tracez le graphe de {tex`f(x) = \sin x`} sur {tex`[-\pi, \pi]`}, ainsi que de la droite
            qui croise le graphe en {tex`x = -2`} et {tex`x = 2`}. Nommez les axes.
          </p>
        }
        tests={[
          { type: 'plot', x: [-Math.PI, Math.PI], y: 'np.sin(x)' },
          {
            type: 'plot',
            x: [-Math.PI, Math.PI],
            y: 'np.sin(-2) + (np.sin(2) - np.sin(-2)) / 4 * (x - (-2))',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            def f(x):
                return np.sin(x)

            def secante(f, a, b):
                pente = (f(b) - f(a)) / (b - a)
                return lambda x: f(a) + pente * (x - a)

            x = np.linspace(-np.pi, np.pi, 100)
            plt.plot(x, f(x), label="sin")
            plt.plot(x, secante(f, -2, 2)(x), label="sécante")
            plt.xlabel("x")
            plt.ylabel("y")
            plt.legend()
          `,
        }}
      />
      <Matplotlib
        skill="numerical/finite-differences/secant"
        prompt={
          <p>
            Tracez le graphe de {tex`f(x) = e^x`} sur {tex`[-1, 1]`}, ainsi que de la droite qui
            croise le graphe en {tex`x = 0`} et {tex`x = 0.01`}. Nommez les axes.
          </p>
        }
        tests={[
          { type: 'plot', x: [-1, 1], y: 'np.exp(x)' },
          {
            type: 'plot',
            x: [-1, 1],
            y: '1 + (np.exp(0.01) - 1) / 0.01 * x',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            def f(x):
                return np.exp(x)

            def secante(f, a, b):
                pente = (f(b) - f(a)) / (b - a)
                return lambda x: f(a) + pente * (x - a)

            x = np.linspace(-1, 1, 100)
            plt.plot(x, f(x), label="exp")
            plt.plot(x, secante(f, 0, 0.01)(x), label="sécante")
            plt.xlabel("x")
            plt.ylabel("y")
            plt.legend()
          `,
        }}
      />
      <Matplotlib
        skill="numerical/finite-differences/secant"
        prompt={
          <p>
            Tracez le graphe de {tex`f(x) = \cos x`} sur {tex`[-1, 3]`}. Nommez les axes. Ensuite,
            tracez les séquentes qui passent par {tex`a = 0.25`} et {tex`b = 0.25 + h`} pour{' '}
            {tex`h = 1`} et {tex`h = 0.1`}.
          </p>
        }
        tests={[
          { type: 'axisLabels', x: /x/, y: /y/ },
          { type: 'plot', x: [-1, 3], y: 'np.cos(x)' },
          {
            type: 'plot',
            x: [-1, 3],
            y: 'np.cos(0.25) + (np.cos(1.25) - np.cos(0.25)) / 1 * (x - 0.25)',
          },
          {
            type: 'plot',
            x: [-1, 3],
            y: 'np.cos(0.25) + (np.cos(0.35) - np.cos(0.25)) / 0.1 * (x - 0.25)',
          },
        ]}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            def f(x):
                return np.cos(x)

            def secante(f, a, b):
                pente = (f(b) - f(a)) / (b - a)
                return lambda x: f(a) + pente * (x - a)

            a = 0.25
            x = np.linspace(-1, 3, 100)
            plt.plot(x, f(x), label="cos")
            for h in [1, 0.1]:
                plt.plot(x, secante(f, a, a + h)(x), label=f"h = {h}")
            plt.xlabel("x")
            plt.ylabel("y")
            plt.legend()
          `,
        }}
      />
    </Sequence>
  )
}
