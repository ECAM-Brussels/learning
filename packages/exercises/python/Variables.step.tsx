// Generated from Variables.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
import { PythonCode } from './Code'
import { VariableList, VariablesData } from './Variables.helpers'
/** Variables to define, each with its value, then a calculation with them. */
export const Variables = $createDerivedStep(PythonCode, {
schema: VariablesData,
name: "python/Variables",
skill: "python/variables",
data: (scope) => {
return ({
prompt: <>
<p>Définissez{'\u00a0'}:</p>
<VariableList vars={scope.vars} />
<p>Ensuite, utilisez {(Object.keys(scope.vars).length > 1 ? 'ces variables' : 'cette variable')} pour calculer {scope.calculate}.</p>
</>,
tests: (expect, code = expect.code) => {
return {
...Object.fromEntries((Object.entries(scope.vars)).flatMap(([variable, value]) => ((scope) => [
[`${scope.variable} = ${scope.value}`, expect.with(`${scope.variable}`).toReturn(scope.value)],
])($flatScope({ variable, value }, scope)))),
[`La réponse finale est correcte`]: expect.toShow(scope.answer, { mistakes: {
...scope.mistakes,
} }),
}
},
mistakes: (code) => ({
...Object.fromEntries((Object.keys(scope.vars)).flatMap((variable) => ((scope) => [
[`Python distingue les majuscules : la variable s’appelle exactement \`${scope.variable}\`.`, code.toSatisfy((text) => new RegExp(`^\\s*${scope.variable}\\s*=`, 'im').test(text) && !new RegExp(`^\\s*${scope.variable}\\s*=`, 'm').test(text))],
])($flatScope({ variable }, scope)))),
}),
})
},
})
