import { Exam, tex } from '@learning/core'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'

export const PastExam = () => (
  <Exam start="2026-12-01 08:00" end="2026-12-01 09:00">
    <MultipleChoice
      id="demo-examen"
      prompt={
        <p>
          Quelle est la dérivée de {tex`x^3`}
          {'\u202f'}?
        </p>
      }
      choices={{ A: tex`3x^2`, B: tex`x^2`, C: tex`3x^3`, D: tex`\frac{x^4}{4}` }}
      answer="A"
    />
  </Exam>
)
