import 'client-only'
import Editor from './Editor'
import { createMemoryStore, PagePreview, readPage } from './Preview'

/** The editor of an exercise that asks for a page (`MdxCode`), beside what the page shows, as in an example. */
export default function PageEditor(props: { value: string; onChange: (value: string) => void }) {
  const page = readPage(() => props.value)
  const store = createMemoryStore()
  return (
    <div class="not-prose my-4 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <div class="grid grid-cols-1 lg:grid-cols-2">
        <div class="min-w-0 border-b border-slate-200 lg:border-r lg:border-b-0">
          <Editor
            value={props.value}
            onChange={props.onChange}
            issues={page.issues().filter((issue) => !issue.inEditor)}
            grow
          />
        </div>
        <PagePreview page={page} store={store} url="/playground/exercise" grow class="min-w-0" />
      </div>
    </div>
  )
}
