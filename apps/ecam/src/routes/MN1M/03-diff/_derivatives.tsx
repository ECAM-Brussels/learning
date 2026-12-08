/* eslint-disable @typescript-eslint/no-deprecated -- Replacing these steps with PythonCode changes what they save: it waits for `next`. */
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
        tests={[
          { type: 'plot', x: [-1, 1], y: 'np.sin(x)' },
          {
            type: 'plot',
            x: [-1, 1],
            y: '(np.sin(x + 0.5) - np.sin(x - 0.5)) / (2 * 0.5)',
          },
          {
            type: 'plot',
            x: [-1, 1],
            y: '(np.sin(x + 0.5) - np.sin(x)) / (0.5)',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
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
        tests={[
          { type: 'plot', x: [-1, 1], y: 'np.exp(x)' },
          {
            type: 'plot',
            x: [-1, 1],
            y: '(np.exp(x + 0.5) - np.exp(x - 0.5)) / (2 * 0.5)',
          },
          {
            type: 'plot',
            x: [-1, 1],
            y: '(np.exp(x + 0.5) - np.exp(x)) / (0.5)',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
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
        tests={[
          { type: 'plot', x: [-1, 1], y: '-np.exp(-x)' },
          {
            type: 'plot',
            x: [-1, 1],
            y: '(np.exp(-(x + 1e-6)) - np.exp(-(x - 1e-6))) / (2 * 1e-6)',
          },
          {
            type: 'plot',
            x: [-1, 1],
            y: '(np.exp(-(x + 1e-20)) - np.exp(-(x - 1e-20))) / (2 * 1e-20)',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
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
        tests={[
          { type: 'plot', x: [-1, 1], y: '-np.sin(x)' },
          {
            type: 'plot',
            x: [-1, 1],
            y: '(np.sin(x + 2e-3) - 2 * np.sin(x) + np.sin(x - 2e-3)) / (2e-3**2)',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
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
        tests={[
          { type: 'plot', x: [-1, 1], y: '-np.cos(x)' },
          {
            type: 'plot',
            x: [-1, 1],
            y: '(np.cos(x + 2e-3) - 2 * np.cos(x) + np.cos(x - 2e-3)) / (2e-3**2)',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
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
        tests={[
          { type: 'plot', x: [-1, 1], y: 'np.exp(-x)' },
          {
            type: 'plot',
            x: [-1, 1],
            y: '(np.exp(-(x + 2e-3)) - 2 * np.exp(-x) + np.exp(-(x - 2e-3))) / (2e-3**2)',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
      />
    </Sequence>
  )
}
