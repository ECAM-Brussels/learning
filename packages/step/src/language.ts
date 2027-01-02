/**
 * How an editor edits a `.step` file, in VS Code's form (`language-configuration.json`):
 * VS Code's extension writes it as its file (`packages/vscode/build.ts`), the playground gives it to Monaco and CodeMirror,
 * and both indent a page's `step` block by its `onEnterRules` (`indentsAfter`).
 */
export const stepLanguageConfiguration = {
  comments: { lineComment: '//', blockComment: ['/*', '*/'] },
  brackets: [
    ['{', '}'],
    ['[', ']'],
    ['(', ')'],
  ],
  autoClosingPairs: [
    { open: '{', close: '}' },
    { open: '[', close: ']' },
    { open: '(', close: ')' },
    { open: "'", close: "'", notIn: ['string', 'comment'] },
    { open: '"', close: '"', notIn: ['string'] },
    { open: '`', close: '`', notIn: ['string', 'comment'] },
  ],
  surroundingPairs: [
    ['{', '}'],
    ['[', ']'],
    ['(', ')'],
    ['$', '$'],
    ["'", "'"],
    ['"', '"'],
  ],
  folding: { offSide: true },
  onEnterRules: [
    // A clause that starts a block, whatever follows it on its line.
    String.raw`^\s*(step|fragment|exercise|sequence|text|check|prompt|help|feedback|with|case|mistake|correct|each|if|else)\b.*$`,
    // A clause whose text or code follows on the lines below it.
    String.raw`^\s*(description|tip|question|say|show|ask|grade|data|inputs)\s*$`,
    String.raw`^\s*(initialCode|reference|checker|given|solution|accept|refuse|example)\s*$`,
    // An exercise of a page's sequence, `Calculator`, its props below it.
    String.raw`^[A-Z][\w.]*\s*$`,
  ].map((beforeText) => ({ beforeText, action: { indent: 'indent' as const } })),
} satisfies {
  comments: { lineComment: string; blockComment: [string, string] }
  brackets: [string, string][]
  surroundingPairs: [string, string][]
  [key: string]: unknown
}

/**
 * Whether `+-`, just typed at the end of `before`, a line up to the cursor, stands for `±`, which keyboards lack:
 * after `==` or `!=`, outside formulas and strings, the only place that takes a tolerance (`attempt == expected ± 0.01`).
 */
export const typesPlusMinus = (before: string) =>
  /(?<![=!])[=!]=(?!=)(?:(?!&&|\|\||\b(?:and|or)\b|[?$'"`]).)*\+-$/.test(
    before.replace(/\$[^$]*\$|'[^']*'|"[^"]*"|`[^`]*`/g, 'x'),
  )

/** Whether the line that Enter opens after `line` goes one level deeper. */
export const indentsAfter = (line: string) =>
  stepLanguageConfiguration.onEnterRules.some(({ beforeText }) => new RegExp(beforeText).test(line))
