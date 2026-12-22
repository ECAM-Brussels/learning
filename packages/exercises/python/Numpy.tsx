import { createDerivedStep, omitFromJSON, tex, vector } from '@learning/core'
import { dedent } from 'es-toolkit'
import * as v from 'valibot'
import { PythonCode } from './Code'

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
  }),
  skill: 'python/numpy/norm',
  name: 'python/Numpy/Norm',
})
