import type { JSX } from '@solidjs/web'
import { createContext, useContext, type Component, type ParentComponent } from 'solid-js'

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
  blockquote: (props) => <blockquote {...props} />,
  code: (props) => <code {...props} />,
  details: (props) => <details {...props} />,
  div: (props) => <div {...props} />,
  em: (props) => <em {...props} />,
  h1: (props) => <h1 {...props} />,
  h2: (props) => <h2 {...props} />,
  h3: (props) => <h3 {...props} />,
  h4: (props) => <h4 {...props} />,
  h5: (props) => <h5 {...props} />,
  h6: (props) => <h6 {...props} />,
  hr: (props) => <hr {...props} />,
  img: (props) => <img {...props} />,
  label: (props) => <label {...props} />,
  li: (props) => <li {...props} />,
  ol: (props) => <ol {...props} />,
  p: (props) => <p {...props} />,
  pre: (props) => <pre {...props} />,
  section: (props) => <section {...props} />,
  strong: (props) => <strong {...props} />,
  summary: (props) => <summary {...props} />,
  table: (props) => <table {...props} />,
  tbody: (props) => <tbody {...props} />,
  td: (props) => <td {...props} />,
  tfoot: (props) => <tfoot {...props} />,
  th: (props) => <th {...props} />,
  thead: (props) => <thead {...props} />,
  tr: (props) => <tr {...props} />,
  ul: (props) => <ul {...props} />,
})

export const MDXProvider: ParentComponent<{ components: Components }> = (props) => {
  const context = useContext(MDXContext)
  return <MDXContext value={{ ...context, ...props.components }}>{props.children}</MDXContext>
}

export const useMDXComponents = (components: Components) => {
  const context = useContext(MDXContext)
  return { ...context, ...components }
}
