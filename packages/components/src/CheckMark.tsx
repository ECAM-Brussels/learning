import { faCircleCheck, faCircleXmark } from '@fortawesome/free-solid-svg-icons'
import type { JSX } from '@solidjs/web'
import { Show } from 'solid-js'
import { Fa } from './Fa'

/**
 * Display a check mark or a cross depending on `value`
 *
 * If the value is undefined, nothing is displayed.
 *
 * @example
 * <CheckMark value={true} /> // a green tick
 * <CheckMark value={false} /> // a red cross
 * <CheckMark /> // nothing
 */
export function CheckMark(props: {
  /**
   * Specify whether to display a check mark (true), a cross (false), or nothing (undefined).
   */
  value?: boolean
}): JSX.Element {
  return (
    <span>
      <Show when={props.value === true}>
        {/* Named the same in French and in English. */}
        <span role="img" aria-label="Correct" class="text-green-600">
          <Fa icon={faCircleCheck} />
        </span>
      </Show>
      <Show when={props.value === false}>
        <span role="img" aria-label="Incorrect" class="text-red-600">
          <Fa icon={faCircleXmark} />
        </span>
      </Show>
    </span>
  )
}
