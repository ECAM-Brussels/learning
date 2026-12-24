import { shikiToMonaco } from '@shikijs/monaco'
import 'client-only'
import * as monaco from 'monaco-editor'
import { loadHighlighter, loadLanguage } from './highlighter'

/** Where Monaco finds its languages' workers: set once, by whichever editor of the page loads first. */
export function setUpMonaco() {
  self.MonacoEnvironment ??= {
    getWorker: async function (_workerId, label) {
      let worker

      switch (label) {
        case 'json':
          worker = await import('monaco-editor/language/json/json.worker?worker')
          break
        case 'css':
        case 'scss':
        case 'less':
          worker = await import('monaco-editor/language/css/css.worker?worker')
          break
        case 'html':
        case 'handlebars':
        case 'razor':
          worker = await import('monaco-editor/language/html/html.worker?worker')
          break
        case 'typescript':
        case 'javascript':
          worker = await import('monaco-editor/language/typescript/ts.worker?worker')
          break
        default:
          worker = await import('monaco-editor/editor/editor.worker?worker')
      }

      return new worker.default()
    },
  }
}

/**
 * Colours Monaco's languages with Shiki's grammars and theme, as the code shown highlighted is,
 * rather than with Monaco's own: each call adds the languages it names.
 */
export async function colourMonaco(langs: string[]) {
  await Promise.all(langs.map(loadLanguage))
  shikiToMonaco(await loadHighlighter(), monaco)
}
