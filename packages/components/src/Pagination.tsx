import { dynamic, type JSX } from '@solidjs/web'
import { createEffect, createSignal, For, merge } from 'solid-js'
import { Boundary } from './Boundary'

export function Pagination(rawProps: {
  current?: number
  children: (() => JSX.Element)[]
  onChange?: (page: number) => void
  progress?: Record<number, boolean | null | undefined>
  showFeedback?: boolean
}) {
  const props = merge({ showFeedback: true }, rawProps)
  const [current, _setCurrent] = createSignal(() => props.current ?? 1)
  createEffect(current, (current, previous) => {
    if (previous !== undefined && props.current !== current) {
      props.onChange?.(current)
    }
  })
  const setCurrent: typeof _setCurrent = (value) =>
    document.startViewTransition(() => _setCurrent(value))
  return (
    <div class="mx-8 my-4 rounded-xl border border-gray-200 p-4 py-8 shadow-sm">
      <div class="flex justify-center">
        <button
          class="cursor-pointer px-3 py-1 text-gray-400 shadow-sm"
          onClick={() => setCurrent((prev) => Math.max(prev - 1, 1))}
        >
          ‹
        </button>
        <For each={Array.from(Array(props.children.length).keys())}>
          {(i) => (
            <button
              class={[
                'cursor-pointer border-gray-50 px-3 py-1 shadow-sm',
                {
                  'border border-sky-700 font-bold text-sky-700': current() === i + 1,
                  'text-gray-400': current() !== i + 1,
                  'bg-green-100': props.showFeedback && props.progress?.[i] === true,
                  'bg-red-100': props.showFeedback && props.progress?.[i] === false,
                  'bg-sky-50': !props.showFeedback && typeof props.progress?.[i] === 'boolean',
                },
              ]}
              onClick={() => setCurrent(i + 1)}
            >
              {i + 1}
            </button>
          )}
        </For>
        <button
          class="cursor-pointer px-3 py-1 text-gray-400 shadow-sm"
          onClick={() => setCurrent((prev) => Math.min(prev + 1, props.children.length))}
        >
          ›
        </button>
      </div>
      <For each={Array.from(Array(props.children.length).keys())}>
        {(i) => (
          <div class={{ hidden: i !== current() - 1 }}>
            <Boundary>
              {(() => {
                const Page = dynamic(() => props.children[i])
                return <Page />
              })()}
            </Boundary>
          </div>
        )}
      </For>
    </div>
  )
}

export default Pagination
