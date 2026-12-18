import { faGithub } from '@fortawesome/free-brands-svg-icons'
import { faBook, faChevronDown, faDiagramProject } from '@fortawesome/free-solid-svg-icons'
import { AnnotationsContext, Boundary, cn, Fa, Meta, tw } from '@learning/components'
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
import { useIsRouting, type PathEnd } from '@solidjs/router'
import { Portal } from '@solidjs/web'
import { createMemo, Show, type ParentComponent } from 'solid-js'
import { mdxComponents } from './mdxComponents'
import { paths } from './router'

const NavLink: ParentComponent<{ class?: string; href: PathEnd | string; label?: string }> = (
  props,
) => (
  <a
    href={props.href}
    title={props.label}
    aria-label={props.label}
    class={cn(
      'block px-2 py-4 text-gray-400 hover:bg-sky-50 hover:text-sky-800 data-active:bg-gray-100 data-active:text-gray-600 sm:px-4',
      props.class,
    )}
  >
    {props.children}
  </a>
)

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
        class="flex cursor-pointer items-center gap-2 px-2 py-4 [anchor-name:--user-menu] hover:text-sky-800 sm:px-4"
      >
        <span class="max-w-24 truncate sm:max-w-none">{props.name}</span>
        <Fa icon={faChevronDown} class="text-xs" />
      </button>
      <div
        id="user-menu"
        ref={menu}
        popover
        class="m-0 mt-1 min-w-48 rounded-lg border border-gray-200 bg-white py-1 text-gray-600 shadow-lg [position-anchor:--user-menu] [position-area:bottom_span-left]"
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
  return (
    <nav class="mx-auto mb-0.5 bg-white shadow-sm print:hidden">
      <div class="container mx-auto flex items-center justify-between gap-2 sm:gap-8">
        <NavLink class="text-xl font-bold text-sky-800" href={paths()}>
          learning
        </NavLink>
        <ul class="flex items-center gap-1 text-gray-500 sm:gap-4">
          <Boundary>
            <Show
              when={user()}
              fallback={
                <li>
                  <button
                    class="cursor-pointer"
                    onClick={async () => {
                      await login({ provider: 'microsoft' })
                    }}
                  >
                    Login
                  </button>
                </li>
              }
            >
              <li>
                <UserMenu name={user()?.name ?? ''} />
              </li>
            </Show>
          </Boundary>
          <li>
            <NavLink href={paths.skills} label="Compétences">
              <Fa icon={faDiagramProject} />
            </NavLink>
          </li>
          <li>
            <NavLink href={paths.doc}>
              <Fa icon={faBook} />
            </NavLink>
          </li>
          <li>
            <NavLink href="https://github.com/ECAM-Brussels/learning">
              <Fa icon={faGithub} />
            </NavLink>
          </li>
        </ul>
      </div>
    </nav>
  )
}

export const Layout: ParentComponent = (props) => {
  const routing = useIsRouting()
  return (
    <MDXProvider components={mdxComponents}>
      <Navbar />
      <Show when={routing()}>
        <div class="h-0.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div class="h-full w-1/3 animate-loading-progress rounded-full bg-sky-300" />
        </div>
        <Portal>
          <div class="fixed inset-0 z-50 flex items-center justify-center bg-white/60">
            <div class="size-16 animate-spin rounded-full border-4 border-sky-300 border-t-transparent" />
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
    </MDXProvider>
  )
}
