import type { JSX } from '@solidjs/web'
import { createContext, useContext, type Component, type ParentComponent } from 'solid-js'

export { intrinsic } from './intrinsic'

type LowercaseKey = `${Lowercase<string>}${string}`
export type Components = Partial<
  {
    a: ParentComponent<{ href?: string }>
    div: ParentComponent<{ 'data-type'?: string; 'data-label'?: string; class?: string }>
    Code: Component<{
      lang: 'python' | 'javascript' | 'typescript' | 'jsx' | 'tsx'
      children: string
      run?: boolean
      math?: boolean
      /** A fence with `framework="solid"` or `"react"` runs its component, `root="…"` or `App`. */
      framework?: 'solid' | 'react'
      root?: string
    }>
    Highlight: Component<{
      lang?: string
      code: string
    }>
    /** An `mdx playground` block: an editor of MDX beside the page it writes. */
    Playground: Component<{ code: string }>
    /** A formula KaTeX rendered as the page was built. */
    Formula: Component<{ html: string }>
    Steps: Component<{
      children: JSX.Element[]
    }>
    /** What a `:::::deck` block is made of (see deck.ts). */
    Deck: Component<{ children?: JSX.Element }>
  } & Partial<Record<LowercaseKey, ParentComponent>>
>

/** Whether an address of the site leads to a file rather than a page, whose addresses have no extension. */
const isFile = (href?: string) =>
  !!href && !/^[a-z]+:|^\/\//i.test(href) && /\.\w+$/.test(href.split(/[?#]/, 1)[0]!)

export const MDXContext = createContext<Components>({
  // An external link opens in a new tab. An internal one has no target, which the router would leave to the browser,
  // and the browser would load the whole site again, unless it leads to a file, such as a PDF,
  // which only the browser can open: `rel="external"` tells the router so.
  a: (props) => (
    <a
      {...props}
      target={props.href?.startsWith('http') ? '_blank' : undefined}
      {...(isFile(props.href) && { rel: 'external' })}
    />
  ),
})

export const MDXProvider: ParentComponent<{ components: Components }> = (props) => {
  const context = useContext(MDXContext)
  return <MDXContext value={{ ...context, ...props.components }}>{props.children}</MDXContext>
}

export const useMDXComponents = (components: Components) => {
  const context = useContext(MDXContext)
  return { ...context, ...components }
}
