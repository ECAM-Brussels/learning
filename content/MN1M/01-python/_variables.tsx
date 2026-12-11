import { Sequence } from '@learning/core'
import { Variables } from '@learning/exercises/python/Variables'

export const VariablesExercises = () => (
  <Sequence id="variables">
    <Variables
      vars={{ c: 5 }}
      answer={5 * 5}
      calculate={
        <>
          l'aire du carré de côté <code>c</code>
        </>
      }
    />
    <Variables
      vars={{ rayon: 7 }}
      answer={Math.PI * 7 ** 2}
      calculate={
        <>
          l'aire du disque de rayon <code>rayon</code>
        </>
      }
    />
    <Variables
      vars={{ rayon: 4, hauteur: 10 }}
      answer={Math.PI * 4 ** 2 * 10}
      calculate={
        <>
          le volume du cylindre de rayon <code>rayon</code> et de hauteur <code>hauteur</code>
        </>
      }
    />
    <Variables
      vars={{ x: 3, y: 4, z: 5 }}
      answer={3 * 4 * 5}
      calculate={
        <>
          le volume du parallélépipède rectangle de côtés <code>x</code>, <code>y</code> et{' '}
          <code>z</code>
        </>
      }
    />
  </Sequence>
)
