// Generated from Numpy.step by @learning/step: edit that file, then run `bun run steps`.
import { checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { vector } from '@learning/core'
import { PythonCode } from './Code'
import { LinearCombinationData, NormData, VectorizationData, VectorProductData } from './Numpy.helpers'
export const LinearCombination = $createDerivedStep(PythonCode, {
schema: LinearCombinationData,
name: "python/Numpy/LinearCombination",
skill: "python/numpy/elementwise",
data: (scope) => {
$checkModuleName<typeof scope>()('vector')
return ({
prompt: <>
<p>Calculez la combinaison linéaire suivante avec <code>numpy</code>{'\u00a0'}:</p>
<p>{$tex.display`${scope.c[0]} ${vector(scope.v[0])} ${(scope.c[1] > 0 ? '+' : '')} ${scope.c[1]} ${vector(scope.v[1])}`}</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`import numpy as np
(${scope.c[0]}) * np.array([${scope.v[0].join(',')}]) + (${scope.c[1]}) * np.array([${scope.v[1].join(',')}])`),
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
return ({
prompt: <>
<p>Avec l'aide de <code>numpy</code>, calculez le produit {(scope.type === 'dot' ? 'scalaire' : 'vectoriel')}</p>
<p>{$tex.display`${vector(scope.v[0])} ${(scope.type === 'dot' ? `\\cdot` : `\\times`)} ${vector(scope.v[1])}`}</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`import numpy as np
np.${scope.type}([${scope.v[0].join(',')}], [${scope.v[1].join(',')}])`, { mistakes: {
...((scope.type === 'dot') ? {
[`Tu as calculé le produit vectoriel : le produit scalaire s’écrit \`u @ v\` ou \`np.dot(u, v)\`.`]: `import numpy as np
np.cross([${scope.v[0].join(',')}], [${scope.v[1].join(',')}])`,
[`\`*\` multiplie les vecteurs composante par composante : le produit scalaire s’écrit \`u @ v\` ou \`np.dot(u, v)\`.`]: `import numpy as np
np.array([${scope.v[0].join(',')}]) * np.array([${scope.v[1].join(',')}])`,
} : {
[`Tu as calculé le produit scalaire : le produit vectoriel s’écrit \`np.cross(u, v)\`.`]: `import numpy as np
np.dot([${scope.v[0].join(',')}], [${scope.v[1].join(',')}])`,
[`\`*\` multiplie les vecteurs composante par composante : le produit vectoriel s’écrit \`np.cross(u, v)\`.`]: `import numpy as np
np.array([${scope.v[0].join(',')}]) * np.array([${scope.v[1].join(',')}])`,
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
return ({
prompt: <>
<p>Avec l'aide de <code>numpy</code>, calculez les coordonnées du vecteur</p>
<p>{$tex.display`\begin{pmatrix} ${(scope.x.map((x) => scope.latex(x)).join('\\\\'))} \end{pmatrix}`}</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`import numpy as np
np.${scope.fn}([${scope.x.join(',')}])`, { mistakes: {
...((scope.fn === 'log') ? {
[`\`np.log\` est le logarithme naturel ln : \`np.log10\` est celui en base 10.`]: `import numpy as np
np.log10([${scope.x.join(',')}])`,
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
return ({
prompt: <>
<p>Avec l'aide de <code>numpy</code>, calculez la norme du vecteur</p>
<p>{$tex.display`\begin{pmatrix} ${(scope.x.join('\\\\'))} \end{pmatrix}`}</p>
</>,
tests: (expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`import numpy as np
np.linalg.norm([${scope.x.join(',')}])`, { mistakes: {
[`Tu donnes la somme des carrés des coordonnées : la norme en est la racine carrée.`]: `sum(x**2 for x in [${scope.x.join(',')}])`,
} }),
}
},
mistakes: (code) => ({
[`\`**\` passe avant le signe \`-\` : \`-3**2\` vaut −9. Écris \`(-3)**2\`, ou laisse NumPy élever le vecteur au carré.`]: code.toMatch(/(?<![\w)\]])-\s*\d+(\.\d+)?\s*\*\*/),
}),
})
},
})
