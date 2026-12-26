// Generated from Numpy.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: two numbers and two vectors, `<LinearCombination c={[2, -1]} v={[[1, 2], [3, 4]]} />`,
 * which asks for `2u - v` with NumPy.
 */
export const LinearCombinationData = {
  /** The two numbers that multiply the vectors. */
  c: valibot.tuple([valibot.number(), valibot.number()]),
  /** The two vectors, by their coordinates. */
  v: valibot.tuple([valibot.array(valibot.number()), valibot.array(valibot.number())]),
}

/**
 * What a page gives this exercise: the product, `'dot'` (scalar) or `'cross'` (vector), and two vectors,
 * `<VectorProduct type="dot" v={[[1, 2, 3], [4, 5, 6]]} />`.
 */
export const VectorProductData = {
  /** The product asked: `'dot'`, the scalar product, or `'cross'`, the vector product. */
  type: valibot.picklist(['dot', 'cross']),
  /** The two vectors, by their coordinates. */
  v: valibot.tuple([valibot.array(valibot.number()), valibot.array(valibot.number())]),
}

/**
 * What a page gives this exercise: a vector, a NumPy function, and how to write it in a formula,
 * such as the vector `(1 ; 4 ; 9)` and `sqrt`, written `\sqrt{x}`, which asks for `np.sqrt` of the vector.
 */
export const VectorizationData = {
  /** The coordinates of the vector. */
  x: valibot.array(valibot.string()),
  /** The NumPy function to apply to each coordinate, such as `sqrt` or `log`. */
  fn: valibot.string(),
  /** How the question writes the function of a coordinate, such as `\sqrt{x}`. */
  latex: omitFromJSON(valibot.custom<(x: string) => string>(() => true)),
}

/** What a page gives this exercise: the coordinates of a vector, `<Norm x={[3, 4]} />`, which asks for its norm with NumPy. */
export const NormData = {
  /** The coordinates of the vector. */
  x: valibot.array(valibot.number()),
}

/** A list of numbers as Python writes it, `[1,2,3]`. */
export const pythonList = (values: readonly (number | string)[]) => `[${values.join(',')}]`

