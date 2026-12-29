/* eslint-disable @typescript-eslint/no-deprecated -- Matplotlib and PythonFunction keep the answers saved under their names. */
import { CheckMark, Code } from '@learning/components'
import { tex } from '@learning/core'
import { Simple } from '@learning/exercises/math/Simple'
import { PythonFunction } from '@learning/exercises/python/Function'
import { printsInsteadOfReturning } from '@learning/exercises/python/mistakes'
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
      tests={(expect) => ({
        '`pente` est correcte': expect.function('pente').toBehaveLike(
          dedent /* python */ `
              def pente(a, b):
                  return (b[1] - a[1]) / (b[0] - a[0])
            `,
          [
            'pente([1, 2], [3, 4])',
            'pente([0, 0], [1, 4])',
            'pente([0, 0], [1, -3])',
            'pente([-2, 8], [-1, 5])',
          ],
          {
            mistakes: {
              'Ta pente est l’inverse de la bonne\u00a0: c’est la différence des ordonnées, `y`, qu’on divise par celle des abscisses, `x`.': dedent /* python */ `
                def pente(a, b):
                    return (b[0] - a[0]) / (b[1] - a[1])
              `,
            },
          },
        ),
      })}
      mistakes={(code) => ({
        ...printsInsteadOfReturning(code),
        'Une liste commence à la position 0\u00a0: l’abscisse d’un point `a` est `a[0]`, son ordonnée `a[1]`.':
          code.toMatch(/\[\s*2\s*\]/),
        'Sans parenthèses, `/` ne divise que le dernier terme\u00a0: mets chaque différence entre parenthèses.':
          code.toMatch(/\]\s*-\s*\w+\[\d\]\s*\//),
      })}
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
