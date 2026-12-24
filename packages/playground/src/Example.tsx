import { createMemoryContext } from '@learning/core'
import 'client-only'
import { createSignal, untrack } from 'solid-js'
import Editor from './Editor'
import { PagePreview, readPage } from './Preview'
import { encodeSource } from './share'

/**
 * An example of MDX, written ```` ```mdx playground ```` in a page, that the reader edits and sees beside it:
 * its answers are kept in memory, until the page is left, and « Ouvrir dans le bac à sable » carries it there.
 */
export default function PlaygroundExample(props: {
  code: string
  /** The playground's address, which the site's router knows. */
  playground: string
}) {
  // The example as the page writes it, read once: the reader edits from there.
  const [source, setSource] = createSignal(
    untrack(() => props.code),
    {
      name: 'playground-example-source',
    },
  )
  const page = readPage(source)
  const storage = { context: createMemoryContext(), url: '/playground/example' }
  return (
    <div class="not-prose my-6 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <div class="grid grid-cols-1 lg:grid-cols-2">
        <div class="min-w-0 border-b border-slate-200 lg:border-r lg:border-b-0">
          <Editor value={source()} onChange={setSource} issues={page.issues()} grow />
        </div>
        <PagePreview page={page} storage={storage} class="min-w-0 p-4 text-base" />
      </div>
      <div class="flex justify-end border-t border-slate-200 bg-slate-50 px-3 py-1.5">
        <button
          type="button"
          class="cursor-pointer text-sm text-sky-800 hover:underline"
          onClick={async () => {
            window.location.assign(`${props.playground}#${await encodeSource(source())}`)
          }}
        >
          Ouvrir dans le bac à sable
        </button>
      </div>
    </div>
  )
}
