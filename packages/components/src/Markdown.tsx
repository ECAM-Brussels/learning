import type { JSX } from '@solidjs/web'
import { micromark } from 'micromark'
import { math, mathHtml } from 'micromark-extension-math'

type MarkdownProps = {
  class?: JSX.ClassValue
  value?: string
}

/**
 * Markdown given as text, with maths between `$`, such as text built in code.
 *
 * @example
 * <Markdown value={`La dérivée de $x^${n}$ est $${n}x^${n - 1}$.`} />
 */
export function Markdown(props: MarkdownProps) {
  const html = () =>
    props.value &&
    micromark(props.value, {
      extensions: [math()],
      htmlExtensions: [mathHtml()],
    })
  // eslint-disable-next-line solid/no-innerhtml -- the HTML is rendered from the page's own Markdown.
  return <span class={props.class ?? 'prose'} innerHTML={html()} />
}
