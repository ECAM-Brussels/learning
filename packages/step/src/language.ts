/**
 * How an editor edits a `.step` file, in VS Code's form (`language-configuration.json`):
 * VS Code's extension writes it as its file (`packages/vscode/build.ts`), the playground gives it to Monaco,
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
    String.raw`^\s*(step|fragment|exercise|sequence|text|check|prompt|feedback|scaffold|mistake|guide|explain|correct|each|if|else)\b.*$`,
    // A clause whose text or code follows on the lines below it.
    String.raw`^\s*(tell|tell again|hint|description|tip|say|show|ask|grade|data|inputs)\s*$`,
    String.raw`^\s*(initialCode|reference|checker|given|solution)\s*$`,
    // An exercise of a page's sequence, `Calculator` or `LargePlusSmall from Calculator`, its props below it.
    String.raw`^[A-Z][\w.]*(?:\s+from\s+[A-Z][\w.]*)?\s*$`,
  ].map((beforeText) => ({ beforeText, action: { indent: 'indent' as const } })),
} satisfies {
  comments: { lineComment: string; blockComment: [string, string] }
  brackets: [string, string][]
  surroundingPairs: [string, string][]
  [key: string]: unknown
}

/** Whether the line that Enter opens after `line` goes one level deeper. */
export const indentsAfter = (line: string) =>
  stepLanguageConfiguration.onEnterRules.some(({ beforeText }) => new RegExp(beforeText).test(line))
