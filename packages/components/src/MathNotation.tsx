import type { JSX } from '@solidjs/web'
import { createContext, Show, useContext } from 'solid-js'
import { tw } from './classes'

/** How a course writes the mathematics the platform writes for it, such as an exercise's vectors. */
export type MathNotationOptions = {
  /** The delimiters of vectors and matrices: `bmatrix` by default, or `pmatrix`. */
  matrixDelimiters?: 'brackets' | 'parentheses'
  /** How a vector, `\vec{x}`, is drawn: under an arrow by default, or in bold. */
  vectors?: 'arrow' | 'bold'
}

/** The form of `\vec` that the formulas inside show: KaTeX draws both (`packages/mdx/katex.ts`). */
const vectorClasses = {
  arrow: tw`contents [--vec-arrow:inline] [--vec-bold:none]`,
  bold: tw`contents [--vec-arrow:none] [--vec-bold:inline]`,
}

const MathNotationContext = createContext<() => MathNotationOptions>(() => ({}))

/**
 * Sets the notation of the formulas inside it, as a course's `_layout.tsx` does:
 * the delimiters of those `tex` writes from values, where LaTeX written by hand keeps its own,
 * and how every `\vec{x}` is drawn, in a page's formulas, its exercises and its figures.
 * What leaves the page for a `Portal` takes the notation with it in a `<MathNotation>` of its own, without props.
 *
 * @example
 * <MathNotation matrixDelimiters="parentheses" vectors="bold">{props.children}</MathNotation>
 */
export function MathNotation(props: MathNotationOptions & { children: JSX.Element }) {
  const outer = useContext(MathNotationContext)
  const vectors = () => props.vectors ?? outer().vectors
  return (
    <MathNotationContext
      value={() => ({
        matrixDelimiters: props.matrixDelimiters ?? outer().matrixDelimiters,
        vectors: vectors(),
      })}
    >
      <Show when={vectors()} fallback={props.children}>
        {(chosen) => <div class={vectorClasses[chosen()]}>{props.children}</div>}
      </Show>
    </MathNotationContext>
  )
}

export function useMathNotation(): () => MathNotationOptions {
  return useContext(MathNotationContext)
}
