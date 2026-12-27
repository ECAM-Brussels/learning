import { Attempt } from '@learning/components'
import type { JSX } from '@solidjs/web/jsx-runtime'
import { For } from 'solid-js'

/**
 * Choices to pick, as buttons, inside a step's `Attempt`: one with radio buttons when `single`, else any.
 * Their input is `data-field` `field`, `selection` by default, whose value is the keys picked.
 */
export function Choices(props: {
  entries: readonly (readonly [string, JSX.Element])[]
  single: boolean
  /** The radio buttons' name, the same for every copy of a step so that they read as one question. */
  group: string
  selection: string[] | undefined
  readOnly: boolean
  onChange: (selection: string[]) => void
  field?: string
}) {
  return (
    <div class="my-4 flex flex-wrap gap-4">
      <Attempt class="flex-wrap justify-start">
        <For each={props.entries} keyed={([name]) => name}>
          {(entry) => (
            <label class="rounded-md border border-slate-100 p-2 px-4 text-slate-800 shadow-sm hover:bg-slate-50 has-checked:border-blue-200 has-checked:bg-blue-50 has-checked:text-sky-700">
              <input
                type={props.single ? 'radio' : 'checkbox'}
                name={props.single ? props.group : undefined}
                data-field={props.field ?? 'selection'}
                data-choice={entry()[0]}
                class="mr-2"
                disabled={props.readOnly}
                checked={props.selection?.includes(entry()[0])}
                onChange={(event) => {
                  const [name] = entry()
                  if (props.single) return props.onChange([name])
                  const previous = new Set(props.selection ?? [])
                  if (event.currentTarget.checked) previous.add(name)
                  else previous.delete(name)
                  props.onChange(Array.from(previous))
                }}
              />
              {entry()[1]}
            </label>
          )}
        </For>
      </Attempt>
    </div>
  )
}
