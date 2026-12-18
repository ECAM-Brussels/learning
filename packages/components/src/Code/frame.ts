import { tw } from '../classes'

/**
 * The box of a piece of code, highlighted or in an editor, which sets its font:
 * the editor reads its size from it, so that a deck's larger code applies to both.
 * The space before the line numbers is the box's too, since Monaco has no option for it.
 */
export const codeFrame = tw`not-prose rounded-md border border-slate-200 bg-white pl-3 font-mono text-sm/normal shadow-sm print:break-inside-avoid`

/** The background of the lines a block of code highlights (`highlight="2"`). */
export const highlightedLine = tw`bg-sky-100/50`

/** Pixels above and below the code, in both the highlighted code and the editor. */
export const CODE_PADDING = 12

/** The digits line numbers take at least, and the pixels between them and the code. */
export const LINE_NUMBERS = { minDigits: 2, gap: 16 }
