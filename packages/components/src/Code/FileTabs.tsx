import { For, Show } from 'solid-js'
import { tw } from '../classes'

const tab = tw`-mb-px flex h-8 cursor-pointer items-center gap-1.5 rounded-t-md border border-transparent px-3 text-sm whitespace-nowrap text-slate-600 hover:text-slate-900 aria-selected:border-slate-200 aria-selected:border-b-white aria-selected:bg-white aria-selected:text-sky-800`

/** A tab: a file, by its name, and whether what is in it has an error, which the tab shows. */
export type Tab = { name: string; hasErrors?: boolean }

function ErrorDot() {
  return <span class="size-1.5 rounded-full bg-red-600" aria-label="avec des erreurs" />
}

/**
 * The tabs above an editor of several files, Monaco or CodeMirror: a main one, which is always there
 * (a page's source, a program's entry point), then each file by its name,
 * which a double click renames and × deletes, and + to add one.
 * It knows no language nor editor: whoever uses it decides what each file is, what « add » makes,
 * asks for names, and shows the editor of the active file, one for each file, to keep its undo history.
 * `active` is the name of the file shown, or `undefined` for the main one.
 */
export function FileTabs(props: {
  main: Tab
  files: readonly Tab[]
  active: string | undefined
  onSelect: (name: string | undefined) => void
  /** Without it, no + to add a file. */
  onAdd?: () => void
  addLabel?: string
  /** Without it, a file's name stays as it is. */
  onRename?: (name: string) => void
  /** Without it, no × to delete a file. */
  onRemove?: (name: string) => void
}) {
  return (
    <div
      role="tablist"
      aria-label="Fichiers"
      class="flex items-end gap-0.5 overflow-x-auto overflow-y-hidden border-b border-slate-200 bg-slate-50 px-2 pt-1.5"
    >
      <button
        type="button"
        role="tab"
        aria-selected={props.active === undefined ? 'true' : 'false'}
        class={tab}
        onClick={() => props.onSelect(undefined)}
      >
        {props.main.name}
        <Show when={props.main.hasErrors}>
          <ErrorDot />
        </Show>
      </button>
      <For each={props.files} keyed={(file) => file.name}>
        {(file) => (
          <div
            role="tab"
            tabindex="0"
            aria-selected={props.active === file().name ? 'true' : 'false'}
            class={tab}
            title={props.onRename ? 'Double-cliquez pour le renommer' : undefined}
            onClick={() => props.onSelect(file().name)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') props.onSelect(file().name)
            }}
            onDblClick={() => props.onRename?.(file().name)}
          >
            <span class="font-mono text-xs">{file().name}</span>
            <Show when={file().hasErrors}>
              <ErrorDot />
            </Show>
            <Show when={props.onRemove}>
              {(remove) => (
                <button
                  type="button"
                  aria-label={`Supprimer ${file().name}`}
                  class="-mr-1 cursor-pointer rounded-sm px-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  onClick={(e) => {
                    e.stopPropagation()
                    remove()(file().name)
                  }}
                >
                  ×
                </button>
              )}
            </Show>
          </div>
        )}
      </For>
      <Show when={props.onAdd}>
        {(add) => (
          <button
            type="button"
            aria-label={props.addLabel ?? 'Nouveau fichier'}
            title={props.addLabel ?? 'Nouveau fichier'}
            class="mb-1 ml-1 size-7 cursor-pointer rounded-md text-slate-500 hover:bg-sky-50 hover:text-sky-800"
            onClick={() => add()()}
          >
            +
          </button>
        )}
      </Show>
    </div>
  )
}
