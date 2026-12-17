import { renderLatex } from '@learning/mdx/katex'
import { type JSX } from '@solidjs/web'
import 'katex/dist/katex.min.css'
import { createContext, createMemo, Loading, useContext } from 'solid-js'

type LatexOptions = {
  /** Square brackets, `bmatrix`, drawn as parentheses, `pmatrix`, as a course's notation may want. */
  parentheses?: boolean
}

const LatexDefaultsContext = createContext<() => LatexOptions>(() => ({}))

/**
 * Defaults for the formulas inside, such as a course's notation:
 * in a folder's `_layout.tsx`, they reach every page of the folder.
 * They reach the formulas drawn in the browser, which `expr` writes (its vectors in square brackets),
 * not those a page writes out, which are rendered as it is built: write those in the course's notation.
 *
 * @example
 * <LatexDefaults parentheses>{props.children}</LatexDefaults>
 */
export function LatexDefaults(props: LatexOptions & { children: JSX.Element }) {
  const outer = useContext(LatexDefaultsContext)
  return (
    <LatexDefaultsContext value={() => ({ parentheses: props.parentheses ?? outer().parentheses })}>
      {props.children}
    </LatexDefaultsContext>
  )
}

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
  const defaults = useContext(LatexDefaultsContext)
  const html = createMemo(() => {
    if (!props.value) return ''
    const value = defaults().parentheses
      ? props.value.replace(/\\(begin|end)\{bmatrix\}/g, '\\$1{pmatrix}')
      : props.value
    return renderLatex(value, props.displayMode)
  })
  // A span even in display mode, where KaTeX's own span is a block:
  // a displayed formula may sit in a paragraph, where the HTML parser would move a div out.
  return (
    <Loading>
      {/* eslint-disable-next-line solid/no-innerhtml -- the HTML is KaTeX's rendering of the page's own LaTeX. */}
      <span class={props.class} innerHTML={html()} />
    </Loading>
  )
}
