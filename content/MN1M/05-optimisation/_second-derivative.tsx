import { Sequence } from '@learning/core'
import { SecondDerivative } from '@learning/exercises/numerical/AutomaticDifferentiation'
import { dedent } from 'es-toolkit/string'

export function SecondDerivativeSequence() {
  return (
    <Sequence id="second-derivative-sequence">
      <SecondDerivative
        f="x^2 - 6x + 13"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**2 - 6*x + 13

            def diff2(x):
                return f(x + epsilon + delta).dual.dual
          `,
        }}
      />
      <SecondDerivative
        f="x^2 + 2^{-x}"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**2 + 2**(-x)

            def diff2(x):
                return f(x + epsilon + delta).dual.dual
          `,
        }}
      />
      <SecondDerivative
        f="x^2 + \sqrt{1 + x^2} + 0.8x"
        solution={{
          code: dedent /* python */ `
            import numpy as np

            def f(x):
                return x**2 + np.sqrt(1 + x**2) + 0.8*x

            def diff2(x):
                return f(x + epsilon + delta).dual.dual
          `,
        }}
      />
    </Sequence>
  )
}
