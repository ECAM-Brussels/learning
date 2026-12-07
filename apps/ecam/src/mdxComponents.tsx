import {
  Boundary,
  Code,
  Deck,
  Definition,
  Example,
  Exercise,
  Highlight,
  Info,
  Latex,
  Question,
  Remark,
  Steps,
} from '@learning/components'
import type { Components } from '@learning/mdx'
import { Match, Switch } from 'solid-js'

/** What MDX pages are rendered with: directives' environments and the components they use without importing. */
export const mdxComponents: Components = {
  div: (attrs) => (
    <Switch fallback={<div>{attrs.children}</div>}>
      <Match when={attrs['data-type'] === 'definition'}>
        <Definition {...attrs} title={attrs['data-label']} />
      </Match>
      <Match when={attrs['data-type'] === 'example'}>
        <Example {...attrs} title={attrs['data-label']} />
      </Match>
      <Match when={attrs['data-type'] === 'exercise'}>
        <Exercise {...attrs} title={attrs['data-label']} />
      </Match>
      <Match when={attrs['data-type'] === 'info'}>
        <Info {...attrs} title={attrs['data-label']} />
      </Match>
      <Match when={attrs['data-type'] === 'question'}>
        <Question {...attrs} title={attrs['data-label']} />
      </Match>
      <Match when={attrs['data-type'] === 'remark'}>
        <Remark {...attrs} title={attrs['data-label']} />
      </Match>
    </Switch>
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
