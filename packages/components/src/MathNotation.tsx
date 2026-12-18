import type { JSX } from '@solidjs/web'
import { createContext, useContext } from 'solid-js'

/** How a course writes the mathematics the platform writes for it, such as an exercise's vectors. */
export type MathNotationOptions = {
  /** The delimiters of vectors and matrices: `bmatrix` by default, or `pmatrix`. */
  matrixDelimiters?: 'brackets' | 'parentheses'
}

const MathNotationContext = createContext<() => MathNotationOptions>(() => ({}))

/**
 * Sets the notation of the formulas `tex` writes from values inside it, as a course's `_layout.tsx` does.
 * LaTeX written by hand keeps its own delimiters.
 *
 * @example
 * <MathNotation matrixDelimiters="parentheses">{props.children}</MathNotation>
 */
export function MathNotation(props: MathNotationOptions & { children: JSX.Element }) {
  const outer = useContext(MathNotationContext)
  return (
    <MathNotationContext
      value={() => ({ matrixDelimiters: props.matrixDelimiters ?? outer().matrixDelimiters })}
    >
      {props.children}
    </MathNotationContext>
  )
}

export function useMathNotation(): () => MathNotationOptions {
  return useContext(MathNotationContext)
}
