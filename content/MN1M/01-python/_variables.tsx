import { Sequence } from '@learning/core'
import { gives } from '@learning/exercises/python/mistakes'
import { Variables } from '@learning/exercises/python/Variables'
import { dedent } from 'es-toolkit/string'

export const VariablesExercises = () => (
  <Sequence id="variables">
    <Variables
      vars={{ c: 5 }}
      answer={5 * 5}
      mistakes={(expect) => ({
        'Tu as calculé le périmètre du carré\u00a0: son aire est le côté multiplié par lui-même.':
          gives(expect, '4 * 5'),
        '`c * 2` double le côté\u00a0: le carré s’écrit `c**2`, ou `c * c`.': gives(
          expect,
          '5 * 2',
        ),
      })}
      calculate={
        <>
          l'aire du carré de côté <code>c</code>
        </>
      }
      solution={{
        code: dedent /* python */ `
          c = 5
          c**2
        `,
      }}
    />
    <Variables
      vars={{ rayon: 7 }}
      answer={Math.PI * 7 ** 2}
      mistakes={(expect) => ({
        'Tu as calculé le périmètre du cercle, 2πr\u00a0: l’aire du disque est πr².': gives(
          expect,
          'import math\n2 * math.pi * 7',
        ),
        '`rayon * 2` double le rayon\u00a0: le carré s’écrit `rayon**2`.': gives(
          expect,
          'import math\nmath.pi * 7 * 2',
        ),
      })}
      calculate={
        <>
          l'aire du disque de rayon <code>rayon</code>
        </>
      }
      solution={{
        code: dedent /* python */ `
          import math
          rayon = 7
          math.pi * rayon**2
        `,
      }}
    />
    <Variables
      vars={{ rayon: 4, hauteur: 10 }}
      answer={Math.PI * 4 ** 2 * 10}
      mistakes={(expect) => ({
        '`rayon * 2` double le rayon\u00a0: le carré s’écrit `rayon**2`.': gives(
          expect,
          'import math\nmath.pi * 4 * 2 * 10',
        ),
        'Tu as calculé l’aire de la base\u00a0: le volume du cylindre la multiplie par la hauteur.':
          gives(expect, 'import math\nmath.pi * 4**2'),
      })}
      calculate={
        <>
          le volume du cylindre de rayon <code>rayon</code> et de hauteur <code>hauteur</code>
        </>
      }
      solution={{
        code: dedent /* python */ `
          import math
          rayon = 4
          hauteur = 10
          math.pi * rayon**2 * hauteur
        `,
      }}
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
      solution={{
        code: dedent /* python */ `
          x = 3
          y = 4
          z = 5
          x * y * z
        `,
      }}
    />
  </Sequence>
)
