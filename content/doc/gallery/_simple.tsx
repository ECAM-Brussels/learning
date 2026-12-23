import { answers, Preview, tex } from '@learning/core'
import { Simple } from '@learning/exercises/math/Simple'

const integralPrompt = () => (
  <p>
    Que vaut {tex`\displaystyle \int_0^1 x^2 \, \mathrm{d}x`}
    {'\u202f'}?
  </p>
)

export const SimpleEmpty = () => (
  <Preview>
    <Simple
      id="gallery-simple-empty"
      prompt={() => integralPrompt()}
      label="\int_0^1 x^2 \, \mathrm{d}x ="
      grade={(attempt) => attempt.isEqual('\\frac{1}{3}')}
    />
  </Preview>
)

export const SimpleWrong = () => (
  <Preview turns={[answers(Simple, '\\frac{1}{2}')]}>
    <Simple
      id="gallery-simple-wrong"
      prompt={() => integralPrompt()}
      label="\int_0^1 x^2 \, \mathrm{d}x ="
      grade={(attempt) => attempt.isEqual('\\frac{1}{3}')}
    />
  </Preview>
)
