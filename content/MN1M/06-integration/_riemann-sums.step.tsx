// Generated from _riemann-sums.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
export const Midpoints = () => {
return (
<PythonCode
skill={"numerical/integration/partition"}
prompt={<>
<p>Donnez le <strong>vecteur des points milieux</strong> d'une partition de l'intervalle {$tex`[-2, 2]`} en {$tex`50`} intervalles.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`Le vecteur donné est correct`]: expect.output().toEqualThatOf(`x = np.linspace(-2, 2, 51)
(x[:-1] + x[1:]) / 2`, { given: `import numpy as np`, mistakes: {
[`Pour 50 intervalles, il faut 51 points : \`np.linspace(-2, 2, 50)\` n’en fait que 49.`]: `x = np.linspace(-2, 2, 50)
(x[:-1] + x[1:]) / 2`,
[`Tu donnes les bornes des intervalles : le milieu de chacun est la moyenne de ses deux bornes.`]: `np.linspace(-2, 2, 51)`,
} }),
}
}}
solution={{ code: `import numpy as np

x = np.linspace(-2, 2, 51)
(x[:-1] + x[1:]) / 2` }}
/>
)
}
export const RightEnds = () => {
return (
<PythonCode
skill={"numerical/integration/partition"}
prompt={<>
<p>Donnez les <strong>bornes droites</strong> d'une partition de l'intervalle {$tex`[-3, 1]`} en {$tex`70`} intervalles.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`Le vecteur donné est correct`]: expect.output().toEqualThatOf(`x = np.linspace(-3, 1, 71)
x[1:]`, { given: `import numpy as np`, mistakes: {
[`\`x[:-1]\` donne les bornes gauches : les bornes droites commencent au deuxième point, \`x[1:]\`.`]: `np.linspace(-3, 1, 71)[:-1]`,
[`Pour 70 intervalles, il faut 71 points : \`np.linspace(-3, 1, 70)\` n’en fait que 69.`]: `np.linspace(-3, 1, 70)[1:]`,
[`Tu donnes tous les points de la partition : les bornes droites laissent de côté le premier.`]: `np.linspace(-3, 1, 71)`,
} }),
}
}}
solution={{ code: `import numpy as np

x = np.linspace(-3, 1, 71)
x[1:]` }}
/>
)
}
export const PartitionStep = () => {
return (
<PythonCode
skill={"numerical/integration/partition"}
prompt={<>
<p>Donnez le <strong>pas</strong> d'une partition de l'intervalle {$tex`[-\pi, \pi]`} en {$tex`40`} intervalles.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`Le pas donné est correct`]: expect.output().toEqualThatOf(`(2 * np.pi) / 40`, { given: `import numpy as np`, mistakes: {
[`Avec 40 points, \`np.linspace\` fait 39 intervalles : pour 40 intervalles, il faut 41 points.`]: `2 * np.pi / 39`,
[`L’intervalle [−π, π] a une longueur de 2π, pas π.`]: `np.pi / 40`,
} }),
}
}}
solution={{ code: `import numpy as np

x = np.linspace(-np.pi, np.pi, 41)
x[1] - x[0]` }}
/>
)
}
