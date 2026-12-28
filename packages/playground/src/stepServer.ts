import { setUpMonaco } from '@learning/components/src/Code/monacoSetup'
import { activateAutoInsertion, activateMarkers, registerProviders } from '@volar/monaco'
import type { WorkerLanguageService } from '@volar/monaco/worker'
import 'client-only'
import * as monaco from 'monaco-editor'

setUpMonaco()
// Monaco knows no `.step` language: Shiki colours only those it knows.
monaco.languages.register({ id: 'step', extensions: ['.step'] })
monaco.languages.setLanguageConfiguration('step', {
  comments: { lineComment: '//', blockComment: ['/*', '*/'] },
  brackets: [
    ['{', '}'],
    ['[', ']'],
    ['(', ')'],
  ],
})
// The platform's sources, which a definition opens (`openSources`).
monaco.languages.register({ id: 'tsx' })

/** The models the language server reads: `.step` files, and pages, for their `step` blocks. */
const LANGUAGES = ['step', 'mdx']

const listModels = () =>
  monaco.editor
    .getModels()
    .filter((model) => model.getLanguageId() === 'step' || model.uri.path.endsWith('.mdx'))
    .map((model) => model.uri)

/** What the worker answers with places, maybe in other files. */
const LOCATING = new Set([
  'getDefinition',
  'getTypeDefinition',
  'getImplementations',
  'getReferences',
])

/**
 * The places a definition or a reference leads to, each in a file Monaco has a model of,
 * which it makes for a file of the platform, as VS Code opens it: Monaco shows only a file it has one of.
 * Those in no file it can show, such as the code a `.step` file compiles to, are left out.
 */
function openSources(places: unknown, files: Record<string, string>): unknown {
  if (!Array.isArray(places)) return places
  return (places as { targetUri?: string; uri?: string }[]).filter((place) => {
    const address = place.targetUri ?? place.uri
    if (!address) return false
    const uri = monaco.Uri.parse(address)
    if (monaco.editor.getModel(uri)) return true
    const text = files[uri.path.slice(1)]
    if (text === undefined) return false
    monaco.editor.createModel(text, 'tsx', uri)
    return true
  })
}

/** The worker, whose places lead to files that Monaco can show (`openSources`). */
function openingSources(
  client: monaco.editor.MonacoWebWorker<WorkerLanguageService>,
  files: Record<string, string>,
): monaco.editor.MonacoWebWorker<WorkerLanguageService> {
  // One for each service: Volar numbers the requests of each, to cancel them, by the object it is given.
  const wrapped = new WeakMap<WorkerLanguageService, WorkerLanguageService>()
  const wrap = (service: WorkerLanguageService) => {
    let opening = wrapped.get(service)
    if (!opening) {
      opening = new Proxy(service, {
        get(target, method) {
          const value: unknown = Reflect.get(target, method)
          if (typeof value !== 'function' || typeof method !== 'string' || !LOCATING.has(method))
            return value
          return async (...args: unknown[]) =>
            openSources(await (value as (...args: unknown[]) => unknown).apply(target, args), files)
        },
      })
      wrapped.set(service, opening)
    }
    return opening
  }
  return {
    dispose: () => client.dispose(),
    getProxy: async () => wrap(await client.getProxy()),
    withSyncedResources: async (resources) => wrap(await client.withSyncedResources(resources)),
  }
}

let started: Promise<void> | undefined
/**
 * The language server of `.step` files and pages' `step` blocks that VS Code runs, in a worker (`step.worker.ts`):
 * TypeScript's completions, hovers, signatures, definitions and mistakes in the code each file compiles to,
 * with the compiler's own, as VS Code shows them.
 * The worker's first message, after Monaco's, gives it the platform's types, as Monaco's TypeScript gets its settings.
 */
export function startLanguageServer() {
  started ??= (async () => {
    const [{ default: types }, { default: StepWorker }] = await Promise.all([
      import('virtual:playground-types'),
      import('./step.worker?worker'),
    ])
    const worker = new StepWorker()
    worker.postMessage('ignore')
    worker.postMessage(types)
    const client = openingSources(
      monaco.editor.createWebWorker<WorkerLanguageService>({ worker, keepIdleModels: true }),
      types.files,
    )
    activateMarkers(client, LANGUAGES, 'step', listModels, monaco.editor)
    activateAutoInsertion(client, LANGUAGES, listModels, monaco.editor)
    await registerProviders(client, LANGUAGES, listModels, monaco.languages)
  })()
  return started
}
