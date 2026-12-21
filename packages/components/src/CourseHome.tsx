import type { ComponentProps } from 'solid-js'
import { type ParentComponent } from 'solid-js'
import { LandingPage } from './LandingPage'

/**
 * A course's home page: a `LandingPage` whose hero shows the course's code above its name.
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
export const CourseHome: ParentComponent<
  Omit<ComponentProps<typeof LandingPage>, 'label'> & { code: string }
> = (props) => (
  <LandingPage
    label={props.code}
    title={props.title}
    banner={props.banner}
    intro={props.intro}
    links={props.links}
    aside={props.aside}
  >
    {props.children}
  </LandingPage>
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
