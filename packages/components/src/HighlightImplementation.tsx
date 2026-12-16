import type { JSX } from '@solidjs/web'
import 'client-only'
import { createMemo, For, Loading } from 'solid-js'
import { cn } from './classes'
import { CODE_PADDING, codeFrame, highlightedLine, LINE_NUMBERS } from './Code/frame'
import { CODE_THEME, loadHighlighter, loadLanguage } from './Code/highlighter'

type Token = { content: string; color?: string | undefined; fontStyle?: number | undefined }

export type CodeLinesProps = {
  code: string
  lang?: string | undefined
  /** The lines to highlight, counted from 1, or from the end when negative. */
  highlight?: number[] | undefined
}

/** A token's colour and Shiki's font style: 1 italic, 2 bold, 4 underlined, 8 struck through. */
function styleToken({ color, fontStyle = 0 }: Token): JSX.CSSProperties {
  const lines = [fontStyle & 4 && 'underline', fontStyle & 8 && 'line-through'].filter(Boolean)
  return {
    color,
    'font-style': fontStyle & 1 ? 'italic' : undefined,
    'font-weight': fontStyle & 2 ? 'bold' : undefined,
    'text-decoration': lines.length > 0 ? lines.join(' ') : undefined,
  }
}

/**
 * Code as an editor shows it, without the editor: numbered lines, coloured as Monaco colours them.
 * Until its grammar has loaded, the same lines show without colour, so that nothing moves.
 */
export function CodeLines(props: CodeLinesProps) {
  const plain = () => props.code.split('\n').map((line): Token[] => [{ content: line }])
  const tokens = createMemo(
    async () => {
      const code = props.code
      const lang = props.lang ?? 'text'
      const name = await loadLanguage(lang)
      const shiki = await loadHighlighter()
      return shiki.codeToTokens(code, { lang: name, theme: CODE_THEME }).tokens
    },
    { name: 'tokens' },
  )
  const highlighted = createMemo(
    () => {
      const count = props.code.split('\n').length
      return new Set((props.highlight ?? []).map((line) => (line >= 0 ? line : count + 1 + line)))
    },
    { name: 'highlighted-lines' },
  )
  const lines = (tokens: Token[][]) => (
    <code class="inline-block min-w-full">
      <For each={tokens}>
        {(line, index) => (
          <span
            data-line={index() + 1}
            class={cn('block min-h-lh pr-4', highlighted().has(index() + 1) && highlightedLine)}
          >
            <For each={line}>
              {(token) => <span style={styleToken(token)}>{token.content}</span>}
            </For>
          </span>
        )}
      </For>
    </code>
  )
  return (
    <div class="flex" style={{ 'padding-block': `${CODE_PADDING}px` }}>
      <div
        aria-hidden="true"
        class="shrink-0 text-right text-[#1b1f234d] select-none"
        style={{
          'min-width': `${LINE_NUMBERS.minDigits}ch`,
          'margin-right': `${LINE_NUMBERS.gap}px`,
        }}
      >
        <For each={plain()}>{(_, index) => <div>{index() + 1}</div>}</For>
      </div>
      <pre class="min-w-0 grow overflow-x-auto font-[inherit] text-[length:inherit] leading-[inherit] text-[#24292e]">
        <Loading fallback={lines(plain())}>{lines(tokens())}</Loading>
      </pre>
    </div>
  )
}

/** Code to read, highlighted as an editor shows it. */
export default function Highlight(props: CodeLinesProps & { class?: string }) {
  return (
    <div data-code class={cn(codeFrame, 'my-4', props.class)}>
      <CodeLines code={props.code} lang={props.lang} highlight={props.highlight} />
    </div>
  )
}
