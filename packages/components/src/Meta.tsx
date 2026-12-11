import type { SkillId } from '@learning/skills'
import { Title } from '@solidjs/meta'
import { useLocation, type PathEnd } from '@solidjs/router'
import { type JSX } from '@solidjs/web'
import {
  createContext,
  createMemo,
  createStore,
  merge,
  onSettled,
  Show,
  untrack,
  useContext,
} from 'solid-js'
import type { CoachName } from './Coach'

export type Lang = 'fr' | 'en'

type Crumb = { href: PathEnd | string; title?: string; toc: boolean }

type Meta = {
  /**
   * The page's title, shown in the browser tab and the breadcrumbs, and on a presentation's title slide.
   * A level without one, such as a course's home page, adds no breadcrumb and takes the title of the level around it.
   */
  title?: string
  /** The current page if omitted. */
  href?: PathEnd | string
  /** Put before the title in the browser tab; inherited by the levels inside. */
  prefix?: string
  /** Inherited by the levels inside; French if no level sets it. */
  lang?: Lang
  /**
   * Who may draw on the decks inside that list none themselves, emails separated by commas or spaces;
   * inherited by the levels inside.
   * The server reads them from the source of the page or layout, so write them as a plain string.
   */
  teachers?: string
  /**
   * The coach of the remediations, one of `coaches`, inherited by the levels inside:
   * each page draws its own from its address if no level names one.
   */
  coach?: CoachName
  /** Whether `Page` shows the table of contents; inherited by the levels inside, shown if no level sets it. */
  toc?: boolean
  /** Whether the reader may see the page, such as a test before its date: everyone if omitted. */
  authorized?: () => boolean | Promise<boolean>
  /**
   * When the page is published, as text such as `'2026-11-24 07:00'`:
   * before then, only readers who may see unreleased pages see it,
   * and its exercises don't count in students' progress.
   */
  release?: Date | string
  /** Whether the reader may see pages before their `release`; inherited by the levels inside. */
  canSeeUnreleased?: () => boolean | Promise<boolean>
  /** Shown with the title on a presentation's title slide, like the next three. */
  subtitle?: string
  author?: string
  institute?: string
  date?: string
}

/** A sequence of exercises, or an exercise outside any sequence, as a page renders it. */
export type RecordedSequence = {
  id: string
  /**
   * How many exercises a sequence written in advance holds, once they are rendered; 1 for a generated one.
   * Undefined until then, so that a recorder knows to wait.
   */
  exercises?: number
  /** Made one exercise at a time with `next`, with no end. */
  generated?: boolean
  /** When it opens, such as an exam's start, if later than the page. */
  release?: string
}

/**
 * Collects what a page renders: each level's title and release, and its exercises.
 * Only the test that lists every page's exercises (`apps/ecam/pages.test.tsx`) provides one.
 */
export const PageRecorder = createContext<{
  meta: (level: number, meta: { title: string; release?: string }) => void
  sequence: (sequence: RecordedSequence) => void
  /** An exercise of a sequence, or outside any, and the skill it practises if it needs no CAS to find it. */
  step?: (step: { sequenceId: string; position: number; skill?: SkillId }) => void
  /** The skills that a series of random questions can practise. */
  practice?: (practice: { sequenceId: string; skills: SkillId[] }) => void
} | null>(null)

const MetaContext = createContext<{
  level: number
  // Shared by every level: BreadCrumbs is usually rendered above the levels it shows.
  crumbs: Crumb[]
  setCrumbs: (update: (crumbs: Crumb[]) => void) => void
  title: () => string
  prefix: () => string | undefined
  lang: () => Lang
  teachers: () => string | undefined
  coach: () => CoachName | undefined
  toc: () => boolean
  canSeeUnreleased: () => Meta['canSeeUnreleased']
  meta: Meta
} | null>(null)

const unauthorized = {
  fr: "Vous n'avez pas l'autorisation de voir cette page",
  en: 'You are not allowed to see this page',
} satisfies Record<Lang, string>

