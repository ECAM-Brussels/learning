import {
  Board,
  Boundary,
  Card,
  Coach,
  Code,
  Deck,
  Environment,
  Fact,
  Facts,
  Figure,
  Formula,
  Geogebra,
  Highlight,
  Steps,
  Video,
  Youtube,
} from '@learning/components'
import { MultipleChoice, Sequence } from '@learning/core'
import type { Components } from '@learning/mdx'
import { environments } from '@learning/mdx/directives'
import type { ProvidedName } from '@learning/mdx/snippets'
import { clientOnly } from '@solidjs/web'
import { lazy, Show } from 'solid-js'
import { paths } from './router'

// Monaco and the page it writes need a browser: the server shows the example's code.
const PlaygroundExample = clientOnly(() => import('@learning/playground/Example'), { lazy: true })

/**
 * The components that pages of every course use, which a page writes without importing them (`providedNames`):
 * `MDXProvidedComponents` (`apps/ecam/mdx.d.ts`) takes their types from here.
 * A component used by a few pages, or that names a topic, such as `Factor`, stays imported.
 * Each is in the bundle of every page, so a heavy one is loaded when a page shows it (`lazy`);
 * one with parts (`Board.Point`, `Figure.Polygon`) can't be, as `lazy` keeps only the component.
 */
export const providedComponents = {
  Sequence,
  MultipleChoice,
  // Its runner, `@learning/repl`, is loaded by the pages that ask Python.
  PythonCode: lazy(() => import('@learning/exercises/python/Code'), { export: 'PythonCode' }),
  // It loads JSXGraph itself, once a board comes near the screen.
  Board,
  Figure,
  Coach,
  Youtube,
  Video,
  Geogebra,
  Card,
  Fact,
  Facts,
} satisfies Record<ProvidedName, unknown>

const findEnvironment = (type?: string) => environments.find((name) => name === type)

/** What MDX pages are rendered with: directives' environments and the components they use without importing. */
export const mdxComponents: Components = {
  ...providedComponents,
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
