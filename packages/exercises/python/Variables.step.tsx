// Generated from Variables.step by @learning/step: edit that file, then run `bun run steps`.
import { caseValues as $caseValues, checkAlias as $checkAlias, checkModuleName as $checkModuleName, checkRead as $checkRead, createDerivedStep as $createDerivedStep, createStep as $createStep, feedback as $feedback, flatScope as $flatScope, type Expanded as $Expanded, type Fragment as $Fragment, tex as $tex } from '@learning/core'
import { Attempt as $Attempt } from '@learning/components'
// helpers: copied from the .step file

/**
 * What a page gives this exercise: the variables to define, what to calculate with them, and the result,
 * `<Variables vars={{ a: 3, b: 4 }} calculate={<>leur somme</>} answer={7} />`.
 */
export const VariablesData = {
  /** The result the program must show. */
  answer: v.union([v.number(), v.string()]),
  /** What to calculate, as the question says it, such as « leur somme ». */
  calculate: omitFromJSON(v.custom<JSX.Element>(() => true)),
  /** The names of the variables to define, with their values. */
  vars: v.record(v.string(), v.number()),
  /**
   * The frequent mistakes of this calculation, from the most frequent:
   * what the coach says, keyed to the wrong answer that makes it, written as `answer` is.
   */
  mistakes: omitFromJSON(v.optional(v.record(v.string(), v.union([v.number(), v.string()])))),
}

/** Shows the variables to define, one per line: « la variable a avec comme valeur 3 ». */
export const VariableList = (props: { vars: Record<string, number> }) => (
  <ul class="list-disc pl-8">
    <For each={Object.entries(props.vars)}>
      {([name, value]) => (
        <li>
          la variable <code>{name}</code> avec comme valeur <code>{value}</code>
        </li>
      )}
    </For>
  </ul>
)
// end of helpers
import * as v from 'valibot'
import { PythonCode } from './Code'
import { omitFromJSON } from '@learning/core'
import { type JSX } from '@solidjs/web'
import { For } from 'solid-js'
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
