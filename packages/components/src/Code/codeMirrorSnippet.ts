/**
 * A snippet as Monaco and VS Code write it, for CodeMirror's `snippet`:
 * a place without text is `$1` there and `${1}` here, and `\$` is a dollar.
 * CodeMirror reads `\{` as a brace: a backslash before one, as LaTeX writes a set, is doubled.
 */
export const toCodeMirrorSnippet = (snippet: string) =>
  snippet.replace(
    /\\\\(?=[{}])|\\(?=\{)|\\([\\$}])|\$(\d+)/g,
    (_, escaped?: string, place?: string) => {
      if (place !== undefined) return `\${${place}}`
      return escaped ?? '\\\\'
    },
  )
