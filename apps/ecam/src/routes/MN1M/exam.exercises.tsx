import { Highlight } from '@learning/components'
import { createQuestionBank, Sequence, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'

import { differenceQuotient, dualProduct, newtonRoot, secant, tangent } from './exam.derivatives'
import { integrationCode, integrationRule, midpoints } from './exam.integration'
import {
  gradientDescent,
  gradientDirection,
  newtonMinimum,
  secondDerivativeDual,
} from './exam.optimisation'
import { exactBinary, linspace, missingReturn, norm, segments, vectorPower } from './exam.python'

export const bank = createQuestionBank(
  exactBinary,
  vectorPower,
  norm,
  linspace,
  missingReturn,
  segments,
  secant,
  differenceQuotient,
  dualProduct,
  tangent,
  newtonRoot,
  secondDerivativeDual,
  newtonMinimum,
  gradientDescent,
  gradientDirection,
  midpoints,
  integrationRule,
  integrationCode,
)

export const Practice = bank.Practice

export const MockExam = () => (
  <Sequence id="mn1m-mock-exam" options={{ allowResubmissions: false }}>
    <MultipleChoice
      prompt={
        <p>
          Quel est le résultat de <code>1e16 + 1 - 1e16</code> ?
        </p>
      }
      choices={{
        A: <code>1.0</code>,
        B: <code>0.0</code>,
        C: <code>-1.0</code>,
        D: <code>1e16</code>,
      }}
      answer="B"
    />
    <MultipleChoice
      prompt={<p>Lequel de ces nombres est représentable exactement en binaire ?</p>}
      choices={{ A: tex`0.1`, B: tex`0.3`, C: tex`\frac 1 3`, D: tex`0.375` }}
      answer="D"
    />
    <MultipleChoice
      prompt={
        <>
          <p>Quel est le résultat du code suivant ?</p>
          <Highlight lang="python" code={`import numpy as np\n\nx = np.array([1, 2, 3])\nx ** 2`} />
        </>
      }
      choices={{
        A: <code>array([1, 4, 9])</code>,
        B: <code>14</code>,
        C: <code>array([2, 4, 6])</code>,
        D: 'Une erreur',
      }}
      answer="A"
    />
    <MultipleChoice
      prompt={
        <p>
          Quel est le résultat de <code>np.linspace(0, 1, 5)</code> ?
        </p>
      }
      choices={{
        A: <code>[0, 0.2, 0.4, 0.6, 0.8]</code>,
        B: <code>[0.2, 0.4, 0.6, 0.8, 1]</code>,
        C: <code>[0, 0.25, 0.5, 0.75, 1]</code>,
        D: <code>[0, 1, 2, 3, 4]</code>,
      }}
      answer="C"
    />
    <MultipleChoice
      prompt={
        <>
          <p>Quel est le résultat du programme suivant ?</p>
          <Highlight lang="python" code={`def f(x):\n    x ** 2\n\nf(3)`} />
        </>
      }
      choices={{ A: <code>9</code>, B: <code>None</code>, C: 'Une erreur' }}
      answer="B"
    />
    <MultipleChoice
      prompt={
        <p>
          Combien de segments de droite sont tracés par <code>plt.plot([0, 1, 2], [1, 3, 2])</code>
           ?
        </p>
      }
      choices={{ A: tex`1`, B: tex`2`, C: tex`3`, D: 'Une infinité' }}
      answer="B"
    />
    <MultipleChoice
      prompt={
        <p>
          Que vaut la pente de la sécante à {tex`f(x) = x^2`} en {tex`x = 1`} et {tex`x = 3`} ?
        </p>
      }
      choices={{ A: tex`2`, B: tex`4`, C: tex`8`, D: tex`6` }}
      answer="B"
    />
    <MultipleChoice
      prompt={
        <p>
          Pour {tex`f(x) = x^2`}, {tex`a = 1`} et {tex`h = 0.1`}, que vaut le quotient différentiel
          central {tex`\displaystyle \frac{f(a+h) - f(a-h)}{2h}`} ?
        </p>
      }
      choices={{ A: tex`2.1`, B: tex`1.9`, C: tex`2.01`, D: tex`2` }}
      answer="D"
    />
    <MultipleChoice
      prompt={
        <>
          <p>Quel est le résultat du programme suivant ?</p>
          <Highlight
            lang="python"
            code={`def f(x):\n    return x**2\n\na = 1\nh = 1e-20\n(f(a + h) - f(a)) / h`}
          />
        </>
      }
      choices={{ A: <code>2.0</code>, B: <code>1.0</code>, C: <code>0.0</code>, D: 'Une erreur' }}
      answer="C"
    />
    <MultipleChoice
      prompt={
        <p>
          Pour approximer {tex`f'(1)`} avec un quotient différentiel avant, quel pas {tex`h`} donne
          le meilleur résultat ?
        </p>
      }
      choices={{ A: tex`1`, B: tex`10^{-6}`, C: tex`10^{-20}`, D: tex`10^{-30}` }}
      answer="B"
    />
    <MultipleChoice
      prompt={<p>Que vaut {tex`(3 + 2 \epsilon) (1 - \epsilon)`} après simplification ?</p>}
      choices={{
        A: tex`3 + 5 \epsilon`,
        B: tex`3 - \epsilon`,
        C: tex`3 - \epsilon - 2 \epsilon^2`,
        D: tex`3 + \epsilon`,
      }}
      answer="B"
    />
    <MultipleChoice
      prompt={<p>Que vaut {tex`\sin(3 + 4 \epsilon)`} ?</p>}
      choices={{
        A: tex`\sin 3 + (4 \cos 3) \epsilon`,
        B: tex`\sin 3 + (\cos 3) \epsilon`,
        C: tex`\sin 3 + (4 \sin 3) \epsilon`,
      }}
      answer="A"
    />
    <MultipleChoice
      prompt={
        <p>
          Le code <code>f(2 + epsilon)</code> affiche <code>7 + 15ε</code>. Quelle est l'équation de
          la tangente au graphe de {tex`f`} en {tex`x = 2`} ?
        </p>
      }
      choices={{
        A: tex`y = 7(x - 2) + 15`,
        B: tex`y = 15x + 7`,
        C: tex`y = 15(x - 2) + 7`,
        D: tex`y = 7x + 15`,
      }}
      answer="C"
    />
    <MultipleChoice
      prompt={
        <p>
          En appliquant une itération de Newton-Raphson à {tex`f(x) = x^2 - 3`} en partant de{' '}
          {tex`x_0 = 2`}, que vaut {tex`x_1`} ?
        </p>
      }
      choices={{ A: tex`1.5`, B: tex`1.75`, C: tex`2.25`, D: tex`1` }}
      answer="B"
    />
    <MultipleChoice
      prompt={
        <p>
          Sachant que {tex`\epsilon^2 = \delta^2 = 0`}, que vaut le coefficient de{' '}
          {tex`\epsilon\delta`} dans {tex`(1 + \epsilon + \delta)^3`} ?
        </p>
      }
      choices={{ A: tex`3`, B: tex`1`, C: tex`0`, D: tex`6` }}
      answer="D"
    />
    <MultipleChoice
      prompt={
        <p>
          En appliquant une itération de Newton-Raphson pour minimiser {tex`f(x) = x^2 + 3x + 5`} en
          partant de {tex`x_0 = 0`}, que vaut {tex`x_1`} ?
        </p>
      }
      choices={{ A: tex`-3`, B: tex`-\frac 5 3`, C: tex`-1.5`, D: tex`1.5` }}
      answer="C"
    />
    <MultipleChoice
      prompt={
        <p>
          En appliquant une itération de la descente de gradient à {tex`f(x) = x^2`} avec{' '}
          {tex`x_0 = 2`} et {tex`\eta = 0.1`}, que vaut {tex`x_1`} ?
        </p>
      }
      choices={{ A: tex`1.8`, B: tex`2.4`, C: tex`1.6`, D: tex`0` }}
      answer="C"
    />
    <MultipleChoice
      prompt={
        <p>
          Quels sont les points milieux d'une partition de {tex`[0, 1]`} en {tex`2`}{' '}
          sous-intervalles ?
        </p>
      }
      choices={{
        A: tex`0 \text{ et } 0.5`,
        B: tex`0.5 \text{ et } 1`,
        C: tex`0.25 \text{ et } 0.75`,
        D: tex`0.5`,
      }}
      answer="C"
    />
    <MultipleChoice
      prompt={
        <p>
          Avec la méthode du point milieu et {tex`2`} sous-intervalles, que vaut l'approximation de{' '}
          {tex`\int_0^2 x^2 \, \mathrm{d}x`} ?
        </p>
      }
      choices={{ A: tex`2.5`, B: tex`\frac 8 3`, C: tex`2`, D: tex`4` }}
      answer="A"
    />
    <MultipleChoice
      prompt={
        <p>
          Avec la règle des trapèzes et {tex`1`} seul sous-intervalle, que vaut l'approximation de{' '}
          {tex`\int_0^2 x^2 \, \mathrm{d}x`} ?
        </p>
      }
      choices={{ A: tex`2`, B: tex`4`, C: tex`8`, D: tex`\frac 8 3` }}
      answer="B"
    />
  </Sequence>
)
