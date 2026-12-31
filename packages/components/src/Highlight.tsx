import type { JSX } from '@solidjs/web'
import { dedent } from 'es-toolkit/string'
import { createMemo, For, Loading } from 'solid-js'
import { cn } from './classes'
import { CODE_PADDING, codeFrame, highlightedLine, LINE_NUMBERS, readOnlyFrame } from './Code/frame'

import type { Token } from './Code/highlighter'

export type CodeLinesProps = {
  code: string
  lang?: string | undefined
  /** The lines to highlight, counted from 1, or from the end when negative. */
  highlight?: number[] | undefined
  /** Goes on below a line longer than the box, as the editor of a page does, rather than scrolls. */
  wrap?: boolean | undefined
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
      // The server serializes the tokens, so that the browser loads Shiki only for code it renders itself,
      // such as an exercise's, or code that changes. Hydrating runs this up to its first await, to see what it reads,
      // then takes the server's tokens: the import waits behind one, or hydrating would load Shiki for nothing.
      await Promise.resolve()
      const { highlightCode } = await import('./Code/highlighter')
      return highlightCode(code, lang)
    },
    // The server sends the coloured lines once they are ready, rather than uncoloured ones and then a copy.
    { name: 'tokens', deferStream: true },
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
            class={cn(
              'block min-h-lh pr-4',
              highlighted().has(index() + 1) && highlightedLine,
              // Its number beside its first line: those of the column on the left are all one line apart.
              props.wrap &&
                'relative wrap-break-word whitespace-pre-wrap before:absolute before:right-full before:mr-4 before:text-[#1b1f234d] before:content-[attr(data-line)]',
            )}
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
        class={[
          'shrink-0 text-right text-[#1b1f234d] select-none',
          // It only keeps its width.
          { 'invisible h-0': props.wrap },
        ]}
        style={{
          'min-width': `${LINE_NUMBERS.minDigits}ch`,
          'margin-right': `${LINE_NUMBERS.gap}px`,
        }}
      >
        <For each={plain()}>{(_, index) => <div>{index() + 1}</div>}</For>
      </div>
      <pre
        class={[
          'min-w-0 grow font-[inherit] text-[length:inherit] leading-[inherit] text-[#24292e]',
          // The site's style scrolls every `pre`, which would cut the numbers drawn on its left.
          props.wrap ? 'overflow-visible' : 'overflow-x-auto',
        ]}
      >
        <Loading fallback={lines(plain())}>{lines(tokens())}</Loading>
      </pre>
    </div>
  )
}

/** Code to read, highlighted as an editor shows it. */
export function Highlight(props: CodeLinesProps & { class?: string }) {
  return (
    <div data-code class={cn(codeFrame, readOnlyFrame, 'my-5', props.class)}>
      <CodeLines code={props.code} lang={props.lang} highlight={props.highlight} />
    </div>
  )
}

export function hl(lang: string) {
  return (strings: TemplateStringsArray, ...values: (string | number)[]) => {
    const code = createMemo(() =>
      dedent(strings.reduce((acc, str, i) => acc + str + String(values[i] ?? ''), '')),
    )
    return <Highlight code={code()} lang={lang} />
  }
}
