import { Boundary, Code, Deck, Environment, Highlight, Latex, Steps } from '@learning/components'
import type { Components } from '@learning/mdx'
import { environments } from '@learning/mdx/syntax'
import { Show } from 'solid-js'

const findEnvironment = (type?: string) => environments.find((name) => name === type)

/** What MDX pages are rendered with: directives' environments and the components they use without importing. */
export const mdxComponents: Components = {
  div: (attrs) => (
    <Show
      when={findEnvironment(attrs['data-type'])}
      fallback={<div class={attrs.class}>{attrs.children}</div>}
    >
      {(type) => (
        <Environment type={type()} title={attrs['data-label']}>
          {attrs.children}
        </Environment>
      )}
    </Show>
  ),
  table: (attrs) => <table class="mx-auto max-w-4/5" {...attrs} />,
  tr: (attrs) => <tr class="px-2 even:bg-slate-50" {...attrs} />,
  td: (attrs) => <td class="px-2" {...attrs} />,
  th: (attrs) => <th class="px-2" {...attrs} />,
  Code: (attrs) => (
    <Boundary>
      <Code {...attrs} />
    </Boundary>
  ),
  Highlight: (attrs) => (
    <Boundary>
      <Highlight {...attrs} />
    </Boundary>
  ),
  Latex: (attrs) => (
    <Boundary>
      <Latex {...attrs} />
    </Boundary>
  ),
  Deck,
  Steps: (attrs) => (
    <Boundary>
      <Steps {...attrs} />
    </Boundary>
  ),
}
