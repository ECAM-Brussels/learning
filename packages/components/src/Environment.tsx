import type { IconDefinition } from '@fortawesome/fontawesome-common-types'
import {
  faBook,
  faCircleCheck,
  faCircleExclamation,
  faCircleInfo,
  faCircleQuestion,
  faLightbulb,
  faListOl,
  faPencil,
  faScaleBalanced,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons'
import type { EnvironmentType } from '@learning/mdx/directives'
import type { JSX } from '@solidjs/web'
import { Show, type ComponentProps } from 'solid-js'
import { Fa } from './Fa'
import { useLang, type Lang } from './Meta'
import { tw } from './classes'

const config = {
  definition: {
    label: { fr: 'Définition', en: 'Definition' },
    icon: faBook,
    box: tw`border-sky-700/20 border-l-sky-700/40`,
    heading: tw`bg-sky-50 text-sky-900`,
  },
  example: {
    label: { fr: 'Exemple', en: 'Example' },
    icon: faLightbulb,
    box: tw`border-teal-700/20 border-l-teal-700/40`,
    heading: tw`bg-teal-50 text-teal-900`,
  },
  remark: {
    label: { fr: 'Remarque', en: 'Remark' },
    icon: faCircleExclamation,
    box: tw`border-amber-700/20 border-l-amber-700/40`,
    heading: tw`bg-amber-50 text-amber-900`,
  },
  exercise: {
    label: { fr: 'Exercice', en: 'Exercise' },
    icon: faPencil,
    box: tw`border-blue-700/20 border-l-blue-700/40`,
    heading: tw`bg-blue-50 text-blue-900`,
  },
  question: {
    label: { fr: 'Question', en: 'Question' },
    icon: faCircleQuestion,
    box: tw`border-cyan-700/20 border-l-cyan-700/40`,
    heading: tw`bg-cyan-50 text-cyan-900`,
  },
  info: {
    label: { fr: 'Info', en: 'Info' },
    icon: faCircleInfo,
    box: tw`border-slate-700/20 border-l-slate-700/40`,
    heading: tw`bg-slate-50 text-slate-800`,
  },
  proposition: {
    label: { fr: 'Proposition', en: 'Proposition' },
    icon: faScaleBalanced,
    box: tw`border-violet-700/20 border-l-violet-700/40`,
    heading: tw`bg-violet-50 text-violet-900`,
  },
  method: {
    label: { fr: 'Méthode', en: 'Method' },
    icon: faListOl,
    box: tw`border-indigo-700/20 border-l-indigo-700/40`,
    heading: tw`bg-indigo-50 text-indigo-900`,
  },
  tip: {
    label: { fr: 'Conseil', en: 'Tip' },
    icon: faCircleCheck,
    box: tw`border-emerald-700/20 border-l-emerald-700/40`,
    heading: tw`bg-emerald-50 text-emerald-900`,
  },
  warning: {
    label: { fr: 'Attention', en: 'Warning' },
    icon: faTriangleExclamation,
    box: tw`border-rose-700/20 border-l-rose-700/40`,
    heading: tw`bg-rose-50 text-rose-900`,
  },
  // Every box a directive may name (`packages/mdx/directives.ts`, which ESLint checks pages against).
} as const satisfies Record<
  EnvironmentType,
  { label: Record<Lang, string>; icon: IconDefinition; box: string; heading: string }
>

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
    <div
      data-environment
      class={[
        'my-6 overflow-hidden rounded-lg border border-l-4 bg-white print:break-inside-avoid',
        config[props.type].box,
      ]}
    >
      <h3 class={['not-prose px-4 py-2 font-display font-semibold', config[props.type].heading]}>
        <Fa icon={config[props.type].icon} class="mr-2 -translate-y-px text-sm opacity-70" />
        {config[props.type].label[lang()]}
        <Show when={props.title}>
          {(title) => <span class="font-sans font-light"> ({title()})</span>}
        </Show>
      </h3>
      <div class="p-4 *:first:mt-0 *:last:mb-0 sm:px-5">{props.children}</div>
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
/** A method, the steps of a procedure, in a box. In MDX: `:::method[Un titre]`, the steps, then `:::`. */
export const Method = makeEnvironment('method')
/** Advice, what helps, in a box. In MDX: `:::tip[Un titre]`, the advice, then `:::`. */
export const Tip = makeEnvironment('tip')
/** A warning, what breaks or can't be undone, in a box. In MDX: `:::warning[Un titre]`, the warning, then `:::`. */
export const Warning = makeEnvironment('warning')
/** A proposition, in a box. In MDX: `:::proposition[Un titre]`, the statement, then `:::`. */
export const Proposition = makeEnvironment('proposition')
