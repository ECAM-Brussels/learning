import { renderLatex } from '@learning/mdx/katex'
import { type JSX } from '@solidjs/web'
import 'katex/dist/katex.min.css'
import { createMemo, Loading } from 'solid-js'

/**
 * LaTeX given as text, displayed with KaTeX.
 * In pages and prompts, `tex` is simpler, and inserts expressions of `expr`.
 *
 * @example
 * <Latex value="\\frac{a}{b}" displayMode />
 */
export function Latex(props: {
  class?: JSX.ClassValue | string
  value?: string
  displayMode?: boolean
}): JSX.Element {
  const html = createMemo(() => (props.value ? renderLatex(props.value, props.displayMode) : ''))
  // A span even in display mode, where KaTeX's own span is a block:
  // a displayed formula may sit in a paragraph, where the HTML parser would move a div out.
  return (
    <Loading>
      {/* eslint-disable-next-line solid/no-innerhtml -- the HTML is KaTeX's rendering of the page's own LaTeX. */}
      <span class={props.class} innerHTML={html()} />
    </Loading>
  )
}
