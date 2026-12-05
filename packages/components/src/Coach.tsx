import type { ParentComponent } from 'solid-js'

/**
 * A message from the coach in a step's feedback, as a chat bubble on the right,
 * so that a remediation reads as a conversation:
 * the coach's messages on one side, the student's answers in the exercises in between.
 *
 * @example
 * feedback: (ctx) => (
 *   <>
 *     <Coach>Pas tout à fait. Commence par factoriser le numérateur :</Coach>
 *     <Factor expr={ctx.data.numerator}>
 *       <Coach>Bien ! Calcule à nouveau la limite.</Coach>
 *       <ctx.Self />
 *     </Factor>
 *   </>
 * )
 */
export const Coach: ParentComponent<{ class?: string }> = (props) => (
  <div class={['my-3 flex items-end justify-end gap-2', props.class]}>
    <div class="max-w-[80%] rounded-2xl rounded-br-sm bg-emerald-50 px-4 py-2 text-slate-800 shadow-sm ring-1 ring-emerald-100 [&>p]:my-1">
      {props.children}
    </div>
    <CoachAvatar />
  </div>
)

const skin = '#e9b996'
const hair = '#6f4325'
const beard = '#5a361d'

/** The coach's face: a bearded teacher with glasses, drawn for the platform. */
function CoachAvatar() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      class="size-11 shrink-0 rounded-full shadow-sm ring-2 ring-white"
    >
      <defs>
        <clipPath id="coach-avatar">
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clip-path="url(#coach-avatar)">
        <rect width="64" height="64" fill="#d1fae5" />
        {/* Sweater and shirt collar */}
        <path d="M6 64 C6 52 17 46 32 46 C47 46 58 52 58 64 Z" fill="#3f5866" />
        <path d="M24 46 L32 53 L27 58 Z M40 46 L32 53 L37 58 Z" fill="#f8fafc" />
        <rect x="27" y="38" width="10" height="10" rx="3" fill={skin} />
        {/* Head */}
        <ellipse cx="19.5" cy="31" rx="2.5" ry="3.5" fill={skin} />
        <ellipse cx="44.5" cy="31" rx="2.5" ry="3.5" fill={skin} />
        <ellipse cx="32" cy="29" rx="12.5" ry="14.5" fill={skin} />
        <path
          d="M19 28 C17 15 26 9 34 10 C43 11 47 18 45 28 C43 21 38 18 31 18.5 C25 19 21 22 19 28 Z"
          fill={hair}
        />
        <path
          d="M19.6 30 C19.6 41 25 46.5 32 46.5 C39 46.5 44.4 41 44.4 30 C42.5 36 39.5 38.5 36 37.5 C34 37 30 37 28 37.5 C24.5 38.5 21.5 36 19.6 30 Z"
          fill={beard}
        />
        <path d="M29 40.5 Q32 42.5 35 40.5" stroke="#f3d3bd" stroke-width="1.4" fill="none" />
        {/* Eyebrows, eyes, nose, glasses */}
        <path
          d="M23.5 25.5 L30 24.8 M34 24.8 L40.5 25.5"
          stroke={hair}
          stroke-width="2"
          stroke-linecap="round"
        />
        <circle cx="27" cy="30" r="1.4" fill="#1f2937" />
        <circle cx="37" cy="30" r="1.4" fill="#1f2937" />
        <path d="M32 31 Q34 34.5 31.5 35" stroke="#c98f6b" stroke-width="1.2" fill="none" />
        <g stroke="#e2e8f0" stroke-width="1.3" fill="#ffffff" fill-opacity="0.2">
          <rect x="22.5" y="26.5" width="9" height="7" rx="2.5" />
          <rect x="32.5" y="26.5" width="9" height="7" rx="2.5" />
          <path d="M31.5 29.5 L32.5 29.5" />
        </g>
      </g>
    </svg>
  )
}
