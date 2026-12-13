import { coachNames } from '@learning/mdx/coaches'
import { useLocation } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import type { ParentComponent } from 'solid-js'
import { useCoach } from './Meta'
import { cn } from './classes'

type HairStyle = 'short' | 'long' | 'bob' | 'bun' | 'curly' | 'afro' | 'shaved'

type Face = {
  skin: string
  /** The nose's line, a shade darker than the skin. */
  shade: string
  lips: string
  hair: string
  hairStyle: HairStyle
  beard?: string
  glasses?: boolean
  sweater: string
}

/**
 * The coaches, one of whom guides each page.
 * As many women as men, of every skin tone, with and without glasses:
 * keep this balance when adding one.
 */
export const coaches = {
  amina: {
    skin: '#6b4228',
    shade: '#4a2c19',
    lips: '#3d2015',
    hair: '#1c1410',
    hairStyle: 'afro',
    glasses: true,
    sweater: '#0f766e',
  },
  thomas: {
    skin: '#e9b996',
    shade: '#c98f6b',
    lips: '#f3d3bd',
    hair: '#6f4325',
    hairStyle: 'short',
    beard: '#5a361d',
    sweater: '#3f5866',
  },
  lea: {
    skin: '#f3d2b8',
    shade: '#d9a585',
    lips: '#c0675d',
    hair: '#9a4a2a',
    hairStyle: 'long',
    sweater: '#7c3aed',
  },
  karim: {
    skin: '#b97a50',
    shade: '#8f5c38',
    lips: '#e0b49a',
    hair: '#1f1611',
    hairStyle: 'curly',
    beard: '#1f1611',
    sweater: '#b45309',
  },
  mei: {
    skin: '#f0cfa5',
    shade: '#d2a77a',
    lips: '#c0675d',
    hair: '#1f1a17',
    hairStyle: 'bob',
    sweater: '#be123c',
  },
  kofi: {
    skin: '#5c3920',
    shade: '#3f2714',
    lips: '#38200f',
    hair: '#1a1210',
    hairStyle: 'shaved',
    glasses: true,
    sweater: '#15803d',
  },
  ines: {
    skin: '#c48b5f',
    shade: '#9b6a44',
    lips: '#8e4a3a',
    hair: '#a8a29e',
    hairStyle: 'bun',
    glasses: true,
    sweater: '#1e40af',
  },
  marc: {
    skin: '#f0c9ae',
    shade: '#d1a184',
    lips: '#b8675c',
    hair: '#b5b0aa',
    hairStyle: 'short',
    sweater: '#475569',
  },
} satisfies Record<CoachName, Face>

/** Named in `coachNames`, which a page's frontmatter is checked against. */
export type CoachName = (typeof coachNames)[number]

/**
 * The coach of a page, drawn from its address:
 * the same on every visit, on the server as in the browser, and different from one page to the next.
 */
