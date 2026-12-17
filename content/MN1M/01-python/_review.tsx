import { Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { dedent } from 'es-toolkit'

export function Review() {
  return (
    <Sequence id="final-exercises">
      <PythonCode
        skill="python/numpy/products"
        prompt={
          <p>
            Avec l'aide de <code>numpy</code>, calculez le volume du parallélépipède engendré par
            les vecteurs {tex`\vec a = (1, -2, 3)`}, {tex`\vec b = (4, 5, -6)`} et{' '}
            {tex`\vec c = (7, 8, -9)`}.
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            a = np.array([1, -2, 3])
            b = np.array([4, 5, -6])
            c = np.array([7, 8, -9])
            np.abs(np.dot(a, np.cross(b, c)))
          `),
          'numpy est importé': expect.code.toImport('numpy'),
          'cross est utilisé': expect.code.toCall('np.cross'),
          'dot ou @ est utilisé': expect.code.toMatch(/dot|@/),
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
        prompt={
          <p>
            Avec l'aide de <code>numpy</code>, calculez la distance entre les points{' '}
            {tex`A(-1, 7, -8)`} et {tex`B(4, -17, -6)`}.
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            A = np.array([-1, 7, -8])
            B = np.array([4, -17, -6])
            np.linalg.norm(A - B)
          `),
          'numpy est importé': expect.code.toImport('numpy'),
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
        prompt={
          <p>
            Avec l'aide de <code>numpy</code>, calculez l'angle <strong>en degrés</strong> entre les
            vecteurs {tex`\vec a = (4, -3, 2, 9)`} et {tex`\vec b = (-6, 1, 13, -4)`}.
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            a = np.array([4, -3, 2, 9])
            b = np.array([-6, 1, 13, -4])
            cos_theta = np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))
            theta = np.arccos(cos_theta)
            np.degrees(theta)
          `),
          'numpy est importé': expect.code.toImport('numpy'),
          'arccos est utilisé': expect.code.toCall('np.arccos'),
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
        prompt={
          <p>
            À l'aide de <code>numpy</code>, calculez la <strong>norme</strong> du vecteur{' '}
            {tex`\vec v = (3, -2, -4, 9)`},{' '}
            <em>
              sans utiliser <code>linalg.norm</code>.
            </em>
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            np.linalg.norm([3, -2, -4, 9])
          `),
          'numpy est importé': expect.code.toImport('numpy'),
          'sqrt est utilisé': expect.code.toCall('np.sqrt'),
          "linalg n'est pas utilisé": expect.code.not.toMatch(/linalg/),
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
        prompt={
          <p>
            À l'aide de <code>numpy</code>, calculez la <strong>projection vectorielle</strong> du
            vecteur {tex`\vec a = (4, -3, 2, 9)`} sur le vecteur {tex`\vec b = (-6, 1, 13, -4)`}.
          </p>
        }
        tests={(expect) => ({
          'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
            import numpy as np
            a = np.array([4, -3, 2, 9])
            b = np.array([-6, 1, 13, -4])
            (np.dot(a, b) / np.dot(b, b)) * b
          `),
          'numpy est importé': expect.code.toImport('numpy'),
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
