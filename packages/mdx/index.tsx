import type { JSX } from '@solidjs/web'
import { createContext, useContext, type Component, type ParentComponent } from 'solid-js'

type LowercaseKey = `${Lowercase<string>}${string}`
export type Components = Partial<
  {
    a: ParentComponent<{ href?: string }>
    div: ParentComponent<{ 'data-type'?: string; 'data-label'?: string }>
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
    Latex: Component<{
      value: string
      displayMode?: boolean
    }>
    Steps: Component<{
      children: JSX.Element[]
    }>
    /** What a `:::::deck` block is made of (see deck.ts). */
    Deck: Component<{ children?: JSX.Element }>
  } & Partial<Record<LowercaseKey, ParentComponent>>
>

export const MDXContext = createContext<Components>({
  a: (props) => <a {...props} target={props.href?.startsWith('http') ? '_blank' : '_self'} />,
  blockquote: (props) => <blockquote {...props} />,
  code: (props) => <code {...props} />,
  details: (props) => <details {...props} />,
  div: (props) => <div {...props} />,
  em: (props) => <em {...props} />,
  h1: (props) => <h1 {...props}>{props.children}</h1>,
  h2: (props) => <h2 {...props}>{props.children}</h2>,
  h3: (props) => <h3 {...props}>{props.children}</h3>,
  h4: (props) => <h4 {...props}>{props.children}</h4>,
  h5: (props) => <h5 {...props}>{props.children}</h5>,
  h6: (props) => <h6 {...props}>{props.children}</h6>,
  hr: (props) => <hr {...props} />,
  img: (props) => <img {...props} />,
  label: (props) => <label {...props}>{props.children}</label>,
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
