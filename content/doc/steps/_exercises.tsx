import { tex } from '@learning/core'
import { MdxCode } from '@learning/playground/MdxCode'
import { dedent } from 'es-toolkit/string'

/** The code without its spaces, a lone exponent without braces: `$x^{2}$` and `$x^2$` compare equal. */
const squash = (code: string) => code.replaceAll(/\s/g, '').replaceAll(/\^\{(\w)\}/g, '^$1')

const stepCode = (page: { fences: (lang: string) => { code: string }[] }) =>
  squash(page.fences('step')[0]?.code ?? '')

export const ExponentBranch = () => (
  <MdxCode
    id="branche-exposant"
    prompt={
      <p>
        Beaucoup d’étudiant·es dérivent {tex`x^3`} en {tex`x^2`}
        {'\u00a0'}: ils et elles abaissent l’exposant, sans le multiplier. Ajoutez à cet exercice
        une branche nommée <code>exponent</code> pour cette réponse, avec son exemple, où le coach
        le leur fait remarquer avant de reposer la question. Gardez le message actuel pour les
        autres réponses.
      </p>
    }
    initialCode={dedent /* mdx */ `
      \`\`\`step CubeDerivative
      prompt
        Dérive $f(x) = x^3$.
      grade attempt == $3x^2$

      feedback
        say La dérivée de $x^n$ est $n x^{n-1}$.
        go back
      \`\`\`
    `}
    checks={{
      'Une branche `[exponent]`': (page) => stepCode(page).includes('if[exponent]'),
      'Elle reconnaît la réponse `x^2`': (page) =>
        ['attempt==$x^2$', '$x^2$==attempt', 'attempt.isEqual($x^2$)'].some((condition) =>
          stepCode(page).includes(`[exponent]${condition}`),
        ),
      'Son exemple est `x^2`': (page) => stepCode(page).includes('example{attempt:$x^2$}'),
      'Les autres réponses gardent le message, sous `else`': (page) => {
        const code = stepCode(page)
        return code.includes('[exponent]') && code.indexOf('[exponent]') < code.indexOf('else')
      },
    }}
  />
)
