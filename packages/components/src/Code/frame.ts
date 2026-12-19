import { tw } from '../classes'

/**
 * The box of a piece of code, highlighted or in an editor, which sets its font:
 * the editor reads its size from it, so that a deck's larger code applies to both.
 * The space before the line numbers is the box's too, since Monaco has no option for it.
 */
export const codeFrame = tw`not-prose rounded-md border border-slate-200 bg-(--code-background) pl-3 font-mono text-sm/normal print:break-inside-avoid`

/**
 * What tells code to read, flat on grey, from code to edit, a white field that reacts to the pointer and the focus.
 * The editors take `--code-background` too: one already started can become read-only.
 */
export const readOnlyFrame = tw`[--code-background:var(--color-slate-50)]`
export const editableFrame = tw`shadow-sm transition-colors [--code-background:var(--color-white)] focus-within:border-sky-500 focus-within:ring-2 focus-within:ring-sky-100 hover:border-sky-400`

/** The background of the lines a block of code highlights (`highlight="2"`). */
export const highlightedLine = tw`bg-sky-100`

/** Pixels above and below the code, in both the highlighted code and the editor. */
export const CODE_PADDING = 12

/** The digits line numbers take at least, and the pixels between them and the code. */
export const LINE_NUMBERS = { minDigits: 2, gap: 16 }
