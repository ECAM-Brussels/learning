import { dynamic, type JSX } from '@solidjs/web'
import { createMemo, onSettled, useContext } from 'solid-js'
import { TOCContext } from './Page'

export function Heading(props: { children: JSX.Element; level: 1 | 2 | 3 | 4 | 5 | 6 }) {
  const toc = useContext(TOCContext)
  let element!: HTMLHeadingElement
  const index = createMemo(
    () => toc?.entries().findIndex((entry) => entry.element === element) ?? -1,
  )

  onSettled(() => toc?.register({ title: () => props.children, level: props.level, element }))

  const HeadingTag = dynamic(() => `h${props.level}`)

  return (
    <HeadingTag
      ref={element}
      class={[
        'scroll-mt-4 font-display font-semibold text-balance print:break-after-avoid',
        {
          'mt-14 mb-6 text-cyan-900': props.level === 1,
          'mt-12 mb-4 text-cyan-800 [h1+&]:mt-6': props.level === 2,
          'mt-8 mb-3 text-cyan-700 [h2+&]:mt-4': props.level === 3,
        },
      ]}
      id={index() === -1 ? undefined : String(index())}
    >
      {props.children}
    </HeadingTag>
  )
}