/** Nested levels inherit the prefix and language, and the browser tab shows the innermost title. */
export function Meta(props: Meta & { children: JSX.Element }) {
  const parent = useContext(MetaContext)
  const level = parent ? parent.level + 1 : 0
  const [crumbs, setCrumbs] = parent ? [parent.crumbs, parent.setCrumbs] : createStore<Crumb[]>([])
  const location = useLocation()
  const title = () => props.title ?? parent?.title() ?? ''
  const prefix = () => props.prefix ?? parent?.prefix()
  const lang = () => props.lang ?? parent?.lang() ?? 'fr'
  const teachers = () => props.teachers ?? parent?.teachers()
  const coach = () => props.coach ?? parent?.coach()
  const toc = () => props.toc ?? parent?.toc() ?? true
  const canSeeUnreleased = () => props.canSeeUnreleased ?? parent?.canSeeUnreleased()
  const authorized = createMemo(
    () => {
      const own = props.authorized?.() ?? true
      const early = props.release !== undefined && new Date() < new Date(props.release)
      const allowed = early ? (canSeeUnreleased()?.() ?? false) : true
      // Not `instanceof Promise`: while a page hydrates, Solid replaces the global `Promise` to trace async memos.
      if (isPromise(own) || isPromise(allowed)) {
        return Promise.all([own, allowed]).then(([own, allowed]) => own && allowed)
      }
      return own && allowed
    },
    { name: 'meta-authorized' },
  )
  untrack(() =>
    useContext(PageRecorder)?.meta(level, {
      title: title(),
      release: props.release === undefined ? undefined : new Date(props.release).toISOString(),
    }),
  )

  const crumb: Crumb = {
    get href() {
      return props.href ?? location.pathname
    },
    get title() {
      return props.title
    },
    get toc() {
      return toc()
    },
  }
  onSettled(() => {
    setCrumbs((s) => {
      s[level] = crumb
    })
    return () => {
      setCrumbs((s) => {
        s.splice(level, 1)
      })
    }
  })

  const meta = merge(props, {
    get title() {
      return title()
    },
  })

  return (
    <MetaContext
      value={{
        level,
        crumbs,
        setCrumbs,
        title,
        prefix,
        lang,
        teachers,
        coach,
        toc,
        canSeeUnreleased,
        meta,
      }}
    >
      <Title>
        {prefix()} {title()}
      </Title>
      <Show when={authorized()} fallback={<p>{unauthorized[lang()]}</p>}>
        {props.children}
      </Show>
    </MetaContext>
  )
}

/**
 * The page's metadata, exported by default at the top of an MDX page:
 * its title, and what a presentation's title slide shows, such as `author` and `date`.
 *
 * @example
 * import { defineMeta } from '@learning/components'
 *
 * export default defineMeta({
 *   title: 'Les dérivées',
 *   author: 'Prénom Nom',
 *   date: 'Novembre 2026',
 * })
 */
export function defineMeta(meta: Meta) {
  return (props: { children: JSX.Element }) => {
    return <Meta {...meta} {...props} />
  }
}

export function useCrumbs(): readonly Crumb[] {
  return useContext(MetaContext)?.crumbs ?? []
}

/** Whether the innermost level shows a table of contents, even when read above it, as `Page` does. */
export function useShowsTOC(): () => boolean {
  const crumbs = useCrumbs()
  return () => crumbs.at(-1)?.toc ?? true
}

/** The innermost level's metadata, usually the page's. */
export function useMeta(): Meta | undefined {
  return useContext(MetaContext)?.meta
}

export function useLang(): () => Lang {
  const context = useContext(MetaContext)
  return () => context?.lang() ?? 'fr'
}

/** The `teachers` of the innermost level that gives some. */
export function useTeachers(): () => string | undefined {
  const context = useContext(MetaContext)
  return () => context?.teachers()
}

/** The `coach` of the innermost level that names one. */
export function useCoach(): () => CoachName | undefined {
  const context = useContext(MetaContext)
  return () => context?.coach()
}

function isPromise(value: unknown): value is Promise<unknown> {
  return typeof (value as { then?: unknown } | null | undefined)?.then === 'function'
}
