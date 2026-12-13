import type { EnvironmentType } from '@learning/mdx/syntax'
import type { JSX } from '@solidjs/web'
import { Show, type ComponentProps } from 'solid-js'
import { useLang, type Lang } from './Meta'
import { tw } from './classes'

const config = {
  definition: { label: { fr: 'Définition', en: 'Definition' }, class: tw`bg-sky-100 text-sky-900` },
  example: { label: { fr: 'Exemple', en: 'Example' }, class: tw`bg-sky-100 text-sky-900` },
  remark: { label: { fr: 'Remarque', en: 'Remark' }, class: tw`bg-amber-100 text-amber-900` },
  exercise: { label: { fr: 'Exercice', en: 'Exercise' }, class: tw`bg-green-100 text-green-900` },
  question: { label: { fr: 'Question', en: 'Question' }, class: tw`bg-blue-100 text-blue-900` },
  info: { label: { fr: 'Info', en: 'Info' }, class: tw`bg-gray-100 text-gray-900` },
  proposition: {
    label: { fr: 'Proposition', en: 'Proposition' },
    class: tw`bg-violet-100 text-violet-900`,
  },
  // Every box a directive may name (`packages/mdx/syntax.js`, which ESLint checks pages against).
} as const satisfies Record<EnvironmentType, { label: Record<Lang, string>; class: string }>

/**
 * A box headed by its kind, such as « Exemple » or « Définition », and its title if given.
 * In MDX, the directives write them: `:::example[Un titre]`, then the content, then `:::`.
 */
export function Environment(props: {
  children?: JSX.Element
  title?: JSX.Element
  type: EnvironmentType
}) {
  const lang = useLang()
  return (
    <div class="mx-8 my-4 rounded-lg border border-gray-200 shadow-sm print:break-inside-avoid">
      <h3 class={['not-prose rounded-t-lg px-4 py-1 font-semibold', config[props.type].class]}>
        {config[props.type].label[lang()]}
        <Show when={props.title}>{(title) => <span class="font-light"> ({title()})</span>}</Show>
      </h3>
      <div class="my-4 px-4 py-2">{props.children}</div>
    </div>
  )
}

function makeEnvironment(type: EnvironmentType) {
  return (props: Omit<ComponentProps<typeof Environment>, 'type'>) => (
    <Environment type={type} {...props} />
  )
}

/**
 * A definition, in a box. In MDX: `:::definition[Fonction continue]`, the definition, then `:::`.
 *
 * @example
 * <Definition title="Fonction continue">Une fonction est continue si…</Definition>
 */
export const Definition = makeEnvironment('definition')
/** An example, in a box. In MDX: `:::example[Un titre]`, the example, then `:::`. */
export const Example = makeEnvironment('example')
/** An exercise, in a box. In MDX: `:::exercise[Un titre]`, the exercise, then `:::`. */
export const Exercise = makeEnvironment('exercise')
/** A remark, in a box. In MDX: `:::remark`, the remark, then `:::`. */
export const Remark = makeEnvironment('remark')
/** A question to the reader, in a box. In MDX: `:::question`, the question, then `:::`. */
export const Question = makeEnvironment('question')
/** Information, such as a tip, in a box. In MDX: `:::info[Un titre]`, the text, then `:::`. */
export const Info = makeEnvironment('info')
/** A proposition, in a box. In MDX: `:::proposition[Un titre]`, the statement, then `:::`. */
export const Proposition = makeEnvironment('proposition')
