import type { JSX } from '@solidjs/web'
import { micromark } from 'micromark'
import { math, mathHtml } from 'micromark-extension-math'
import { useLang } from './Meta'

type MarkdownProps = {
  class?: JSX.ClassValue
  value?: string
  /** Shows a single paragraph without it, inside a line such as a label, where a paragraph can't go. */
  inline?: boolean
}

/**
 * Markdown given as text, with maths between `$`, such as text built in code.
 * Its maths write decimals as the page's language does, as `tex` does: `$0.5$` shows `0,5` in French.
 *
 * @example
 * <Markdown value={`La dérivée de $x^${n}$ est $${n}x^${n - 1}$.`} />
 */
export function Markdown(props: MarkdownProps) {
  const lang = useLang()
  const html = () => {
    if (!props.value) return props.value
    const value = lang() === 'fr' ? withDecimalCommas(props.value) : props.value
    const html = micromark(value, { extensions: [math()], htmlExtensions: [mathHtml()] })
    const paragraph = /^<p>((?:(?!<\/?p>)[\s\S])*)<\/p>\s*$/.exec(html)
    return props.inline && paragraph ? paragraph[1] : html
  }
  // eslint-disable-next-line solid/no-innerhtml -- the HTML is rendered from the page's own Markdown.
  return <span class={props.class ?? 'prose'} innerHTML={html()} />
}

/** Decimal points in maths written as French decimal commas, `3{,}14`, which LaTeX doesn't space as a comma. */
const withDecimalCommas = (markdown: string) =>
  markdown.replace(/\$+[^$]+\$+/g, (maths) => maths.replace(/(\d)\.(?=\d)/g, '$1{,}'))
