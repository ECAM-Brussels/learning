import type { JSX } from '@solidjs/web'
import { Show, type ParentComponent } from 'solid-js'
import { Hero } from './Hero'

/**
 * The home page of a part of the site, such as the documentation or a course (`CourseHome`):
 * a hero with its banner, then its sections on the page's background.
 * The `Page` around it, in the layout, makes room for the hero once told its address:
 * `<Page home={paths.doc()}>`.
 *
 * @example
 * <LandingPage title="Compétences" banner={banner} intro="Choisissez un domaine.">
 *   <SkillDomains href={(id) => paths.skills(id)()} />
 * </LandingPage>
 */
export const LandingPage: ParentComponent<{
  /** Shown above the title. */
  label?: string
  title: string
  /** The address of its banner image. */
  banner?: string
  /** What it is about, in a sentence or two. */
  intro?: JSX.Element
  /** Where to go first, such as a `ContinueLink`. */
  links?: JSX.Element
  /** What stands beside the title instead of a banner, such as an example. */
  aside?: JSX.Element
}> = (props) => (
  <>
    {/* First in the page, above the notice a course's layout gives its guests. */}
    <div class="order-first">
      <Hero label={props.label} title={props.title} image={props.banner} aside={props.aside}>
        <div class="mt-5 max-w-lg text-xl/relaxed">{props.intro}</div>
        <Show when={props.links}>
          {(links) => <div class="mt-8 flex flex-wrap items-center gap-4">{links()}</div>}
        </Show>
      </Hero>
    </div>
    <div>{props.children}</div>
  </>
)
