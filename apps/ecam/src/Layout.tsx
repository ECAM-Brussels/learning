import { faGithub } from '@fortawesome/free-brands-svg-icons'
import {
  faBook,
  faChevronDown,
  faDiagramProject,
  faPenRuler,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons'
import { AnnotationsContext, Boundary, Fa, Meta, Spinner, tw } from '@learning/components'
import {
  annotations,
  countOpenReports,
  getUser,
  hasPermissions,
  login,
  logout,
  TeacherLinks,
} from '@learning/core'
import { MDXProvider } from '@learning/mdx'
import { useIsRouting, useLocation, type PathEnd } from '@solidjs/router'
import { Portal } from '@solidjs/web'
import { createMemo, Show, type ParentComponent } from 'solid-js'
import { PLAYGROUND_FRAME } from '../csp'
import { courses } from './courses'
import logo from './icons/favicon.svg?no-inline'
import { mdxComponents } from './mdxComponents'
import { paths } from './router'

/** A link of the bar: its icon, and its label beside it on screens wide enough, unless `iconOnly`. */
function NavLink(props: {
  href: PathEnd | string
  icon: IconDefinition
  label: string
  iconOnly?: boolean
}) {
  return (
    <a
      href={props.href}
      title={props.label}
      aria-label={props.label}
      class="flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-sky-800 data-active:bg-sky-50 data-active:text-sky-800"
    >
      <Fa icon={props.icon} class="text-base" />
      <Show when={!props.iconOnly}>
        <span class="hidden md:inline">{props.label}</span>
      </Show>
    </a>
  )
}

function UserMenu(props: { name: string }) {
  let menu!: HTMLDivElement
  const canSeeStudents = createMemo(() => hasPermissions(['exercise:read']), {
    name: 'can-see-students',
  })
  const openReports = createMemo(() => (canSeeStudents() ? countOpenReports() : 0), {
    name: 'open-reports',
  })
  const item = tw`block w-full cursor-pointer px-4 py-2 text-left hover:bg-sky-50 hover:text-sky-800`
  return (
    <>
      <button
        type="button"
        popovertarget="user-menu"
        class="flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm text-slate-700 transition-colors [anchor-name:--user-menu] hover:bg-slate-100 hover:text-sky-800"
      >
        <span
          aria-hidden="true"
          class="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-800 font-display text-xs font-semibold text-white uppercase"
        >
          {props.name.trim().charAt(0)}
        </span>
        <span class="max-sm:sr-only">{props.name}</span>
        <Fa icon={faChevronDown} class="text-[0.6rem] text-slate-400" />
      </button>
      <div
        id="user-menu"
        ref={menu}
        popover
        class="m-0 mt-1 min-w-48 rounded-lg border border-slate-200 bg-white py-1 text-sm text-slate-700 shadow-lg [position-anchor:--user-menu] [position-area:bottom_span-left]"
      >
        <a href={paths.profile} class={item} onClick={() => menu.hidePopover()}>
          Mon profil
        </a>
        <Boundary>
          <Show when={canSeeStudents()}>
            <a href={paths.students} class={item} onClick={() => menu.hidePopover()}>
              Étudiant·es
            </a>
            <a href={paths.reports} class={item} onClick={() => menu.hidePopover()}>
              Signalements
              <Show when={openReports() > 0}>
                <span class="ml-2 rounded-full bg-amber-100 px-2 text-sm font-bold text-amber-800">
                  {openReports()}
                </span>
              </Show>
            </a>
          </Show>
        </Boundary>
        <form action={logout} method="post">
          <button type="submit" class={item}>
            Se déconnecter
          </button>
        </form>
      </div>
    </>
  )
}

const teacherLinks: TeacherLinks = {
  student: (id) => paths.students(id)(),
  course: (course) => paths.students({ course }),
}

function Navbar() {
  const user = createMemo(() => getUser())
  const location = useLocation()
  const course = createMemo(
    () => courses.find((course) => course.code === location.pathname.split('/')[1]),
    { name: 'current-course' },
  )
  return (
    <nav
      aria-label="Principale"
      class="top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-sm lg:sticky print:hidden"
    >
      <div class="container mx-auto flex h-14 items-center justify-between gap-2 px-4 sm:px-8">
        <div class="flex min-w-0 items-center gap-2.5">
          <a
            href={paths()}
            class="flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight text-sky-800 transition-colors hover:text-sky-600"
          >
            <img src={logo} alt="" class="size-7" />
            <span class="max-sm:sr-only">learning</span>
          </a>
          <Show when={course()}>
            {(course) => (
              <>
                <span aria-hidden="true" class="text-slate-300">
                  /
                </span>
                <a
                  href={course().url}
                  title={course().title}
                  class="truncate font-display font-semibold text-slate-600 transition-colors hover:text-sky-800"
                >
                  {course().code}
                </a>
              </>
            )}
          </Show>
        </div>
        <ul class="flex items-center gap-1">
          <li>
            <NavLink href={paths.skills} icon={faDiagramProject} label="Compétences" />
          </li>
          <li>
            <NavLink href={paths.playground} icon={faPenRuler} label="Bac à sable" />
          </li>
          <li>
            <NavLink href={paths.doc} icon={faBook} label="Documentation" />
          </li>
          <li class="max-sm:hidden">
            <NavLink
              href="https://github.com/ECAM-Brussels/learning"
              icon={faGithub}
              label="GitHub"
              iconOnly
            />
          </li>
          <Boundary>
            <Show
              when={user()}
              fallback={
                <li class="ml-2">
                  <button
                    type="button"
                    class="h-9 cursor-pointer rounded-lg bg-sky-800 px-3 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-sky-700 sm:px-4"
                    onClick={async () => {
                      await login({ provider: 'microsoft' })
                    }}
                  >
                    Se connecter
                  </button>
                </li>
              }
            >
              <li class="ml-2">
                <UserMenu name={user()?.name ?? ''} />
              </li>
            </Show>
          </Boundary>
        </ul>
      </div>
    </nav>
  )
}

export const Layout: ParentComponent = (props) => {
  const routing = useIsRouting()
  const location = useLocation()
  return (
    <MDXProvider components={mdxComponents}>
      {/* A visitor's page runs there: the frame shows it alone, without the bar that names who is signed in. */}
      <Show when={location.pathname !== PLAYGROUND_FRAME} fallback={props.children}>
        <Navbar />
        <Show when={routing()}>
          <div class="sticky top-(--sticky-navbar) z-40 h-0.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div class="h-full w-1/3 animate-loading-progress rounded-full bg-sky-300" />
          </div>
          <Portal>
            <div class="fixed inset-0 z-50 flex items-center justify-center bg-white/60">
              <Spinner class="size-16" />
            </div>
          </Portal>
        </Show>
        <div class="container mx-auto">
          <Boundary>
            <AnnotationsContext value={annotations}>
              <TeacherLinks value={teacherLinks}>
                <Meta
                  href={paths()}
                  title="Accueil"
                  prefix="Learning - "
                  canSeeUnreleased={() => hasPermissions(['draft:read'])}
                >
                  <div>{props.children}</div>
                </Meta>
              </TeacherLinks>
            </AnnotationsContext>
          </Boundary>
        </div>
      </Show>
    </MDXProvider>
  )
}
