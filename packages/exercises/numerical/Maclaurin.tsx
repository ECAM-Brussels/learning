import { createDerivedStep, tex } from '@learning/core'
import { For } from 'solid-js'
import * as v from 'valibot'
import { PythonCode } from '../python/Code'
import { all, plotMistakes } from '../python/mistakes'

export const Maclaurin = createDerivedStep(PythonCode, {
  schema: { f: 'expr', N: v.array(v.number()), I: v.tuple([v.number(), v.number()]) },
  data: (props) => ({
    math: true,
    prompt: (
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
        <p>Nommez les axes</p>
      </>
    ),
    tests: (expect) => ({
      "L'axe x est nommé": expect.matplotlib.xLabel().toMatch(/x/),
      "L'axe y est nommé": expect.matplotlib.yLabel().toMatch(/y/),
      'Le code emploie la fonction sum': expect.code.toMatch(/sum\(/),
      'Le code emploie des nombres duaux': expect.code.toCall('eps'),
      'Le code utilise la factorielle': expect.code.toCall('math.factorial'),
      'Le graphe de f est tracé': expect.matplotlib.plot(props.f, props.I[0], props.I[1]),
      ...Object.fromEntries(
        props.N.map((m) => [
          `Le polynôme de MacLaurin d'ordre ${m} est tracé`,
          expect.matplotlib.plot(props.f.taylor('x', 0, m).simplify(), props.I[0], props.I[1]),
        ]),
      ),
    }),
    mistakes: (expect) => ({
      'Le polynôme d’ordre N va jusqu’au terme en x^N\u00a0: `range(N)` s’arrête à N − 1, il faut `range(N + 1)`.':
        all(
          ...props.N.map((m) =>
            expect.matplotlib.plot(
              props.f.taylor('x', 0, m - 1).simplify(),
              props.I[0],
              props.I[1],
            ),
          ),
          expect
            .not()
            .matplotlib.plot(
              props.f.taylor('x', 0, props.N[0]!).simplify(),
              props.I[0],
              props.I[1],
            ),
        ),
      'Chaque terme du polynôme se divise par k!\u00a0: `math.factorial(k)`.':
        expect.code.not.toCall('math.factorial'),
      'La k-ième dérivée demande k nombres duaux distincts\u00a0: `eps(k)` les donne, comme dans `diff(n - 1, x + eps(n))`.':
        expect.code.not.toCall('eps'),
      ...plotMistakes(expect),
    }),
  }),
  skill: 'numerical/taylor',
  name: 'numerical/Maclaurin',
})
