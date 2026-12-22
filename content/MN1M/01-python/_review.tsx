import { Sequence, tex } from '@learning/core'
import { PythonCode } from '@learning/exercises/python/Code'
import { gives, listsAsVectors, showsNothing } from '@learning/exercises/python/mistakes'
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
        mistakes={(expect) => ({
          'Le volume est un nombre\u00a0: `*` multiplie composante par composante, le produit scalaire s’écrit `@` ou `np.dot`.':
            gives(
              expect,
              'import numpy as np\nnp.array([1, -2, 3]) * np.cross([4, 5, -6], [7, 8, -9])',
            ),
          ...listsAsVectors(expect),
          ...showsNothing(expect),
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
        mistakes={(expect) => ({
          'La distance est la norme de la différence `B - A`\u00a0: tu as additionné les points.':
            gives(expect, 'import numpy as np\nnp.linalg.norm(np.array([3, -10, -14]))'),
          'Tu donnes le vecteur `B - A`\u00a0: la distance est sa norme, `np.linalg.norm(…)`.':
            gives(expect, 'import numpy as np\nnp.array([5, -24, 2])'),
          ...listsAsVectors(expect),
          ...showsNothing(expect),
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
        mistakes={(expect) => ({
          'Ton angle est en radians\u00a0: convertis-le en degrés avec `np.degrees(…)`.': gives(
            expect,
            dedent /* python */ `
              import numpy as np
              a = np.array([4, -3, 2, 9])
              b = np.array([-6, 1, 13, -4])
              np.arccos(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))
            `,
          ),
          'Tu donnes le cosinus de l’angle\u00a0: l’angle lui-même s’obtient avec `np.arccos`.':
            gives(
              expect,
              dedent /* python */ `
              import numpy as np
              a = np.array([4, -3, 2, 9])
              b = np.array([-6, 1, 13, -4])
              np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))
            `,
            ),
          'Sans parenthèses, `/` ne divise que par la première norme\u00a0: écris `/ (np.linalg.norm(a) * np.linalg.norm(b))`.':
            expect.code.toMatch(/\/\s*np\.linalg\.norm\(\w+\)\s*\*\s*np\.linalg\.norm/),
          ...listsAsVectors(expect),
          ...showsNothing(expect),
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
        mistakes={(expect) => ({
          'Tu donnes la somme des carrés des coordonnées\u00a0: la norme en est la racine carrée.':
            gives(expect, '9 + 4 + 16 + 81'),
          '`np.linalg.norm` est justement ce que l’exercice te demande de refaire\u00a0: calcule la racine de la somme des carrés.':
            expect.code.toMatch(/linalg/),
          ...listsAsVectors(expect),
          ...showsNothing(expect),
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
        mistakes={(expect) => ({
          'Tu donnes la projection scalaire, un nombre\u00a0: la projection vectorielle est un vecteur, parallèle à b.':
            expect.output().toSatisfy((text) => !Number.isNaN(Number(text))),
          'Tu as divisé par la norme de b\u00a0: pour la projection vectorielle, il faut diviser par son carré, `b @ b`.':
            gives(
              expect,
              dedent /* python */ `
                import numpy as np
                a = np.array([4, -3, 2, 9])
                b = np.array([-6, 1, 13, -4])
                (a @ b) / np.linalg.norm(b) * b
              `,
            ),
          'Tu as projeté b sur a\u00a0: ici, c’est a qu’on projette sur b.': gives(
            expect,
            dedent /* python */ `
              import numpy as np
              a = np.array([4, -3, 2, 9])
              b = np.array([-6, 1, 13, -4])
              (a @ b) / (a @ a) * a
            `,
          ),
          ...listsAsVectors(expect),
          ...showsNothing(expect),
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
