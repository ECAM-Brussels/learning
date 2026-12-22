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
      // Static: a dynamic source creates a memo, which takes a hydration key, and the server creates this one
      // once for all its requests, but the browser at each load: they would number the page's elements differently.
      if (!component)
        components.set(tag, (component = dynamic(() => tag, { static: true }) as Component))
      return [name, component]
    }),
  )
}
