import type { SolidCompiler } from './compile'

type Babel = {
  transform: (code: string, options: Record<string, unknown>) => { code?: string | null } | null
}

/** The options of Solid's compiler: what `@solidjs/vite-plugin` gives it, plus lines kept in place. */
export const solidOptions = { moduleName: '@solidjs/web', generate: 'dom', dev: true }

/** Solid's compiler made from Babel and Solid's plugin, as they are loaded. */
export function createSolidCompiler(babel: Babel, plugin: unknown): SolidCompiler {
  return (js) =>
    babel.transform(js, {
      filename: 'App.jsx',
      // Errors then point to the student's lines.
      retainLines: true,
      plugins: [[plugin, solidOptions]],
    })?.code ?? ''
}

let compiler: Promise<SolidCompiler> | undefined

/**
 * Solid's JSX compiler, loaded from esm.sh by the first Solid run, then kept for the page.
 * Solid 2's own compiler is native code: its Babel plugin is the one that runs in a browser.
 */
export function loadSolidCompiler(): Promise<SolidCompiler> {
  const load = (url: string) => import(/* @vite-ignore */ url) as Promise<unknown>
  compiler ??= Promise.all([
    load('https://esm.sh/@babel/standalone') as Promise<Babel>,
    load('https://esm.sh/@solidjs/babel-plugin') as Promise<{ default: unknown }>,
  ]).then(
    ([babel, plugin]) => createSolidCompiler(babel, plugin.default),
    (error: unknown) => {
      compiler = undefined
      throw error
    },
  )
  return compiler
}
