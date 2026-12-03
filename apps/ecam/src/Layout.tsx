import { faGithub } from '@fortawesome/free-brands-svg-icons'
import { faBook } from '@fortawesome/free-solid-svg-icons'
import {
  AnnotationsContext,
  Boundary,
  Code,
  Deck,
  Definition,
  Example,
  Exercise,
  Fa,
  Highlight,
  Info,
  Latex,
  Meta,
  Question,
  Remark,
  Steps,
} from '@learning/components'
import { annotations, getUser, login, logout } from '@learning/core'
import { MDXProvider } from '@learning/mdx'
import { useIsRouting, type PathEnd } from '@solidjs/router'
import { Portal } from '@solidjs/web'
import { createMemo, Match, Show, Switch, type ParentComponent } from 'solid-js'
import { paths } from './router'

const NavLink: ParentComponent<{ class?: string; href: PathEnd | string }> = (props) => (
  <a
    href={props.href}
    class={[
      'block p-4 text-gray-400 hover:bg-sky-50 hover:text-sky-800 data-active:bg-gray-100 data-active:text-gray-600',
      props.class,
    ]}
  >
    {props.children}
  </a>
)

function Navbar() {
  const user = createMemo(() => getUser())
  return (
    <nav class="mx-auto mb-0.5 bg-white shadow-sm print:hidden">
      <div class="container mx-auto flex items-center justify-between gap-8">
        <NavLink class="text-xl font-bold text-sky-800" href={paths()}>
          learning
        </NavLink>
        <ul class="flex items-center gap-4 text-gray-500">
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
              <li>{user()?.name}</li>
              <li>
                <form action={logout} method="post">
                  <button class="cursor-pointer">Logout</button>
                </form>
              </li>
            </Show>
          </Boundary>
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
    <MDXProvider
      components={{
        div: (attrs) => (
          <Switch fallback={<div>{attrs.children}</div>}>
            <Match when={attrs['data-type'] === 'definition'}>
              <Definition {...attrs} title={attrs['data-label']} />
            </Match>
            <Match when={attrs['data-type'] === 'example'}>
              <Example {...attrs} title={attrs['data-label']} />
            </Match>
            <Match when={attrs['data-type'] === 'exercise'}>
              <Exercise {...attrs} title={attrs['data-label']} />
            </Match>
            <Match when={attrs['data-type'] === 'info'}>
              <Info {...attrs} title={attrs['data-label']} />
            </Match>
            <Match when={attrs['data-type'] === 'question'}>
              <Question {...attrs} title={attrs['data-label']} />
            </Match>
            <Match when={attrs['data-type'] === 'remark'}>
              <Remark {...attrs} title={attrs['data-label']} />
            </Match>
          </Switch>
        ),
        table: (attrs) => <table class="mx-auto max-w-4/5" {...attrs} />,
        tr: (attrs) => <tr class="px-2 even:bg-slate-50" {...attrs} />,
        td: (attrs) => <td class="px-2" {...attrs} />,
        th: (attrs) => <th class="px-2" {...attrs} />,
        Code: (attrs) => (
          <Boundary>
            <Code {...attrs} />
          </Boundary>
        ),
        Highlight: (attrs) => (
          <Boundary>
            <Highlight {...attrs} />
          </Boundary>
        ),
        Latex: (attrs) => (
          <Boundary>
            <Latex {...attrs} />
          </Boundary>
        ),
        Deck,
        Steps: (attrs) => (
          <Boundary>
            <Steps {...attrs} />
          </Boundary>
        ),
      }}
    >
      <Navbar />
      <Show when={routing()}>
        <div class="h-0.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div class="loading-progress h-full w-1/3 rounded-full bg-sky-300" />
        </div>
        <Portal>
          <div class="fixed inset-0 z-50 flex items-center justify-center bg-white/60">
            <div class="h-16 w-16 animate-spin rounded-full border-4 border-sky-300 border-t-transparent" />
          </div>
        </Portal>
      </Show>
      <div class="container mx-auto">
        <Boundary>
          <AnnotationsContext value={annotations}>
            <Meta href={paths()} title="Accueil" prefix="Learning - ">
              <div>{props.children}</div>
            </Meta>
          </AnnotationsContext>
        </Boundary>
      </div>
    </MDXProvider>
  )
}
