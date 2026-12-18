import { Boundary, Heading, Meta } from '@learning/components'
import {
  getMyMastery,
  getMyProgress,
  hasPermissions,
  MyPageProgress,
  MyProgress,
} from '@learning/core'
import { pageEntry, paths } from '@learning/ecam/router'
import { type PathEnd, type RouteDefinition } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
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
      <img src={banner} class="h-90 w-full rounded-xl object-cover opacity-90" />
      <Heading level={1}>Méthodes numériques</Heading>
      <Heading level={2}>Informations</Heading>
      <table class="rounded-xl border border-slate-200 text-base shadow-sm">
        <tbody>
          <TR>
            <TH>Activité</TH>
            <TD>Méthodes numériques</TD>
          </TR>
          <TR>
            <TH>UE associée</TH>
            <TD>Informatique, algorithmique et méthodes numériques (3 crédits)</TD>
          </TR>
          <TR>
            <TH>Enseignant·es</TH>
            <TD>
              <ul class="columns-2">
                <li>Nicolas Burny</li>
                <li>Ruben Hillewaere</li>
                <li>Khôi Nguyễn</li>
                <li>Jacek Jonas-Szatanski</li>
              </ul>
            </TD>
          </TR>
          <TR>
            <TH>Charge de travail</TH>
            <TD>
              <ul>
                <li>Q1{'\u00a0'}: 6 séances d'exercices</li>
                <li>Q2{'\u00a0'}: 6 séances d'exercices</li>
              </ul>
            </TD>
          </TR>
          <TR>
            <TH>Évaluation</TH>
            <TD>
              <ul>
                <li>
                  Janvier{'\u00a0'}: examen écrit (50%) –{' '}
                  <a href={paths.MN1M.exam}>préparation à l'examen</a>
                </li>
                <li>Juin{'\u00a0'}: examen écrit (50%)</li>
              </ul>
            </TD>
          </TR>
        </tbody>
      </table>
      <Heading level={2}>Compétences</Heading>
      <p>
        Voici ce que vous apprenez dans ce cours{'\u00a0'}: chaque flèche part d'une compétence vers
        celle qui en a besoin. Dépliez une compétence avec son bouton pour voir celles qui la
        composent, ou cliquez sur son nom pour ouvrir la séance qui l'enseigne.
      </p>
      <CourseSkills />
      <Heading level={2}>Ma progression</Heading>
      <MyProgress open={false} />
      <Heading level={2}>Séances d'exercices</Heading>
      <div class="grid gap-2 lg:grid-cols-2">
        <For each={sessions}>{(session) => <SessionCard session={session} />}</For>
      </div>
    </Meta>
  )
}

function TD(props: JSX.IntrinsicElements['td']) {
  return <td {...props} class="px-4" />
}

function TH(props: JSX.IntrinsicElements['th']) {
  return <th {...props} class="px-4" />
}

function TR(props: JSX.IntrinsicElements['tr']) {
  return <tr {...props} class="px-4 even:bg-gray-50" />
}

function SessionCard(props: { session: Session }) {
  const url = () => paths.MN1M[props.session.link]()
  const page = () => pageEntry(url())
  const isDraft = createMemo(() => {
    const release = page()?.release
    return release !== undefined && new Date() < new Date(release)
  })
  const show = createMemo(() => (isDraft() ? hasPermissions(['draft:read']) : true))
  return (
    <Boundary>
      <Show when={show()}>
        <a href={url()} class="not-prose no-underline">
          <div class="border border-slate-200 bg-cover bg-center shadow-xs hover:bg-blue-50">
            <img
              src={props.session.img}
              class={[
                'h-48 w-full object-cover transition ease-in-out',
                {
                  'opacity-30 grayscale hover:opacity-100 hover:grayscale-0': isDraft(),
                  'opacity-80 hover:opacity-100': !isDraft(),
                },
              ]}
            />
            <h3 class="px-2 py-4 text-lg font-bold text-stone-700">
              {page()?.title} <Show when={isDraft()}>(non publié)</Show>
            </h3>
            <MyPageProgress url={url()} class="px-2 pb-3" />
          </div>
        </a>
      </Show>
    </Boundary>
  )
}
