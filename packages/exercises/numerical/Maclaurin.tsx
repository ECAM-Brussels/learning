import { createDerivedStep, tex } from '@learning/core'
import { For } from 'solid-js'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'
import { plotMistakes } from '../python/mistakes'

export const Maclaurin = createDerivedStep(PythonCode, {
  schema: { f: 'expr', N: v.array(v.number()), I: v.tuple([v.number(), v.number()]) },
  data: (props) => ({
    math: true,
    prompt: () => (
      <>
        <p>
          Sur l'intervalle {tex`[${props.I[0]}, ${props.I[1]}]`}, tracez les graphes suivants
          {'\u00a0'}:
        </p>
        <ul class="list-inside list-disc">
          <li>{tex`f(x) = ${props.f}`}</li>
          <For each={props.N}>
            {(m) => (
              <li>
                Le polynôme de MacLaurin d'ordre {m} associé à {tex`f(x)`}
              </li>
            )}
          </For>
        </ul>
        <p>
          Calculez chaque polynôme avec la dérivation automatique, comme dans l'exemple{'\u00a0'}:
          les dérivées avec <code>eps</code>, puis la somme des termes avec <code>sum</code> et{' '}
          <code>math.factorial</code>. Nommez les axes.
        </p>
      </>
    ),
    tests: (expect) => ({
      'Les axes sont nommés': expect.matplotlib.axesNamed(/x/, /y/),
      'Le code emploie la fonction sum': expect.code.toMatch(/sum\(/),
      'Le code emploie des nombres duaux': expect.code.toCall('eps'),
      'Le code utilise la factorielle': expect.code.toCall('math.factorial'),
      'Le graphe de f est tracé': expect.matplotlib.plot(props.f, props.I[0], props.I[1]),
      ...Object.fromEntries(
        props.N.map((m) => [
          `Le polynôme de MacLaurin d'ordre ${m} est tracé`,
          expect.matplotlib.plot(props.f.taylor('x', 0, m).simplify(), props.I[0], props.I[1], {
            // The polynomial of order m - 1, unless it is asked as well.
            mistakes: props.N.includes(m - 1)
              ? {}
              : {
                  'Le polynôme d’ordre N va jusqu’au terme en x^N\u00a0: `range(N)` s’arrête à N − 1, il faut `range(N + 1)`.':
                    props.f.taylor('x', 0, m - 1).simplify(),
                },
          }),
        ]),
      ),
    }),
    mistakes: (code) => ({
      'Chaque terme du polynôme se divise par k!\u00a0: `math.factorial(k)`.':
        code.not.toCall('math.factorial'),
      'La k-ième dérivée demande k nombres duaux distincts\u00a0: `eps(k)` les donne, comme dans `diff(n - 1, x + eps(n))`.':
        code.not.toCall('eps'),
      ...plotMistakes(code),
    }),
  }),
  skill: 'numerical/taylor',
  name: 'numerical/Maclaurin',
})
