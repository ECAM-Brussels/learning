import { omitFromJSON } from '@learning/core'
import { type JSX } from '@solidjs/web'
import { For } from 'solid-js'
import * as v from 'valibot'

export const VariablesData = {
  answer: v.union([v.number(), v.string()]),
  calculate: omitFromJSON(v.custom<JSX.Element>(() => true)),
  vars: v.record(v.string(), v.number()),
  /**
   * The frequent mistakes of this calculation, from the most frequent:
   * what the coach says, keyed to the wrong answer that makes it, written as `answer` is.
   */
  mistakes: omitFromJSON(v.optional(v.record(v.string(), v.union([v.number(), v.string()])))),
}

/** The variables to define, each with its value. */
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
