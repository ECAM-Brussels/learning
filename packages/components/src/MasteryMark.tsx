import type { MasteryState } from '@learning/skills'
import { Show } from 'solid-js'

/** A skill's dot, centred on the origin of an SVG: a ring, half full once started, full with a check once mastered. */
export function MasteryMark(props: { state: MasteryState; color: string; radius?: number }) {
  const r = () => props.radius ?? 6
  return (
    <g data-mastery={props.state}>
      <circle
        r={r()}
        fill={props.state === 'mastered' ? props.color : 'white'}
        stroke={props.color}
        stroke-width="1.75"
      />
      <Show when={props.state === 'started'}>
        <path d={`M 0 ${-r()} A ${r()} ${r()} 0 0 0 0 ${r()} Z`} fill={props.color} />
      </Show>
      <Show when={props.state === 'mastered'}>
        <path
          d="M -3 0.2 L -0.9 2.4 L 3.1 -2"
          transform={`scale(${r() / 6})`}
          fill="none"
          stroke="white"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </Show>
    </g>
  )
}
