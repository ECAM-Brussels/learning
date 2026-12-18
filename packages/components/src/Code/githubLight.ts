import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import { CODE_PADDING, LINE_NUMBERS } from './frame'

/**
 * Shiki's GitHub Light for CodeMirror, which can't use Shiki's grammars:
 * its own colour the same kinds of words, so that phones show code as Monaco and the highlighted code do.
 */
const colours = HighlightStyle.define([
  { tag: tags.comment, color: '#6a737d' },
  { tag: [tags.keyword, tags.operator, tags.modifier, tags.self], color: '#d73a49' },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: '#032f62' },
  {
    tag: [tags.number, tags.bool, tags.null, tags.atom, tags.standard(tags.variableName)],
    color: '#005cc5',
  },
  {
    tag: [
      tags.function(tags.variableName),
      tags.function(tags.propertyName),
      tags.definition(tags.function(tags.variableName)),
      tags.className,
      tags.typeName,
      tags.attributeName,
    ],
    color: '#6f42c1',
  },
  { tag: tags.tagName, color: '#22863a' },
  { tag: tags.invalid, color: '#b31d28' },
])

const frame = EditorView.theme({
  '&': { color: '#24292e', backgroundColor: 'var(--code-background)', fontSize: 'inherit' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'inherit', lineHeight: 'inherit' },
  '.cm-content': { padding: `${CODE_PADDING}px 0` },
  '.cm-gutters': { backgroundColor: 'var(--code-background)', color: '#1b1f234d', border: 'none' },
  // Laid out as the highlighted code: the line numbers, then the code, without folding arrows between them
  // (important: basicSetup's gutter styles win over this theme's otherwise).
  '.cm-gutters .cm-gutter.cm-foldGutter': { display: 'none !important' },
  '.cm-lineNumbers .cm-gutterElement': {
    minWidth: `calc(${LINE_NUMBERS.minDigits}ch + ${LINE_NUMBERS.gap}px)`,
    padding: `0 ${LINE_NUMBERS.gap}px 0 0`,
    textAlign: 'right',
  },
  '.cm-line': { padding: '0' },
})

export const githubLight = [frame, syntaxHighlighting(colours)]
