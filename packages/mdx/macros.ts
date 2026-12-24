/**
 * The macros a formula may use besides LaTeX's, which Compute Engine writes:
 * KaTeX renders them on the site (`katex.ts`), and MathJax in VS Code's hover (`packages/vscode`).
 */
export const macros: Record<string, string> = {
  '\\placeholder': '',
  '\\exponentialE': 'e',
  '\\imaginaryI': 'i',
}
