import { createDerivedStep, omitFromJSON, tex, vector } from '@learning/core'
import { dedent } from 'es-toolkit'
import * as v from 'valibot'
import { PythonCode } from './Code'
import { gives, listsAsVectors, showsNothing, stripLiterals } from './mistakes'

export const LinearCombination = createDerivedStep(PythonCode, {
  schema: {
    c: v.tuple([v.number(), v.number()]),
    v: v.tuple([v.array(v.number()), v.array(v.number())]),
  },
  data: (props) => ({
    prompt: (
      <>
        <p>
          Calculez la combinaison linéaire suivante avec <code>numpy</code>:
        </p>
        {tex`
          ${props.c[0]} ${vector(props.v[0])} ${props.c[1] > 0 ? '+' : ''} ${props.c[1]} ${vector(props.v[1])}
        `}
      </>
    ),
    tests: (expect) => ({
      'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
        import numpy as np
        (${props.c[0]}) * np.array([${props.v[0].join(',')}]) + (${props.c[1]}) * np.array([${props.v[1].join(',')}])
      `),
      'numpy est importé': expect.code.toImport('numpy'),
      'Le code comporte une addition ou soustraction': expect.code.toMatch(/[+-]/),
      'Le code comporte au moins deux vecteurs': expect.code.toMatch(/array[\s\S]*array/),
    }),
    mistakes: (expect) => ({
      'Avec des listes, `*` les répète et `+` les met bout à bout\u00a0: crée les vecteurs avec `np.array([…])`.':
        expect.code.not.toMatch(/array/),
      ...showsNothing(expect),
    }),
  }),
  skill: 'python/numpy/elementwise',
  name: 'python/Numpy/LinearCombination',
})

export const VectorProduct = createDerivedStep(PythonCode, {
  schema: {
    type: v.picklist(['dot', 'cross']),
    v: v.tuple([v.array(v.number()), v.array(v.number())]),
  },
  data: (props) => ({
    prompt: (
      <>
        <p>
          Avec l'aide de <code>numpy</code>, calculez le produit{' '}
          {props.type === 'dot' ? 'scalaire' : 'vectoriel'}
        </p>
        {tex`
          ${vector(props.v[0])} ${props.type === 'dot' ? `\\cdot` : `\\times`} ${vector(props.v[1])}
        `}
      </>
    ),
    tests: (expect) => ({
      'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
        import numpy as np
        np.${props.type}([${props.v[0].join(',')}], [${props.v[1].join(',')}])
      `),
      'numpy est importé': expect.code.toImport('numpy'),
      [`${props.type} ou @ est utilisé`]: expect.code.toMatch(new RegExp(`${props.type}|@`)),
    }),
    mistakes: (expect) => ({
      [props.type === 'dot'
        ? 'Tu as calculé le produit vectoriel\u00a0: le produit scalaire s’écrit `u @ v` ou `np.dot(u, v)`.'
        : 'Tu as calculé le produit scalaire\u00a0: le produit vectoriel s’écrit `np.cross(u, v)`.']:
        gives(
          expect,
          `import numpy as np\nnp.${props.type === 'dot' ? 'cross' : 'dot'}([${props.v[0].join(',')}], [${props.v[1].join(',')}])`,
        ),
      [`\`*\` multiplie les vecteurs composante par composante\u00a0: le produit ${props.type === 'dot' ? 'scalaire s’écrit `u @ v` ou `np.dot(u, v)`' : 'vectoriel s’écrit `np.cross(u, v)`'}.`]:
        gives(
          expect,
          `import numpy as np\nnp.array([${props.v[0].join(',')}]) * np.array([${props.v[1].join(',')}])`,
        ),
      ...listsAsVectors(expect),
      ...showsNothing(expect),
    }),
  }),
  skill: 'python/numpy/products',
  name: 'python/Numpy/VectorProduct',
})

export const Vectorization = createDerivedStep(PythonCode, {
  schema: {
    x: v.array(v.string()),
    fn: v.string(),
    latex: omitFromJSON(v.custom<(x: string) => string>(() => true)),
  },
  data: (props) => ({
    prompt: (
      <>
        <p>
          Avec l'aide de <code>numpy</code>, calculez les coordonnées du vecteur
        </p>
        {tex`
          \begin{pmatrix}
            ${props.x.map((x) => props.latex(x)).join('\\\\')}
          \end{pmatrix}
        `}
      </>
    ),
    tests: (expect) => ({
      'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
        import numpy as np
        np.${props.fn}([${props.x.join(',')}])
      `),
      'numpy est importé': expect.code.toImport('numpy'),
      'Le calcul est vectorisé': expect.code.toSatisfy(
        (code) => code.split(props.fn).length < props.x.length,
      ),
    }),
    mistakes: (expect) => ({
      [`Les fonctions de \`math\` ne prennent qu’un nombre\u00a0: pour un vecteur, utilise celles de NumPy, \`np.${props.fn}(x)\`.`]:
        expect.code.toMatch(/\bmath\.\w+\s*\(/),
      ...(props.fn === 'log'
        ? {
            '`np.log` est le logarithme naturel ln\u00a0: `np.log10` est celui en base 10.': gives(
              expect,
              `import numpy as np\nnp.log10([${props.x.join(',')}])`,
            ),
          }
        : {}),
      [`Applique \`np.${props.fn}\` une seule fois, au vecteur entier\u00a0: NumPy la calcule pour chaque coordonnée.`]:
        expect.code.toSatisfy((code) => code.split(props.fn).length >= props.x.length),
      ...listsAsVectors(expect),
      ...showsNothing(expect),
    }),
  }),
  skill: 'python/numpy/elementwise',
  name: 'python/Numpy/Vectorization',
})

export const Norm = createDerivedStep(PythonCode, {
  schema: { x: v.array(v.number()) },
  data: (props) => ({
    prompt: (
      <>
        <p>
          Avec l'aide de <code>numpy</code>, calculez la norme du vecteur
        </p>
        {tex`
        \begin{pmatrix}
          ${props.x.join('\\\\')}
        \end{pmatrix}
      `}
      </>
    ),
    tests: (expect) => ({
      'Résultat final': expect.output().toEqualThatOf(dedent /* python */ `
      import numpy as np
      np.linalg.norm([${props.x.join(',')}])
    `),
    }),
    mistakes: (expect) => ({
      'Tu donnes la somme des carrés des coordonnées\u00a0: la norme en est la racine carrée.':
        gives(expect, `sum(x**2 for x in [${props.x.join(',')}])`),
      '`**` passe avant le signe `-`\u00a0: `-3**2` vaut −9. Écris `(-3)**2`, ou laisse NumPy élever le vecteur au carré.':
        expect.code.toSatisfy((code) =>
          /(?<![\w)\]])-\s*\d+(\.\d+)?\s*\*\*/.test(stripLiterals(code)),
        ),
      ...listsAsVectors(expect),
      ...showsNothing(expect),
    }),
  }),
  skill: 'python/numpy/norm',
  name: 'python/Numpy/Norm',
})
