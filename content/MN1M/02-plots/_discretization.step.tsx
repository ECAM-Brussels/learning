// Generated from _discretization.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from '@learning/exercises/python/Code'
import { lengthMistakes, orderMistake, uniform } from './_discretization'
import { Code } from './_functions'
export const ZeroToTen = () => {
return (
<PythonCode
skill={"python/numpy/linspace"}
prompt={<>
<p>Créez une variable <Code>x</Code> contenant {$tex`100`} points uniformément répartis entre {$tex`0`} et {$tex`10`}.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`La variable \`x\` est un vecteur de 100 points`]: expect.with(`len(x)`).toReturn(100, { mistakes: {
...lengthMistakes(100),
} }),
[`La première composante de \`x\` est \`0\``]: expect.with(`x[0]`).toReturn(0),
[`La dernière composante de \`x\` est \`10\``]: expect.with(`x[-1]`).toReturn(10, { mistakes: {
...orderMistake(100),
} }),
[`Les points de \`x\` sont uniformément répartis entre 0 et 10`]: expect.with(uniform).toReturn(true),
}
}}
mistakes={(code) => ({
[`\`np.arange\` s’arrête avant la borne de fin : \`np.linspace\` donne des points de 0 à 10 inclus.`]: code.toCall(`np.arange`),
})}
solution={{ code: `import numpy as np

x = np.linspace(0, 10, 100)` }}
/>
)
}
export const MinusPiToPi = () => {
return (
<PythonCode
skill={"python/numpy/linspace"}
prompt={<>
<p>Définissez un vecteur <Code>x</Code> contenant {$tex`50`} points uniformément répartis entre {$tex`-\pi`} et {$tex`\pi`}.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`La variable \`x\` est un vecteur de 50 points`]: expect.with(`len(x)`).toReturn(50, { mistakes: {
...lengthMistakes(50),
} }),
[`La première composante de \`x\` est \`-pi\``]: expect.with(`x[0]`).toReturn(-Math.PI),
[`La dernière composante de \`x\` est \`pi\``]: expect.with(`x[-1]`).toReturn(Math.PI, { mistakes: {
...orderMistake(50),
} }),
[`Les points de \`x\` sont uniformément répartis`]: expect.with(uniform).toReturn(true),
}
}}
mistakes={(code) => ({
[`\`np.arange\` s’arrête avant la borne de fin : \`np.linspace\` donne des points de -π à π inclus.`]: code.toCall(`np.arange`),
})}
solution={{ code: `import numpy as np

x = np.linspace(-np.pi, np.pi, 50)` }}
/>
)
}
export const GeometricSequence = () => {
return (
<PythonCode
skill={"python/numpy/linspace"}
prompt={<>
<p>Définissez un vecteur <Code>x</Code> contenant les nombres entiers naturels de {$tex`0`} à {$tex`10`}. Ensuite, utilisez <Code>x</Code> pour définir un vecteur <Code>y</Code> contenant les 11 premiers termes de la suite géométrique {$tex`3, 6, 12, \dots`}.</p>
<p><em>Indication</em>{'\u00a0'}: l'exponentielle est bien vectorisée également.</p>
</>}
tests={(expect, code = expect.code) => {
return {
[`La variable \`x\` a le bon nombre de composantes`]: expect.with(`len(x)`).toReturn(11, { mistakes: {
[`\`np.arange(10)\` s’arrête à 9 : la borne de fin n’est pas incluse.`]: 10,
} }),
[`La première composante de \`x\` est \`0\``]: expect.with(`x[0]`).toReturn(0),
[`La dernière composante de \`x\` est \`10\``]: expect.with(`x[-1]`).toReturn(10),
[`Les points de \`x\` sont uniformément répartis`]: expect.with(uniform).toReturn(true),
[`La variable \`y\` est la suite géométrique de raison 2 et de premier terme 3`]: expect.with(`y`).result().toEqualThatOf(`3 * 2 ** np.arange(11)`, { given: `import numpy as np`, mistakes: {
[`Ta suite multiplie chaque terme par 3 : ici, chaque terme est le double du précédent.`]: `3 * 3 ** np.arange(11)`,
[`Ta suite commence à 6 : son premier terme, pour \`x = 0\`, est 3.`]: `6 * 2 ** np.arange(11)`,
} }),
}
}}
solution={{ code: `import numpy as np

x = np.arange(11)
y = 3 * 2**x` }}
/>
)
}
