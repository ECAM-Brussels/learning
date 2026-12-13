import 'client-only'
import { codeToHtml } from 'shiki'
import { createMemo, isPending, merge, omit } from 'solid-js'
import { cn } from './classes'

type Options = Parameters<typeof codeToHtml>[1]

export default function Highlight(props: { code: string; class?: string } & Partial<Options>) {
  const options = merge({ lang: 'js', theme: 'github-light' }, omit(props, 'code', 'class'))
  const html = createMemo(() => codeToHtml(props.code, options), { name: 'html' })
  const pending = () => isPending(() => html())
  return (
    <pre
      class={cn(
        'not-prose m-4 rounded-md border border-gray-100 p-4 shadow-sm transition-opacity print:break-inside-avoid',
        pending() && 'opacity-50',
        props.class,
      )}
      aria-busy={pending() ? 'true' : 'false'}
      // eslint-disable-next-line solid/no-innerhtml -- the HTML is Shiki's highlighting of the page's own code.
      innerHTML={html()}
    />
  )
}
