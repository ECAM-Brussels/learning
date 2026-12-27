// Generated from _review.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
export const ParallelepipedVolume = () => {
return (
<PythonCode
skill={"python/numpy/products"}
prompt={<>
<p>Avec l'aide de <code>numpy</code>, calculez le volume du parallélépipède engendré par les vecteurs {$tex`\vec a = (1, -2, 3)`}, {$tex`\vec b = (4, 5, -6)`} et {$tex`\vec c = (7, 8, -9)`}.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`np.abs(np.dot(a, np.cross(b, c)))`, { given: `import numpy as np
a = np.array([1, -2, 3])
b = np.array([4, 5, -6])
c = np.array([7, 8, -9])`, mistakes: {
[`Le volume est un nombre : \`*\` multiplie composante par composante, le produit scalaire s’écrit \`@\` ou \`np.dot\`.`]: `a * np.cross(b, c)`,
} }),
[`\`numpy\` est importé`]: code.toImport(`numpy`),
[`\`cross\` est utilisé`]: code.toCall(`np.cross`),
[`\`dot\` ou \`@\` est utilisé`]: code.toMatch(/dot|@/),
}
}}
solution={{ code: `import numpy as np

a = np.array([1, -2, 3])
b = np.array([4, 5, -6])
c = np.array([7, 8, -9])
abs(a @ np.cross(b, c))` }}
/>
)
}
export const PointDistance = () => {
return (
<PythonCode
skill={"python/numpy/norm"}
prompt={<>
<p>Avec l'aide de <code>numpy</code>, calculez la distance entre les points {$tex`A(-1, 7, -8)`} et {$tex`B(4, -17, -6)`}.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`np.linalg.norm(B - A)`, { given: `import numpy as np
A = np.array([-1, 7, -8])
B = np.array([4, -17, -6])`, mistakes: {
[`La distance est la norme de la différence \`B - A\` : tu as additionné les points.`]: `np.linalg.norm(A + B)`,
[`Tu donnes le vecteur \`B - A\` : la distance est sa norme, \`np.linalg.norm(…)\`.`]: `B - A`,
} }),
[`\`numpy\` est importé`]: code.toImport(`numpy`),
}
}}
solution={{ code: `import numpy as np

A = np.array([-1, 7, -8])
B = np.array([4, -17, -6])
np.linalg.norm(B - A)` }}
/>
)
}
export const AngleInDegrees = () => {
return (
<PythonCode
skill={"python/numpy/products"}
prompt={<>
<p>Avec l'aide de <code>numpy</code>, calculez l'angle <strong>en degrés</strong> entre les vecteurs {$tex`\vec a = (4, -3, 2, 9)`} et {$tex`\vec b = (-6, 1, 13, -4)`}.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`np.degrees(np.arccos((a @ b) / (np.linalg.norm(a) * np.linalg.norm(b))))`, { given: `import numpy as np
a = np.array([4, -3, 2, 9])
b = np.array([-6, 1, 13, -4])`, mistakes: {
[`Ton angle est en radians : convertis-le en degrés avec \`np.degrees(…)\`.`]: `np.arccos((a @ b) / (np.linalg.norm(a) * np.linalg.norm(b)))`,
[`Tu donnes le cosinus de l’angle : l’angle lui-même s’obtient avec \`np.arccos\`.`]: `(a @ b) / (np.linalg.norm(a) * np.linalg.norm(b))`,
} }),
[`\`numpy\` est importé`]: code.toImport(`numpy`),
[`\`arccos\` est utilisé`]: code.toCall(`np.arccos`),
}
}}
mistakes={(code) => ({
[`Sans parenthèses, \`/\` ne divise que par la première norme : écris \`/ (np.linalg.norm(a) * np.linalg.norm(b))\`.`]: code.toMatch(/\/\s*np\.linalg\.norm\(\w+\)\s*\*\s*np\.linalg\.norm/),
})}
solution={{ code: `import numpy as np

a = np.array([4, -3, 2, 9])
b = np.array([-6, 1, 13, -4])
angle = np.arccos(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))
np.degrees(angle)` }}
/>
)
}
export const NormWithoutLinalg = () => {
return (
<PythonCode
skill={"python/numpy/norm"}
prompt={<>
<p>À l'aide de <code>numpy</code>, calculez la <strong>norme</strong> du vecteur {$tex`\vec v = (3, -2, -4, 9)`}, <em>sans utiliser <code>linalg.norm</code>.</em></p>
</>}
tests={(expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`np.linalg.norm([3, -2, -4, 9])`, { given: `import numpy as np`, mistakes: {
[`Tu donnes la somme des carrés des coordonnées : la norme en est la racine carrée.`]: `9 + 4 + 16 + 81`,
} }),
[`\`numpy\` est importé`]: code.toImport(`numpy`),
[`\`sqrt\` est utilisé`]: code.toCall(`np.sqrt`),
[`\`linalg\` n'est pas utilisé`]: code.not.toMatch(/linalg/),
}
}}
mistakes={(code) => ({
[`\`np.linalg.norm\` est justement ce que l’exercice te demande de refaire : calcule la racine de la somme des carrés.`]: code.toMatch(/linalg/),
})}
solution={{ code: `import numpy as np

v = np.array([3, -2, -4, 9])
np.sqrt(np.sum(v**2))` }}
/>
)
}
export const VectorProjection = () => {
return (
<PythonCode
skill={"python/numpy/products"}
prompt={<>
<p>À l'aide de <code>numpy</code>, calculez la <strong>projection vectorielle</strong> du vecteur {$tex`\vec a = (4, -3, 2, 9)`} sur le vecteur {$tex`\vec b = (-6, 1, 13, -4)`}.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`Résultat final`]: expect.output().toEqualThatOf(`(a @ b) / (b @ b) * b`, { given: `import numpy as np
a = np.array([4, -3, 2, 9])
b = np.array([-6, 1, 13, -4])`, mistakes: {
[`Tu donnes la projection scalaire, un nombre : la projection vectorielle est un vecteur, parallèle à b.`]: `(a @ b) / np.linalg.norm(b)`,
[`Tu as divisé par la norme de b : pour la projection vectorielle, il faut diviser par son carré, \`b @ b\`.`]: `(a @ b) / np.linalg.norm(b) * b`,
[`Tu as projeté b sur a : ici, c’est a qu’on projette sur b.`]: `(a @ b) / (a @ a) * a`,
} }),
[`\`numpy\` est importé`]: code.toImport(`numpy`),
}
}}
solution={{ code: `import numpy as np

a = np.array([4, -3, 2, 9])
b = np.array([-6, 1, 13, -4])
(a @ b) / (b @ b) * b` }}
/>
)
}
