import type { JSX } from '@solidjs/web'
import { cn } from './classes'

/** One part of what running code gave, such as its result or what it printed, under its name. */
export function RunOutput(props: { class?: string; type: string; children: JSX.Element }) {
  return (
    <div class="not-prose flex items-center gap-2 leading-none">
      <pre class="py-2 text-xs text-slate-700">{props.type}:</pre>
      <pre class={cn('grow rounded-xs border border-gray-200 p-2 shadow-xs', props.class)}>
        {props.children}
      </pre>
    </div>
  )
}
