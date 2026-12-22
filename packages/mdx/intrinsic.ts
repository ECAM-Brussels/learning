import { dynamic } from '@solidjs/web'
import type { Component } from 'solid-js'

const components = new Map<string, Component>()

/**
 * The tags a compiled page renders, `{ p: "p" }`, as components: MDX renders each as `<_components.p>`,
 * which Solid calls, and it can't call a tag's name. The page's components (`useMDXComponents`) replace them.
 */
export function intrinsic(tags: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(tags).map(([name, tag]) => {
      let component = components.get(tag)
      if (!component) components.set(tag, (component = dynamic(() => tag) as Component))
      return [name, component]
    }),
  )
}
