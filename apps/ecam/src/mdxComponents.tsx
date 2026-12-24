import { Boundary, Code, Deck, Environment, Formula, Highlight, Steps } from '@learning/components'
import type { Components } from '@learning/mdx'
import { environments } from '@learning/mdx/directives'
import { clientOnly } from '@solidjs/web'
import { Show } from 'solid-js'
import { paths } from './router'

// Monaco and the page it writes need a browser: the server shows the example's code.
const PlaygroundExample = clientOnly(() => import('@learning/playground/Example'), { lazy: true })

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
  table: (attrs) => <table class="mx-auto sm:max-w-4/5" {...attrs} />,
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
  Formula,
  Deck,
  Playground: (attrs) => (
    <PlaygroundExample
      code={attrs.code}
      playground={paths.playground()}
      fallback={
        <Boundary>
          <Highlight lang="jsx" code={attrs.code} />
        </Boundary>
      }
    />
  ),
  Steps: (attrs) => (
    <Boundary>
      <Steps {...attrs} />
    </Boundary>
  ),
}
