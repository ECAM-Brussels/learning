/* eslint-disable @typescript-eslint/no-deprecated -- Replacing these steps with PythonCode changes what they save: it waits for `next`. */
import { Sequence, tex } from '@learning/core'
import { DifferentialQuotient } from '@learning/exercises/numerical/DifferentialQuotient'
import { Matplotlib } from '@learning/exercises/python/Matplotlib'

export function Differences() {
  return (
    <Sequence id="differential-quotients">
      <DifferentialQuotient f="x^2" x="1" h="0.1" />
      <DifferentialQuotient f="x^2" x="1" h="10^{-6}" />
      <DifferentialQuotient f="\sin x" x="0" h="10^{-20}" />
      <DifferentialQuotient f="\exponentialE^{-x}" x="1" h="10^{-8}" />
    </Sequence>
  )
}

export function Tangents() {
  return (
    <Sequence id="tangents">
      <Matplotlib
        skill="numerical/finite-differences/difference-quotient"
        prompt={
          <>
            <p>
              Sur l'intervalle {tex`[0.5, 1.5]`}, tracez le graphe des fonctions suivantes{'\u00a0'}
              :
            </p>
            <ul class="my-2 list-inside list-disc px-2">
              <li>{tex`f(x) = \sin x`}</li>
              <li>
                la vraie tangente de {tex`f`} en {tex`x = 1`}
              </li>
              <li>
                L'approximation de la tangente de {tex`f`} en {tex`x = 1`} obtenue par le{' '}
                <em>quotient différentiel central</em> de pas {tex`h = 0.5`}.
              </li>
              <li>
                L'approximation de la tangente de {tex`f`} en {tex`x = 1`} obtenue par le{' '}
                <em>quotient différentiel avant</em> de pas {tex`h = 0.5`}.
              </li>
            </ul>
            <p>Nommez les axes.</p>
            <p class="text-sm italic">
              Indication{'\u00a0'}: pour distinguer les courbes, vous pouvez utiliser l'argument{' '}
              <code>label</code> de <code>plt.plot</code> et ensuite appeler{' '}
              <code>plt.legend()</code> pour afficher la légende.
            </p>
          </>
        }
        tests={[
          { type: 'plot', x: [0.5, 1.5], y: 'np.sin(x)' },
          { type: 'plot', x: [0.5, 1.5], y: 'np.cos(1) * (x - 1) + np.sin(1)' },
          {
            type: 'plot',
            x: [0.5, 1.5],
            y: '(np.sin(1 + 0.5) - np.sin(1 - 0.5)) / (2 * 0.5) * (x - 1) + np.sin(1)',
          },
          {
            type: 'plot',
            x: [0.5, 1.5],
            y: '(np.sin(1 + 0.5) - np.sin(1)) / (0.5) * (x - 1) + np.sin(1)',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
      >
        <p>Comme vous le constatez, sur cet exemple, la différence centrale est plus précise.</p>
      </Matplotlib>
      <Matplotlib
        skill="numerical/finite-differences/difference-quotient"
        prompt={
          <>
            <p>
              Sur l'intervalle {tex`[-0.5, 0.5]`}, tracez le graphe des fonctions suivantes
              {'\u00a0'}:
            </p>
            <ul class="my-2 list-inside list-disc px-2">
              <li>{tex`f(x) = e^x`}</li>
              <li>
                la vraie tangente de {tex`f`} en {tex`x = 0`}
              </li>
              <li>
                L'approximation de la tangente de {tex`f`} en {tex`x = 0`} obtenue par le{' '}
                <em>quotient différentiel central</em> de pas {tex`h = 0.5`}.
              </li>
              <li>
                L'approximation de la tangente de {tex`f`} en {tex`x = 0`} obtenue par le{' '}
                <em>quotient différentiel arrière</em> de pas {tex`h = 0.5`}.
              </li>
            </ul>
            <p>Nommez les axes.</p>
          </>
        }
        tests={[
          { type: 'plot', x: [-0.5, 0.5], y: 'np.exp(x)' },
          { type: 'plot', x: [-0.5, 0.5], y: 'np.exp(0) * (x - 0) + np.exp(0)' },
          {
            type: 'plot',
            x: [-0.5, 0.5],
            y: '(np.exp(0 + 0.5) - np.exp(0 - 0.5)) / (2 * 0.5) * (x - 0) + np.exp(0)',
          },
          {
            type: 'plot',
            x: [-0.5, 0.5],
            y: '(np.exp(0 - 0.5) - np.exp(0)) / (-0.5) * (x - 0) + np.exp(0)',
          },
          { type: 'axisLabels', x: /x/, y: /y/ },
        ]}
      >
        <p>Comme vous le constatez, sur cet exemple, la différence centrale est plus précise.</p>
      </Matplotlib>
    </Sequence>
  )
}
