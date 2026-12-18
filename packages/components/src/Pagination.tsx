import { dynamic, type JSX } from '@solidjs/web'
import { createEffect, createSignal, For, merge } from 'solid-js'
import { Boundary } from './Boundary'
import { tw } from './classes'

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
  const findColours = (index: number) => {
    const correct = props.progress?.[index]
    if (typeof correct !== 'boolean') return tw`bg-white text-slate-600`
    if (!props.showFeedback) return tw`bg-sky-50 text-sky-800`
    return correct ? tw`bg-green-100 text-green-800` : tw`bg-red-100 text-red-800`
  }
  return (
    // In a box such as « Exercice », the box is frame enough.
    <div
      data-pagination
      class="my-6 rounded-xl border border-slate-200 bg-slate-50 px-4 pt-4 pb-2 in-data-environment:my-0 in-data-environment:border-0 in-data-environment:bg-transparent in-data-environment:p-0"
    >
      <div class="flex flex-wrap items-center justify-center gap-1.5 text-sm">
        <button
          class="size-8 rounded-full text-lg/none text-slate-500 enabled:cursor-pointer enabled:hover:bg-slate-200 disabled:text-slate-300"
          disabled={current() <= 1}
          onClick={() => setCurrent((prev) => Math.max(prev - 1, 1))}
        >
          ‹
        </button>
        <For each={Array.from(Array(props.children.length).keys())}>
          {(i) => (
            <button
              aria-current={current() === i + 1 ? 'true' : undefined}
              class={[
                'h-8 min-w-8 cursor-pointer rounded-full px-2 tabular-nums ring-inset',
                current() === i + 1
                  ? 'font-bold ring-2 ring-sky-700'
                  : 'ring-1 ring-slate-300 hover:ring-sky-600',
                findColours(i),
              ]}
              onClick={() => setCurrent(i + 1)}
            >
              {i + 1}
            </button>
          )}
        </For>
        <button
          class="size-8 rounded-full text-lg/none text-slate-500 enabled:cursor-pointer enabled:hover:bg-slate-200 disabled:text-slate-300"
          disabled={current() >= props.children.length}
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
