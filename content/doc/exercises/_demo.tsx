import { Exam, Sequence, server$, tex } from '@learning/core'
import { Factor } from '@learning/exercises/math/algebra/Factor'
import { Simple } from '@learning/exercises/math/Simple'
import { MultipleChoice } from '@learning/exercises/MultipleChoice'

export const Factorisation = () => (
  <Sequence id="demo-factorisation">
    <Factor expr="x^2 - 5x + 6" />
    <Factor expr="x^2 - 9" />
    <Factor expr="2x^2 + 4x + 2" />
  </Sequence>
)

export const ChoixMultiple = () => (
  <MultipleChoice
    id="demo-choix-multiple"
    prompt={<p>Quelle fonction est égale à sa dérivée{'\u202f'}?</p>}
    choices={{ A: tex`x^2`, B: tex`e^x`, C: tex`\ln x`, D: tex`\sin x` }}
    answer="B"
    shuffle
  />
)

export const ChoixSurLeServeur = () => (
  <MultipleChoice
    id="demo-choix-serveur"
    prompt={
      <p>
        Quelle est la dérivée de {tex`x^3`}
        {'\u202f'}?
      </p>
    }
    choices={{ A: tex`3x^2`, B: tex`x^2`, C: tex`3x^3`, D: tex`\frac{x^4}{4}` }}
    answer={server$('A')}
  />
)

export const ReponseLibre = () => (
  <Simple
    id="demo-reponse-libre"
    prompt={
      <p>
        Que vaut {tex`\displaystyle \int_0^1 x^2 \, \mathrm{d}x`}
        {'\u202f'}?
      </p>
    }
    label="\int_0^1 x^2 \, \mathrm{d}x ="
    grade={(attempt) => attempt.isEqual('\\frac{1}{3}')}
  />
)

export const Examen = () => (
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
