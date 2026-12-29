import { Highlight } from '@learning/components'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'
import { dedent } from 'es-toolkit/string'

export const ElementwiseProgram = () => (
  <MultipleChoice
    skill="python/numpy/elementwise"
    prompt={
      <>
        <p>Quel est le résultat du code suivant{'\u202f'}?</p>
        <Highlight
          lang="python"
          code={dedent /* python */ `
            import numpy as np

            x = np.array([1, 2, 3])
            x ** 2
          `}
        />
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
)

export const FunctionProgram = () => (
  <MultipleChoice
    skill="python/functions"
    prompt={
      <>
        <p>Quel est le résultat du programme suivant{'\u202f'}?</p>
        <Highlight
          lang="python"
          code={dedent /* python */ `
            def f(x):
                x ** 2

            f(3)
          `}
        />
      </>
    }
    choices={{ A: <code>9</code>, B: <code>None</code>, C: 'Une erreur' }}
    answer="B"
  />
)

export const DifferenceQuotientProgram = () => (
  <MultipleChoice
    skill="numerical/finite-differences/difference-quotient"
    prompt={
      <>
        <p>Quel est le résultat du programme suivant{'\u202f'}?</p>
        <Highlight
          lang="python"
          code={dedent /* python */ `
            def f(x):
                return x**2

            a = 1
            h = 1e-20
            (f(a + h) - f(a)) / h
          `}
        />
      </>
    }
    choices={{ A: <code>2.0</code>, B: <code>1.0</code>, C: <code>0.0</code>, D: 'Une erreur' }}
    answer="C"
  />
)
