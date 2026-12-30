import { LandingPage, heroButton, heroSecondaryButton } from '@learning/components'
import { modes } from './_contents'
import Example from './_example.mdx'

/** The documentation's welcome: its two modes, and beside them a page as a teacher writes it. */
export const DocHero = () => (
  <LandingPage
    label="Documentation"
    title="Learning"
    intro="Des cours de sciences dont les exercices comprennent les réponses et guident qui se trompe, écrits dans de simples fichiers texte."
    links={
      <>
        <a href={modes.teachers.home} class={heroButton}>
          J’écris un cours
        </a>
        <a href={modes.developers.home} class={heroSecondaryButton}>
          Je développe la plateforme
        </a>
      </>
    }
    aside={
      <div class="mx-auto max-w-xl overflow-hidden rounded-2xl bg-white text-slate-800 shadow-2xl lg:mr-0">
        <p class="border-b border-slate-100 px-5 py-3 text-sm text-slate-500">limits.mdx</p>
        <div class="px-5 py-2">
          <Example />
        </div>
      </div>
    }
  />
)
