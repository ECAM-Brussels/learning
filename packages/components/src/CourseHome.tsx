import type { JSX } from '@solidjs/web'
import { Show, type ParentComponent } from 'solid-js'
import { Hero } from './Hero'

/**
 * A course's home page, or that of a part of the site such as the documentation:
 * a hero with its banner, then its sections on the page's background.
 * The `Page` around it, in the course's layout, makes room for the hero once told its address:
 * `<Page home={paths.MN1M()}>`.
 *
 * @example
 * <CourseHome
 *   code="MN1M"
 *   title="Méthodes numériques"
 *   banner={banner}
 *   intro="Calculer avec Python ce qu'on ne sait pas calculer à la main."
 *   links={<ContinueLink course="/MN1M" start={paths.MN1M['01-python']()} />}
 * >
 *   <Heading level={2}>Séances</Heading>
 * </CourseHome>
 */
export const CourseHome: ParentComponent<{
  /** Shown above the title. */
  code?: string
  title: string
  /** The address of the course's `banner` image. */
  banner?: string
  /** What the course is about, in a sentence or two. */
  intro?: JSX.Element
  /** Where to go first, such as a `ContinueLink`. */
  links?: JSX.Element
  /** What stands beside the title instead of a banner, such as an example. */
  aside?: JSX.Element
}> = (props) => (
  <>
    {/* First in the page, above the notice a course's layout gives its guests. */}
    <div class="order-first">
      <Hero label={props.code} title={props.title} image={props.banner} aside={props.aside}>
        <div class="mt-5 max-w-lg text-xl/relaxed">{props.intro}</div>
        <Show when={props.links}>
          {(links) => <div class="mt-8 flex flex-wrap items-center gap-4">{links()}</div>}
        </Show>
      </Hero>
    </div>
    <div>{props.children}</div>
  </>
)

/** A course's practical details, a `Fact` each, side by side on a large screen. */
export const Facts: ParentComponent = (props) => (
  <dl class="not-prose grid gap-4 md:grid-cols-2">{props.children}</dl>
)

/** One of a course's practical details, such as its teachers or its exams. */
export const Fact: ParentComponent<{ title: string }> = (props) => (
  <div class="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
    <dt class="font-display font-semibold text-sky-900">{props.title}</dt>
    <dd class="mt-2 text-slate-700 [&_a]:text-sky-800 [&_a]:underline [&_a]:underline-offset-2">
      {props.children}
    </dd>
  </div>
)
