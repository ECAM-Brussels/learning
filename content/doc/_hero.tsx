import { LandingPage, heroButton, heroSecondaryButton } from '@learning/components'
import { paths } from '@learning/ecam/router'
import Example from './_example.mdx'

/** The hero of the documentation's home page shows what a teacher writes: the exercise that follows it. */
export const DocHero = () => (
  <LandingPage
    label="Pour les enseignant·es"
    title="Documentation"
    intro="Écrivez du texte, des formules et des exercices dans un simple fichier. La plateforme corrige les réponses et guide vos étudiant·es."
    links={
      <>
        <a href={paths.doc.setup} class={heroButton}>
          Commencer
        </a>
        <a href={paths.doc.gallery} class={heroSecondaryButton}>
          Galerie d'exercices
        </a>
      </>
    }
    aside={
      <div class="mx-auto max-w-xl overflow-hidden rounded-2xl bg-white text-slate-800 shadow-2xl lg:mr-0">
        <p class="border-b border-slate-100 px-5 py-3 text-sm text-slate-500">polynomials.mdx</p>
        <div class="px-5 py-2">
          <Example />
        </div>
      </div>
    }
  />
)
