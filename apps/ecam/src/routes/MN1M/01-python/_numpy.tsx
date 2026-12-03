import { Sequence } from '@learning/core'
import {
  LinearCombination,
  Norm,
  Vectorization,
  VectorProduct,
} from '@learning/exercises/python/Numpy'

export const LinearCombinations = () => (
  <Sequence id="linear-combination">
    <LinearCombination
      c={[-2, 7]}
      v={[
        [1, -1, 0],
        [4, 3, 12],
      ]}
    />
    <LinearCombination
      c={[1, -1]}
      v={[
        [1, 2],
        [3, 4],
      ]}
    />
    <LinearCombination
      c={[0.5, 0.5]}
      v={[
        [1, 0],
        [0, 1],
      ]}
    />
    <LinearCombination
      c={[1, 2]}
      v={[
        [1, 2, 3],
        [4, 5, 6],
      ]}
    />
    <LinearCombination
      c={[3, -2]}
      v={[
        [1, 0, 0],
        [0, 1, 0],
      ]}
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
    />
    <VectorProduct
      type="cross"
      v={[
        [3, -1, 2],
        [0, -5, -3],
      ]}
    />
    <VectorProduct
      type="dot"
      v={[
        [5, 3, 2],
        [7, 8, -2],
      ]}
    />
    <VectorProduct
      type="cross"
      v={[
        [5, 3, 2],
        [7, 8, -2],
      ]}
    />
  </Sequence>
)

export const NormSequence = () => (
  <Sequence id="norm">
    <Norm x={[-14, -13, 35]} />
    <Norm x={[-3, -7, 8]} />
    <Norm x={[-13, 23, 7, -15, 12]} />
    <Norm x={[-13, 3, -27, -18, 24, 0.5]} />
  </Sequence>
)

export const Vectorizations = () => (
  <Sequence id="vectorization">
    <Vectorization
      fn="sqrt"
      x={['0', '0.1', '0.2', '0.3', '0.4', '0.5']}
      latex={(x) => `\\sqrt{${x}}`}
    />
    <Vectorization
      fn="sin"
      x={['0', 'np.pi/6', 'np.pi/4', 'np.pi/3', 'np.pi/2']}
      latex={(x) => `\\sin{\\left(${x.replace('np.pi', '\\pi')}\\right)}`}
    />
    <Vectorization
      fn="tan"
      x={['0', '0.1', '0.2', '0.3', '0.4', '0.5']}
      latex={(x) => `\\tan{${x}}`}
    />
    <Vectorization
      fn="exp"
      x={['0', '0.01', '0.02', '0.03', '0.04', '0.05']}
      latex={(x) => `e^{${x}}`}
    />
    <Vectorization
      fn="log"
      x={['1', '1.1', '1.2', '1.3', '1.4', '1.5']}
      latex={(x) => `\\ln{${x}}`}
    />
  </Sequence>
)
