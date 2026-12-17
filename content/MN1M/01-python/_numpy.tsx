import { Sequence } from '@learning/core'
import {
  LinearCombination,
  Norm,
  Vectorization,
  VectorProduct,
} from '@learning/exercises/python/Numpy'
import { dedent } from 'es-toolkit/string'

export const LinearCombinations = () => (
  <Sequence id="linear-combination">
    <LinearCombination
      c={[-2, 7]}
      v={[
        [1, -1, 0],
        [4, 3, 12],
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          u = np.array([1, -1, 0])
          v = np.array([4, 3, 12])
          -2 * u + 7 * v
        `,
      }}
    />
    <LinearCombination
      c={[1, -1]}
      v={[
        [1, 2],
        [3, 4],
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          u = np.array([1, 2])
          v = np.array([3, 4])
          u - v
        `,
      }}
    />
    <LinearCombination
      c={[0.5, 0.5]}
      v={[
        [1, 0],
        [0, 1],
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          u = np.array([1, 0])
          v = np.array([0, 1])
          0.5 * u + 0.5 * v
        `,
      }}
    />
    <LinearCombination
      c={[1, 2]}
      v={[
        [1, 2, 3],
        [4, 5, 6],
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          u = np.array([1, 2, 3])
          v = np.array([4, 5, 6])
          u + 2 * v
        `,
      }}
    />
    <LinearCombination
      c={[3, -2]}
      v={[
        [1, 0, 0],
        [0, 1, 0],
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          u = np.array([1, 0, 0])
          v = np.array([0, 1, 0])
          3 * u - 2 * v
        `,
      }}
    />
  </Sequence>
)

export const VectorProducts = () => (
  <Sequence id="vector-products">
    <VectorProduct
      type="dot"
      v={[
        [3, -1, 2],
        [0, -5, -3],
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          np.array([3, -1, 2]) @ np.array([0, -5, -3])
        `,
      }}
    />
    <VectorProduct
      type="cross"
      v={[
        [3, -1, 2],
        [0, -5, -3],
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          np.cross([3, -1, 2], [0, -5, -3])
        `,
      }}
    />
    <VectorProduct
      type="dot"
      v={[
        [5, 3, 2],
        [7, 8, -2],
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          np.dot([5, 3, 2], [7, 8, -2])
        `,
      }}
    />
    <VectorProduct
      type="cross"
      v={[
        [5, 3, 2],
        [7, 8, -2],
      ]}
      solution={{
        code: dedent /* python */ `
          import numpy as np

          np.cross([5, 3, 2], [7, 8, -2])
        `,
      }}
    />
  </Sequence>
)

export const NormSequence = () => (
  <Sequence id="norm">
    <Norm
      x={[-14, -13, 35]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          np.linalg.norm([-14, -13, 35])
        `,
      }}
    />
    <Norm
      x={[-3, -7, 8]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          np.linalg.norm([-3, -7, 8])
        `,
      }}
    />
    <Norm
      x={[-13, 23, 7, -15, 12]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          np.linalg.norm([-13, 23, 7, -15, 12])
        `,
      }}
    />
    <Norm
      x={[-13, 3, -27, -18, 24, 0.5]}
      solution={{
        code: dedent /* python */ `
          import numpy as np
          np.linalg.norm([-13, 3, -27, -18, 24, 0.5])
        `,
      }}
    />
  </Sequence>
)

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
