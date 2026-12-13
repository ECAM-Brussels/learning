import type { IconDefinition } from '@fortawesome/fontawesome-common-types'
import { cn } from './classes'

type FaProps = {
  class?: string
  icon: IconDefinition
}

export function Fa(props: FaProps) {
  const i = () => props.icon.icon
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${i()[0]} ${i()[1]}`}
      fill="currentColor"
      class={cn('inline', props.class)}
      height="1em"
    >
      <path d={i()[4] as string} />
    </svg>
  )
}
