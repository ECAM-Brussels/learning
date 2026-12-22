import { dedent } from 'es-toolkit/string'
/* eslint-disable @typescript-eslint/no-deprecated -- Matplotlib keeps the answers saved under its name. */
import { Sequence, tex } from '@learning/core'
import { Matplotlib } from '@learning/exercises/python/Matplotlib'

export function Derivatives() {
  return (
    <Sequence id="derivatives">
      <Matplotlib
        skill="numerical/finite-differences/difference-quotient"
        prompt={
          <>
            <p>
              Sur l'intervalle {tex`[-1, 1]`}, tracez les courbes suivantes{'\u00a0'}:
            </p>
            <ul class="my-2 list-inside list-disc px-2">
              <li>{tex`f(x) = \sin x`}</li>
              <li>
                Une approximation de la dérivée de {tex`f`} utilisant le quotient différentiel{' '}
                <strong>central</strong> de pas {tex`h = 0.5`}
              </li>
              <li>
                Une approximation de la dérivée de {tex`f`} utilisant le quotient différentiel{' '}
                <strong>avant</strong> de pas {tex`h = 0.5`}
              </li>
            </ul>
            <p>Nommez les axes.</p>
          </>
        }
        tests={(expect) => ({
          'La courbe de f est tracée': expect.matplotlib.plot('np.sin(x)', -1, 1),
          'La dérivée approchée par le quotient central est tracée': expect.matplotlib.plot(
            '(np.sin(x + 0.5) - np.sin(x - 0.5)) / (2 * 0.5)',
            -1,
            1,
            {
              mistakes: {
                'Le quotient central divise par `2 * h`, la distance entre `x - h` et `x + h`.':
                  '(np.sin(x + 0.5) - np.sin(x - 0.5)) / 0.5',
              },
            },
          ),
          'La dérivée approchée par le quotient avant est tracée': expect.matplotlib.plot(
            '(np.sin(x + 0.5) - np.sin(x)) / (0.5)',
            -1,
            1,
          ),
          "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/),
          "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            def f(x):
                return np.sin(x)

            def central(f, h):
                return lambda x: (f(x + h) - f(x - h)) / (2 * h)

            def forward(f, h):
                return lambda x: (f(x + h) - f(x)) / h

            x = np.linspace(-1, 1, 100)
            plt.plot(x, f(x), label="sin")
            plt.plot(x, central(f, 0.5)(x), label="centrale")
            plt.plot(x, forward(f, 0.5)(x), label="avant")
            plt.xlabel("x")
            plt.ylabel("y")
            plt.legend()
          `,
        }}
      />
      <Matplotlib
        skill="numerical/finite-differences/difference-quotient"
        prompt={
          <>
            <p>
              Sur l'intervalle {tex`[-1, 1]`}, tracez les courbes suivantes{'\u00a0'}:
            </p>
            <ul class="my-2 list-inside list-disc px-2">
              <li>{tex`f(x) = e^x`}</li>
              <li>
                Une approximation de la dérivée de {tex`f`} utilisant le quotient différentiel{' '}
                <strong>central</strong> de pas {tex`h = 0.5`}
              </li>
              <li>
                Une approximation de la dérivée de {tex`f`} utilisant le quotient différentiel{' '}
                <strong>avant</strong> de pas {tex`h = 0.5`}
              </li>
            </ul>
            <p>Nommez les axes.</p>
          </>
        }
        tests={(expect) => ({
          'La courbe de f est tracée': expect.matplotlib.plot('np.exp(x)', -1, 1),
          'La dérivée approchée par le quotient central est tracée': expect.matplotlib.plot(
            '(np.exp(x + 0.5) - np.exp(x - 0.5)) / (2 * 0.5)',
            -1,
            1,
            {
              mistakes: {
                'Le quotient central divise par `2 * h`, la distance entre `x - h` et `x + h`.':
                  '(np.exp(x + 0.5) - np.exp(x - 0.5)) / 0.5',
              },
            },
          ),
          'La dérivée approchée par le quotient avant est tracée': expect.matplotlib.plot(
            '(np.exp(x + 0.5) - np.exp(x)) / (0.5)',
            -1,
            1,
          ),
          "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/),
          "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            def f(x):
                return np.exp(x)

            def central(f, h):
                return lambda x: (f(x + h) - f(x - h)) / (2 * h)

            def forward(f, h):
                return lambda x: (f(x + h) - f(x)) / h

            x = np.linspace(-1, 1, 100)
            plt.plot(x, f(x), label="exp")
            plt.plot(x, central(f, 0.5)(x), label="centrale")
            plt.plot(x, forward(f, 0.5)(x), label="avant")
            plt.xlabel("x")
            plt.ylabel("y")
            plt.legend()
          `,
        }}
      />
      <Matplotlib
        skill="numerical/finite-differences/difference-quotient"
        prompt={
          <>
            <p>
              Sur l'intervalle {tex`[-1, 1]`}, tracez les courbes suivantes{'\u00a0'}:
            </p>
            <ul class="my-2 list-inside list-disc px-2">
              <li>
                la <strong>dérivée</strong> de {tex`f(x) = e^{-x}`}
              </li>
              <li>
                Une approximation de la dérivée de {tex`f`} utilisant le quotient différentiel{' '}
                <strong>central</strong> de pas {tex`h = 10^{-6}`}
              </li>
              <li>
                Une approximation de la dérivée de {tex`f`} utilisant le quotient différentiel{' '}
                <strong>central</strong> de pas {tex`h = 10^{-20}`}
              </li>
            </ul>
            <p>Nommez les axes.</p>
          </>
        }
        tests={(expect) => ({
          'La dérivée de f est tracée': expect.matplotlib.plot('-np.exp(-x)', -1, 1, {
            mistakes: {
              'La dérivée de `e^(-x)` est `-e^(-x)`\u00a0: n’oublie pas le signe, qui vient de la dérivée de `-x`.':
                'np.exp(-x)',
            },
          }),
          'Le quotient central de pas 1e-6 est tracé': expect.matplotlib.plot(
            '(np.exp(-(x + 1e-6)) - np.exp(-(x - 1e-6))) / (2 * 1e-6)',
            -1,
            1,
          ),
          'Le quotient central de pas 1e-20 est tracé': expect.matplotlib.plot(
            '(np.exp(-(x + 1e-20)) - np.exp(-(x - 1e-20))) / (2 * 1e-20)',
            -1,
            1,
          ),
          "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/),
          "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            def f(x):
                return np.exp(-x)

            def central(f, h):
                return lambda x: (f(x + h) - f(x - h)) / (2 * h)

            x = np.linspace(-1, 1, 100)
            plt.plot(x, -np.exp(-x), label="f'")
            plt.plot(x, central(f, 1e-6)(x), label="h = 1e-6")
            plt.plot(x, central(f, 1e-20)(x), label="h = 1e-20")
            plt.xlabel("x")
            plt.ylabel("y")
            plt.legend()
          `,
        }}
      />
    </Sequence>
  )
}

export function SecondDerivatives() {
  return (
    <Sequence id="second-derivatives">
      <Matplotlib
        skill="numerical/finite-differences/difference-quotient"
        prompt={
          <>
            <p>
              Sur l'intervalle {tex`[-1, 1]`}, tracez les courbes suivantes{'\u00a0'}:
            </p>
            <ul class="my-2 list-inside list-disc px-2">
              <li>
                la <strong>dérivée seconde</strong> de {tex`f(x) = \sin x`}
              </li>
              <li>
                Une approximation de {tex`f''`} en utilisant le{' '}
                <em>quotient différentiel central</em> deux fois, avec le pas {tex`h = 10^{-3}`}.
              </li>
            </ul>
            <p>Nommez les axes.</p>
          </>
        }
        tests={(expect) => ({
          'La dérivée seconde de f est tracée': expect.matplotlib.plot('-np.sin(x)', -1, 1),
          'Son approximation par deux quotients centraux est tracée': expect.matplotlib.plot(
            '(np.sin(x + 2e-3) - 2 * np.sin(x) + np.sin(x - 2e-3)) / (2e-3**2)',
            -1,
            1,
            {
              mistakes: {
                'Ton approximation n’applique le quotient central qu’une fois\u00a0: c’est la dérivée première. Applique-le à la dérivée approchée elle-même.':
                  '(np.sin(x + 1e-3) - np.sin(x - 1e-3)) / 2e-3',
              },
            },
          ),
          "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/),
          "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            def f(x):
                return np.sin(x)

            def central(f, h):
                return lambda x: (f(x + h) - f(x - h)) / (2 * h)

            x = np.linspace(-1, 1, 100)
            plt.plot(x, -np.sin(x), label="f''")
            plt.plot(x, central(central(f, 1e-3), 1e-3)(x), label="approximation")
            plt.xlabel("x")
            plt.ylabel("y")
            plt.legend()
          `,
        }}
      />
      <Matplotlib
        skill="numerical/finite-differences/difference-quotient"
        prompt={
          <>
            <p>
              Sur l'intervalle {tex`[-1, 1]`}, tracez les courbes suivantes{'\u00a0'}:
            </p>
            <ul class="my-2 list-inside list-disc px-2">
              <li>
                la <strong>dérivée seconde</strong> de {tex`f(x) = \cos x`}
              </li>
              <li>
                Une approximation de {tex`f''`} en utilisant le{' '}
                <em>quotient différentiel central</em> deux fois, avec le pas {tex`h = 10^{-3}`}.
              </li>
            </ul>
            <p>Nommez les axes.</p>
          </>
        }
        tests={(expect) => ({
          'La dérivée seconde de f est tracée': expect.matplotlib.plot('-np.cos(x)', -1, 1),
          'Son approximation par deux quotients centraux est tracée': expect.matplotlib.plot(
            '(np.cos(x + 2e-3) - 2 * np.cos(x) + np.cos(x - 2e-3)) / (2e-3**2)',
            -1,
            1,
            {
              mistakes: {
                'Ton approximation n’applique le quotient central qu’une fois\u00a0: c’est la dérivée première. Applique-le à la dérivée approchée elle-même.':
                  '(np.cos(x + 1e-3) - np.cos(x - 1e-3)) / 2e-3',
              },
            },
          ),
          "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/),
          "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            def f(x):
                return np.cos(x)

            def central(f, h):
                return lambda x: (f(x + h) - f(x - h)) / (2 * h)

            x = np.linspace(-1, 1, 100)
            plt.plot(x, -np.cos(x), label="f''")
            plt.plot(x, central(central(f, 1e-3), 1e-3)(x), label="approximation")
            plt.xlabel("x")
            plt.ylabel("y")
            plt.legend()
          `,
        }}
      />
      <Matplotlib
        skill="numerical/finite-differences/difference-quotient"
        prompt={
          <>
            <p>
              Sur l'intervalle {tex`[-1, 1]`}, tracez les courbes suivantes{'\u00a0'}:
            </p>
            <ul class="my-2 list-inside list-disc px-2">
              <li>
                la <strong>dérivée seconde</strong> de {tex`e^{-x}`}
              </li>
              <li>
                Une approximation de {tex`f''`} en utilisant le{' '}
                <em>quotient différentiel central</em> deux fois, avec le pas {tex`h = 10^{-3}`}.
              </li>
            </ul>
            <p>Nommez les axes.</p>
          </>
        }
        tests={(expect) => ({
          'La dérivée seconde de f est tracée': expect.matplotlib.plot('np.exp(-x)', -1, 1),
          'Son approximation par deux quotients centraux est tracée': expect.matplotlib.plot(
            '(np.exp(-(x + 2e-3)) - 2 * np.exp(-(x)) + np.exp(-(x - 2e-3))) / (2e-3**2)',
            -1,
            1,
            {
              mistakes: {
                'Ton approximation n’applique le quotient central qu’une fois\u00a0: c’est la dérivée première. Applique-le à la dérivée approchée elle-même.':
                  '(np.exp(-(x + 1e-3)) - np.exp(-(x - 1e-3))) / 2e-3',
              },
            },
          ),
          "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/),
          "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np
            import matplotlib.pyplot as plt

            def f(x):
                return np.exp(-x)

            def central(f, h):
                return lambda x: (f(x + h) - f(x - h)) / (2 * h)

            x = np.linspace(-1, 1, 100)
            plt.plot(x, np.exp(-x), label="f''")
            plt.plot(x, central(central(f, 1e-3), 1e-3)(x), label="approximation")
            plt.xlabel("x")
            plt.ylabel("y")
            plt.legend()
          `,
        }}
      />
    </Sequence>
  )
}
