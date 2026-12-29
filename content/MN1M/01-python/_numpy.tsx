import { Sequence } from '@learning/core'
import { Vectorization } from '@learning/exercises/python/Numpy'
import { dedent } from 'es-toolkit/string'

export const Vectorizations = () => (
  <Sequence id="vectorization">
    <Vectorization
      fn="sqrt"
      x={['0', '0.1', '0.2', '0.3', '0.4', '0.5']}
      latex={(x) => `\\sqrt{${x}}`}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          x = np.array([0, 0.1, 0.2, 0.3, 0.4, 0.5])
          np.sqrt(x)
        `,
      }}
    />
    <Vectorization
      fn="sin"
      x={['0', 'np.pi/6', 'np.pi/4', 'np.pi/3', 'np.pi/2']}
      latex={(x) => `\\sin{\\left(${x.replace('np.pi', '\\pi')}\\right)}`}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          x = np.array([0, np.pi / 6, np.pi / 4, np.pi / 3, np.pi / 2])
          np.sin(x)
        `,
      }}
    />
    <Vectorization
      fn="tan"
      x={['0', '0.1', '0.2', '0.3', '0.4', '0.5']}
      latex={(x) => `\\tan{${x}}`}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          x = np.array([0, 0.1, 0.2, 0.3, 0.4, 0.5])
          np.tan(x)
        `,
      }}
    />
    <Vectorization
      fn="exp"
      x={['0', '0.01', '0.02', '0.03', '0.04', '0.05']}
      latex={(x) => `e^{${x}}`}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          x = np.array([0, 0.01, 0.02, 0.03, 0.04, 0.05])
          np.exp(x)
        `,
      }}
    />
    <Vectorization
      fn="log"
      x={['1', '1.1', '1.2', '1.3', '1.4', '1.5']}
      latex={(x) => `\\ln{${x}}`}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          x = np.array([1, 1.1, 1.2, 1.3, 1.4, 1.5])
          np.log(x)
        `,
      }}
    />
  </Sequence>
)
