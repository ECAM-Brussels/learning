import { Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit'

const VOLUME = dedent /* python */ `
  import numpy as np
  a = np.array([1, -2, 3])
  b = np.array([4, 5, -6])
  c = np.array([7, 8, -9])
`

const DISTANCE = dedent /* python */ `
  import numpy as np
  A = np.array([-1, 7, -8])
  B = np.array([4, -17, -6])
`

const TWO_VECTORS = dedent /* python */ `
  import numpy as np
  a = np.array([4, -3, 2, 9])
  b = np.array([-6, 1, 13, -4])
`

const COSINE = /* python */ `(a @ b) / (np.linalg.norm(a) * np.linalg.norm(b))`

export function Review() {
  return (
    <Sequence id="final-exercises">
      <PythonCode
        skill="python/numpy/products"
        prompt={() => (
          <p>
            Avec l'aide de <code>numpy</code>, calculez le volume du parallélépipède engendré par
            les vecteurs {tex`\vec a = (1, -2, 3)`}, {tex`\vec b = (4, 5, -6)`} et{' '}
            {tex`\vec c = (7, 8, -9)`}.
          </p>
        )}
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf('np.abs(np.dot(a, np.cross(b, c)))', {
            given: VOLUME,
            mistakes: {
              'Le volume est un nombre\u00a0: `*` multiplie composante par composante, le produit scalaire s’écrit `@` ou `np.dot`.':
                'a * np.cross(b, c)',
            },
          }),
          '`numpy` est importé': expect.code.toImport('numpy'),
          '`cross` est utilisé': expect.code.toCall('np.cross'),
          '`dot` ou `@` est utilisé': expect.code.toMatch(/dot|@/),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            a = np.array([1, -2, 3])
            b = np.array([4, 5, -6])
            c = np.array([7, 8, -9])
            abs(a @ np.cross(b, c))
          `,
        }}
      />
      <PythonCode
        skill="python/numpy/norm"
        prompt={() => (
          <p>
            Avec l'aide de <code>numpy</code>, calculez la distance entre les points{' '}
            {tex`A(-1, 7, -8)`} et {tex`B(4, -17, -6)`}.
          </p>
        )}
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf('np.linalg.norm(B - A)', {
            given: DISTANCE,
            mistakes: {
              'La distance est la norme de la différence `B - A`\u00a0: tu as additionné les points.':
                'np.linalg.norm(A + B)',
              'Tu donnes le vecteur `B - A`\u00a0: la distance est sa norme, `np.linalg.norm(…)`.':
                'B - A',
            },
          }),
          '`numpy` est importé': expect.code.toImport('numpy'),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            A = np.array([-1, 7, -8])
            B = np.array([4, -17, -6])
            np.linalg.norm(B - A)
          `,
        }}
      />
      <PythonCode
        skill="python/numpy/products"
        prompt={() => (
          <p>
            Avec l'aide de <code>numpy</code>, calculez l'angle <strong>en degrés</strong> entre les
            vecteurs {tex`\vec a = (4, -3, 2, 9)`} et {tex`\vec b = (-6, 1, 13, -4)`}.
          </p>
        )}
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(`np.degrees(np.arccos(${COSINE}))`, {
            given: TWO_VECTORS,
            mistakes: {
              'Ton angle est en radians\u00a0: convertis-le en degrés avec `np.degrees(…)`.': `np.arccos(${COSINE})`,
              'Tu donnes le cosinus de l’angle\u00a0: l’angle lui-même s’obtient avec `np.arccos`.':
                COSINE,
            },
          }),
          '`numpy` est importé': expect.code.toImport('numpy'),
          '`arccos` est utilisé': expect.code.toCall('np.arccos'),
        })}
        mistakes={(code) => ({
          'Sans parenthèses, `/` ne divise que par la première norme\u00a0: écris `/ (np.linalg.norm(a) * np.linalg.norm(b))`.':
            code.toMatch(/\/\s*np\.linalg\.norm\(\w+\)\s*\*\s*np\.linalg\.norm/),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            a = np.array([4, -3, 2, 9])
            b = np.array([-6, 1, 13, -4])
            angle = np.arccos(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))
            np.degrees(angle)
          `,
        }}
      />
      <PythonCode
        skill="python/numpy/norm"
        prompt={() => (
          <p>
            À l'aide de <code>numpy</code>, calculez la <strong>norme</strong> du vecteur{' '}
            {tex`\vec v = (3, -2, -4, 9)`},{' '}
            <em>
              sans utiliser <code>linalg.norm</code>.
            </em>
          </p>
        )}
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf('np.linalg.norm([3, -2, -4, 9])', {
            given: 'import numpy as np',
            mistakes: {
              'Tu donnes la somme des carrés des coordonnées\u00a0: la norme en est la racine carrée.': /* python */ `9 + 4 + 16 + 81`,
            },
          }),
          '`numpy` est importé': expect.code.toImport('numpy'),
          '`sqrt` est utilisé': expect.code.toCall('np.sqrt'),
          "`linalg` n'est pas utilisé": expect.code.not.toMatch(/linalg/),
        })}
        mistakes={(code) => ({
          '`np.linalg.norm` est justement ce que l’exercice te demande de refaire\u00a0: calcule la racine de la somme des carrés.':
            code.toMatch(/linalg/),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            v = np.array([3, -2, -4, 9])
            np.sqrt(np.sum(v**2))
          `,
        }}
      />
      <PythonCode
        skill="python/numpy/products"
        prompt={() => (
          <p>
            À l'aide de <code>numpy</code>, calculez la <strong>projection vectorielle</strong> du
            vecteur {tex`\vec a = (4, -3, 2, 9)`} sur le vecteur {tex`\vec b = (-6, 1, 13, -4)`}.
          </p>
        )}
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf('(a @ b) / (b @ b) * b', {
            given: TWO_VECTORS,
            mistakes: {
              'Tu donnes la projection scalaire, un nombre\u00a0: la projection vectorielle est un vecteur, parallèle à b.':
                '(a @ b) / np.linalg.norm(b)',
              'Tu as divisé par la norme de b\u00a0: pour la projection vectorielle, il faut diviser par son carré, `b @ b`.':
                '(a @ b) / np.linalg.norm(b) * b',
              'Tu as projeté b sur a\u00a0: ici, c’est a qu’on projette sur b.':
                '(a @ b) / (a @ a) * a',
            },
          }),
          '`numpy` est importé': expect.code.toImport('numpy'),
        })}
        solution={{
          code: dedent /* python */ `
            import numpy as np

            a = np.array([4, -3, 2, 9])
            b = np.array([-6, 1, 13, -4])
            (a @ b) / (b @ b) * b
          `,
        }}
      />
    </Sequence>
  )
}
