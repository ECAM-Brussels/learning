import type { PageMeta } from '@learning/mdx/frontmatter'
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

export type Lang = NonNullable<PageMeta['lang']>

type Crumb = { href: PathEnd | string; title?: string; toc: boolean }

type Meta = Omit<PageMeta, 'release'> & {
  /** The current page if omitted. */
  href?: PathEnd | string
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
 * A step's model answer (`solution`), as a page renders it,
 * where `sequencePosition` and `position` place it as its saved answer is placed.
 */
export type RecordedSolution = {
  sequenceId: string
  sequencePosition: number
  position: number
  /** Its grade against the step's data: `null` when it doesn't parse. */
  grade: () => Promise<boolean | null>
  /** The answer to save, once graded right, for what follows it to show. */
  saved: () => Promise<{ data: unknown; state: unknown }>
  /** The wrong answers the step knows, their grade, the mistake to name and the one its feedback names. */
  wrongAnswers: () => Promise<
    {
      mistake: string
      grade: () => Promise<boolean | null>
      named: () => Promise<string | undefined>
    }[]
  >
}

/**
 * Collects what a page renders: each level's title and release, and its exercises.
 * Only the tests that render every page provide one:
 * `apps/ecam/pages.test.tsx`, which lists their exercises, and `apps/ecam/solutions.test.tsx`.
 */
export const PageRecorder = createContext<{
  meta: (level: number, meta: { title: string; release?: string }) => void
  sequence: (sequence: RecordedSequence) => void
  /** An exercise of a sequence, or outside any, and the skill it practises if it needs no CAS to find it. */
  step?: (step: { sequenceId: string; position: number; skill?: SkillId }) => void
  /** The skills that a series of random questions can practise. */
  practice?: (practice: { sequenceId: string; skills: SkillId[] }) => void
  solution?: (solution: RecordedSolution) => void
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
  coach: () => PageMeta['coach']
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
 * The layout an MDX page's frontmatter becomes (`packages/mdx/vite.ts`):
 * its title, and what a presentation's title slide shows, such as `author` and `date`.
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
export function useCoach(): () => PageMeta['coach'] {
  const context = useContext(MetaContext)
  return () => context?.coach()
}

function isPromise(value: unknown): value is Promise<unknown> {
  return typeof (value as { then?: unknown } | null | undefined)?.then === 'function'
}