/** The coordinates of a vector, one per line, to write it as a column in a formula: `\begin{pmatrix} #column(x) \end{pmatrix}`. */
export const column = (
  values: readonly (number | string)[],
  write: (x: string) => string = String,
) => values.map((value) => write(String(value))).join('\\\\')
// end of helpers
import * as valibot from 'valibot'
import { vector, omitFromJSON } from '@learning/core'
import { PythonCode } from './Code'
export const LinearCombination = $createDerivedStep(PythonCode, {
schema: LinearCombinationData,
name: "python/Numpy/LinearCombination",
skill: "python/numpy/elementwise",
data: (scope) => {
$checkModuleName<typeof scope>()('vector')
$checkModuleName<typeof scope>()('pythonList')
return ({
prompt: <>
<p>Calculez la combinaison linéaire suivante avec <code>numpy</code>{'\u00a0'}:</p>
<p>{$tex.display`${scope.c[0]} ${vector(scope.v[0])} ${(scope.c[1] > 0 ? '+' : '')} ${scope.c[1]} ${vector(scope.v[1])}`}</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`import numpy as np
(${scope.c[0]}) * np.array(${pythonList(scope.v[0])}) + (${scope.c[1]}) * np.array(${pythonList(scope.v[1])})`),
[`numpy est importé`]: code.toImport(`numpy`),
[`Le code comporte une addition ou soustraction`]: code.toMatch(/[+-]/),
[`Le code comporte au moins deux vecteurs`]: code.toMatch(/array[\s\S]*array/),
}
},
mistakes: (code) => ({
[`Avec des listes, \`*\` les répète et \`+\` les met bout à bout : crée les vecteurs avec \`np.array([…])\`.`]: code.not.toMatch(/array/),
}),
})
},
})
export const VectorProduct = $createDerivedStep(PythonCode, {
schema: VectorProductData,
name: "python/Numpy/VectorProduct",
skill: "python/numpy/products",
data: (scope) => {
$checkModuleName<typeof scope>()('vector')
$checkModuleName<typeof scope>()('pythonList')
return ({
prompt: <>
<p>Avec l'aide de <code>numpy</code>, calculez le produit {(scope.type === 'dot' ? 'scalaire' : 'vectoriel')}</p>
<p>{$tex.display`${vector(scope.v[0])} ${(scope.type === 'dot' ? `\\cdot` : `\\times`)} ${vector(scope.v[1])}`}</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`import numpy as np
np.${scope.type}(${pythonList(scope.v[0])}, ${pythonList(scope.v[1])})`, { mistakes: {
...((scope.type === 'dot') ? {
[`Tu as calculé le produit vectoriel : le produit scalaire s’écrit \`u @ v\` ou \`np.dot(u, v)\`.`]: `import numpy as np
np.cross(${pythonList(scope.v[0])}, ${pythonList(scope.v[1])})`,
[`\`*\` multiplie les vecteurs composante par composante : le produit scalaire s’écrit \`u @ v\` ou \`np.dot(u, v)\`.`]: `import numpy as np
np.array(${pythonList(scope.v[0])}) * np.array(${pythonList(scope.v[1])})`,
} : {
[`Tu as calculé le produit scalaire : le produit vectoriel s’écrit \`np.cross(u, v)\`.`]: `import numpy as np
np.dot(${pythonList(scope.v[0])}, ${pythonList(scope.v[1])})`,
[`\`*\` multiplie les vecteurs composante par composante : le produit vectoriel s’écrit \`np.cross(u, v)\`.`]: `import numpy as np
np.array(${pythonList(scope.v[0])}) * np.array(${pythonList(scope.v[1])})`,
}),
} }),
[`numpy est importé`]: code.toImport(`numpy`),
[`${scope.type} ou @ est utilisé`]: code.toMatch(new RegExp(`${scope.type}|@`)),
}
},
})
},
})
export const Vectorization = $createDerivedStep(PythonCode, {
schema: VectorizationData,
name: "python/Numpy/Vectorization",
skill: "python/numpy/elementwise",
data: (scope) => {
$checkModuleName<typeof scope>()('column')
$checkModuleName<typeof scope>()('pythonList')
return ({
prompt: <>
<p>Avec l'aide de <code>numpy</code>, calculez les coordonnées du vecteur</p>
<p>{$tex.display`\begin{pmatrix} ${column(scope.x, scope.latex)} \end{pmatrix}`}</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`import numpy as np
np.${scope.fn}(${pythonList(scope.x)})`, { mistakes: {
...((scope.fn === 'log') ? {
[`\`np.log\` est le logarithme naturel ln : \`np.log10\` est celui en base 10.`]: `import numpy as np
np.log10(${pythonList(scope.x)})`,
} : {}),
} }),
[`numpy est importé`]: code.toImport(`numpy`),
[`Le calcul est vectorisé`]: code.toSatisfy((text) => text.split(scope.fn).length < scope.x.length),
}
},
mistakes: (code) => ({
[`Les fonctions de \`math\` ne prennent qu’un nombre : pour un vecteur, utilise celles de NumPy, \`np.${scope.fn}(x)\`.`]: code.toMatch(/\bmath\.\w+\s*\(/),
[`Applique \`np.${scope.fn}\` une seule fois, au vecteur entier : NumPy la calcule pour chaque coordonnée.`]: code.toSatisfy((text) => text.split(scope.fn).length >= scope.x.length),
}),
})
},
})
export const Norm = $createDerivedStep(PythonCode, {
schema: NormData,
name: "python/Numpy/Norm",
skill: "python/numpy/norm",
data: (scope) => {
$checkModuleName<typeof scope>()('column')
$checkModuleName<typeof scope>()('pythonList')
return ({
prompt: <>
<p>Avec l'aide de <code>numpy</code>, calculez la norme du vecteur</p>
<p>{$tex.display`\begin{pmatrix} ${column(scope.x)} \end{pmatrix}`}</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`import numpy as np
np.linalg.norm(${pythonList(scope.x)})`, { mistakes: {
[`Tu donnes la somme des carrés des coordonnées : la norme en est la racine carrée.`]: `sum(x**2 for x in ${pythonList(scope.x)})`,
} }),
}
},
mistakes: (code) => ({
[`\`**\` passe avant le signe \`-\` : \`-3**2\` vaut −9. Écris \`(-3)**2\`, ou laisse NumPy élever le vecteur au carré.`]: code.toMatch(/(?<![\w)\]])-\s*\d+(\.\d+)?\s*\*\*/),
}),
})
},
})
