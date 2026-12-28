import {
  Boundary,
  Card,
  CourseHome,
  Fact,
  Facts,
  Heading,
  heroSecondaryButton,
  Meta,
} from '@learning/components'
import {
  ContinueLink,
  getMyMastery,
  getMyProgress,
  hasPermissions,
  MyPageProgress,
  MyProgress,
} from '@learning/core'
import { pageEntry, paths } from '@learning/ecam/router'
import { type PathEnd, type RouteDefinition } from '@solidjs/router'
import { createMemo, For, Show } from 'solid-js'
import session1 from './01-python/card.jpg'
import session2 from './02-plots/card.jpg'
import session3 from './03-diff/card.jpg'
import session4 from './04-automatic-differentiation/card.jpg'
import session5 from './05-optimisation/card.jpg'
import session6 from './06-integration/card.svg'
import { CourseSkills } from './_skills'
import banner from './banner.jpg'

type Pages = typeof paths.MN1M
/** A page of the course: `keyof Pages` also holds what every path offers, such as its search types. */
type Page = { [K in keyof Pages]: Pages[K] extends PathEnd ? K : never }[keyof Pages]

/** The sessions' cards; each page gives its own title and release date in its frontmatter. */
const sessions = [
  { link: '01-python', img: session1 },
  { link: '02-plots', img: session2 },
  { link: '03-diff', img: session3 },
  { link: '04-automatic-differentiation', img: session4 },
  { link: '05-optimisation', img: session5 },
  { link: '06-integration', img: session6 },
] as const satisfies readonly { link: Page; img: string }[]

type Session = (typeof sessions)[number]

export const route = {
  preload() {
    void hasPermissions(['draft:read'])
    void getMyProgress('/MN1M')
    void getMyMastery('/MN1M')
  },
} satisfies RouteDefinition

export default function Home() {
  return (
    <Meta toc={false}>
      <CourseHome
        code="MN1M"
        title="Méthodes numériques"
        banner={banner}
        intro="Dériver, optimiser et intégrer avec Python."
        links={
          <>
            <ContinueLink course="/MN1M" start={paths.MN1M['01-python']()} />
            <a href={paths.MN1M.exam} class={heroSecondaryButton}>
              Préparer l'examen
            </a>
          </>
        }
      >
        <Heading level={2}>Séances d'exercices</Heading>
        <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <For each={sessions}>{(session) => <SessionCard session={session} />}</For>
        </div>
        <Heading level={2}>Ma progression</Heading>
        <MyProgress open={false} />
        <Heading level={2}>Compétences</Heading>
        <p>
          Voici ce que vous apprenez dans ce cours{'\u00a0'}: chaque flèche part d'une compétence
          vers celle qui en a besoin. Dépliez une compétence avec son bouton pour voir celles qui la
          composent, ou cliquez sur son nom pour ouvrir la séance qui l'enseigne.
        </p>
        <CourseSkills />
        <Heading level={2}>Informations</Heading>
        <Facts>
          <Fact title="UE associée">
            Informatique, algorithmique et méthodes numériques (3 crédits)
          </Fact>
          <Fact title="Enseignant·es">
            Nicolas Burny, Ruben Hillewaere, Khôi Nguyễn, Jacek Jonas-Szatanski
          </Fact>
          <Fact title="Charge de travail">
            <ul>
              <li>Q1{'\u00a0'}: 6 séances d'exercices</li>
              <li>Q2{'\u00a0'}: 6 séances d'exercices</li>
            </ul>
          </Fact>
          <Fact title="Évaluation">
            <ul>
              <li>
                Janvier{'\u00a0'}: examen écrit (50%) –{' '}
                <a href={paths.MN1M.exam}>préparation à l'examen</a>
              </li>
              <li>Juin{'\u00a0'}: examen écrit (50%)</li>
            </ul>
          </Fact>
        </Facts>
      </CourseHome>
    </Meta>
  )
}

function SessionCard(props: { session: Session }) {
  const url = () => paths.MN1M[props.session.link]()
  const page = () => pageEntry(url())
  /** "Séance 1: Introduction à Python", the session's number above its subject. */
  const title = () =>
    page()
      ?.title.split(':')
      .map((part) => part.trim()) ?? []
  const isDraft = createMemo(() => {
    const release = page()?.release
    return release !== undefined && new Date() < new Date(release)
  })
  const show = createMemo(() => (isDraft() ? hasPermissions(['draft:read']) : true))
  return (
    <Boundary>
      <Show when={show()}>
        <Card
          href={url()}
          image={props.session.img}
          label={`${title()[0]}${isDraft() ? ' (non publiée)' : ''}`}
          muted={isDraft()}
          footer={<MyPageProgress url={url()} />}
        >
          {title()[1]}
        </Card>
      </Show>
    </Boundary>
  )
}