function coachOfPage(pathname: string): CoachName {
  let end = pathname.length
  while (end > 0 && pathname[end - 1] === '/') end--
  let hash = 0
  for (const char of pathname.slice(0, end)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return coachNames[hash % coachNames.length] ?? 'amina'
}

/**
 * A message from the coach in a step's feedback, as a chat bubble on the right,
 * so that a remediation reads as a conversation:
 * the coach's messages on one side, the student's answers in the exercises in between.
 *
 * Each page has its own coach, drawn from its address among `coaches`,
 * unless `coach` names one: in this message, in the page's frontmatter, or in a `_layout`'s `<Meta>`.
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
export const Coach: ParentComponent<{ coach?: CoachName; class?: string }> = (props) => {
  const pageCoach = useCoach()
  const location = useLocation()
  const name = () => props.coach ?? pageCoach() ?? coachOfPage(location.pathname)
  return (
    <div class={cn('my-3 flex items-end justify-end gap-2', props.class)}>
      <div class="max-w-[80%] rounded-2xl rounded-br-sm bg-emerald-50 px-4 py-2 text-slate-800 shadow-sm ring-1 ring-emerald-100 [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&>p]:my-1">
        {props.children}
      </div>
      <CoachFace coach={name()} />
    </div>
  )
}

/** Hair behind the head, drawn before it. */
const backHair: Partial<Record<HairStyle, (color: string) => JSX.Element>> = {
  long: (color) => (
    <path
      d="M17.5 30 C15 13 25 7.5 32 7.5 C39 7.5 49 13 46.5 30 C46.5 37 48 42 49.5 47 C45 50 40.5 49 38.5 46 L25.5 46 C23.5 49 19 50 14.5 47 C16 42 17.5 37 17.5 30 Z"
      fill={color}
    />
  ),
  bob: (color) => (
    <path
      d="M17.5 30 C15.5 13 25 8 32 8 C39 8 48.5 13 46.5 30 L47 40 C43.5 42 40.5 41.5 39 39.5 L25 39.5 C23.5 41.5 20.5 42 17 40 Z"
      fill={color}
    />
  ),
  bun: (color) => <circle cx="32" cy="10" r="6" fill={color} />,
  afro: (color) => <ellipse cx="32" cy="24" rx="18.5" ry="16" fill={color} />,
}

/** Hair over the forehead, drawn after the head. */
const frontHair: Record<HairStyle, (color: string) => JSX.Element> = {
  short: (color) => (
    <path
      d="M19 28 C17 15 26 9 34 10 C43 11 47 18 45 28 C43 21 38 18 31 18.5 C25 19 21 22 19 28 Z"
      fill={color}
    />
  ),
  long: (color) => (
    <path
      d="M18.5 31 C16.5 15 26 9.5 33 10 C42 10.5 47.5 17 45.5 31 C44 24 41 20 36 18.5 C31 22 25 23.5 20.5 23 C19.5 25.5 19 28 18.5 31 Z"
      fill={color}
    />
  ),
  bob: (color) => (
    <path
      d="M19 27 C18.5 14 26 9.5 32 9.5 C38 9.5 45.5 14 45 27 C45 25 44.6 23.3 44 22.5 L20 22.5 C19.4 23.3 19 25 19 27 Z"
      fill={color}
    />
  ),
  bun: (color) => (
    <path
      d="M19.5 27 C18.5 15 26 11 32 11 C38 11 45.5 15 44.5 27 C43 20 38 17 32 17 C26 17 21 20 19.5 27 Z"
      fill={color}
    />
  ),
  curly: (color) => (
    <g fill={color}>
      <path d="M19.5 27 C18.5 15 26 11 32 11 C38 11 45.5 15 44.5 27 C43 21 38 18.5 32 18.5 C26 18.5 21 21 19.5 27 Z" />
      <circle cx="21" cy="21.5" r="4.5" />
      <circle cx="24.5" cy="15.5" r="5" />
      <circle cx="30" cy="12.5" r="5" />
      <circle cx="36" cy="12.8" r="5" />
      <circle cx="41" cy="16" r="5" />
      <circle cx="43.5" cy="21.5" r="4.5" />
    </g>
  ),
  afro: (color) => (
    <path
      d="M19.5 26 C19 15 26 11 32 11 C38 11 45 15 44.5 26 C42 20 37 17.5 32 17.5 C27 17.5 22 20 19.5 26 Z"
      fill={color}
    />
  ),
  shaved: (color) => (
    <path
      d="M19.6 26 C19.6 16 25 12.5 32 12.5 C39 12.5 44.4 16 44.4 26 C42 20 37.5 18.5 32 18.5 C26.5 18.5 22 20 19.6 26 Z"
      fill={color}
      fill-opacity="0.6"
    />
  ),
}

/** A coach's face, drawn for the platform. */
export function CoachFace(props: { coach: CoachName; class?: string }) {
  const face = (): Face => coaches[props.coach]
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      class={cn('size-11 shrink-0 rounded-full shadow-sm ring-2 ring-white', props.class)}
    >
      <defs>
        <clipPath id="coach-avatar">
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clip-path="url(#coach-avatar)">
        <rect width="64" height="64" fill="#d1fae5" />
        {/* Sweater and shirt collar */}
        <path d="M6 64 C6 52 17 46 32 46 C47 46 58 52 58 64 Z" fill={face().sweater} />
        <path d="M24 46 L32 53 L27 58 Z M40 46 L32 53 L37 58 Z" fill="#f8fafc" />
        {backHair[face().hairStyle]?.(face().hair)}
        <rect x="27" y="38" width="10" height="10" rx="3" fill={face().skin} />
        {/* Head */}
        <ellipse cx="19.5" cy="31" rx="2.5" ry="3.5" fill={face().skin} />
        <ellipse cx="44.5" cy="31" rx="2.5" ry="3.5" fill={face().skin} />
        <ellipse cx="32" cy="29" rx="12.5" ry="14.5" fill={face().skin} />
        {frontHair[face().hairStyle](face().hair)}
        {face().beard && (
          <path
            d="M19.6 30 C19.6 41 25 46.5 32 46.5 C39 46.5 44.4 41 44.4 30 C42.5 36 39.5 38.5 36 37.5 C34 37 30 37 28 37.5 C24.5 38.5 21.5 36 19.6 30 Z"
            fill={face().beard}
          />
        )}
        <path
          d={face().beard ? 'M29 40.5 Q32 42.5 35 40.5' : 'M28.5 39 Q32 41.8 35.5 39'}
          stroke={face().lips}
          stroke-width="1.5"
          stroke-linecap="round"
          fill="none"
        />
        {/* Eyebrows, eyes with a highlight, nose, glasses */}
        <path
          d="M23.5 25.5 L30 24.8 M34 24.8 L40.5 25.5"
          stroke={face().hairStyle === 'shaved' ? '#1a1210' : face().hair}
          stroke-width="2"
          stroke-linecap="round"
        />
        <circle cx="27" cy="30" r="1.4" fill="#1f2937" />
        <circle cx="37" cy="30" r="1.4" fill="#1f2937" />
        <circle cx="27.5" cy="29.5" r="0.45" fill="#ffffff" />
        <circle cx="37.5" cy="29.5" r="0.45" fill="#ffffff" />
        <path d="M32 31 Q34 34.5 31.5 35" stroke={face().shade} stroke-width="1.2" fill="none" />
        {face().glasses && (
          <g stroke="#334155" stroke-width="1.2" fill="#ffffff" fill-opacity="0.15">
            <rect x="22.5" y="26.5" width="9" height="7" rx="2.5" />
            <rect x="32.5" y="26.5" width="9" height="7" rx="2.5" />
            <path d="M31.5 29.5 L32.5 29.5" />
          </g>
        )}
      </g>
    </svg>
  )
}
