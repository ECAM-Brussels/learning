import type { PathEnd } from '@solidjs/router'
import type { paths } from '../../router'
import session4 from './automatic-differentiation.jpg'
import session3 from './differences.jpg'
import session6 from './integration.svg'
import session2 from './matplotlib.jpg'
import session5 from './optimisation.jpg'
import session1 from './python.jpg'

type Pages = typeof paths.MN1M
/** A page of the course: `keyof Pages` also holds what every path offers, such as its search types. */
type Page = {
  [K in keyof Pages]: Pages[K] extends PathEnd ? K : never
}[keyof Pages]

export type Session = {
  index: number
  title: string
  link: Page
  img?: string
  release?: Date
}

export const sessions = [
  {
    index: 1,
    title: 'Introduction à Python',
    link: '01-python',
    img: session1,
  },
  {
    index: 2,
    title: 'Fonctions et graphiques',
    link: '02-plots',
    img: session2,
    release: new Date('2026-10-02 07:00'),
  },
  {
    index: 3,
    title: 'Différences finies',
    link: '03-diff',
    img: session3,
    release: new Date('2026-10-16 07:00'),
  },
  {
    index: 4,
    title: 'Dérivation automatique',
    link: '04-automatic-differentiation',
    img: session4,
    release: new Date('2026-11-05 07:00'),
  },
  {
    index: 5,
    title: 'Optimisation',
    link: '05-optimisation',
    img: session5,
    release: new Date('2026-11-16 07:00'),
  },
  {
    index: 6,
    title: 'Intégration',
    link: '06-integration',
    img: session6,
    release: new Date('2026-11-24 07:00'),
  },
] as const satisfies readonly Session[]

export function isReleased(session: Session, now = new Date()): boolean {
  return session.release === undefined || now >= session.release
}

/** The session at an address, such as `/MN1M/03-diff`, if it is one. */
export const sessionAt = (pathname: string): Session | undefined =>
  sessions.find((session) => pathname.replace(/\/+$/, '').endsWith(`/${session.link}`))
