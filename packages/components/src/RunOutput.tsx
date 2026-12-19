import type { JSX } from '@solidjs/web'
import { cn } from './classes'

/** One part of what running code gave, such as its result or what it printed, under its name. */
export function RunOutput(props: { class?: string; type: string; children: JSX.Element }) {
  return (
    <div
      class={cn(
        'not-prose flex items-baseline gap-x-3 gap-y-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm/snug text-slate-800 not-first:mt-2 max-sm:flex-col print:break-inside-avoid',
        props.class,
      )}
    >
      <span class="w-16 shrink-0 text-xs text-slate-500 select-none">{props.type}:</span>
      <pre class="max-w-full min-w-0 grow overflow-x-auto">{props.children}</pre>
    </div>
  )
}
