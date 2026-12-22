import { faCheck, faXmark } from '@fortawesome/free-solid-svg-icons'
import { For, Show } from 'solid-js'
import { Fa } from './Fa'
import { cn } from './classes'

/** Text where code is written between backticks, as a test's description or a coach's remark. */
export function InlineCode(props: { text: string }) {
  return (
    <For each={props.text.split('`').map((text, i) => ({ text, code: i % 2 === 1 }))}>
      {(part) => (part.code ? <code>{part.text}</code> : part.text)}
    </For>
  )
}

export type TestResult = { desc: string; passed: boolean; message?: string | undefined }

/**
 * The verdicts of a code exercise's tests, as a card:
 * how many pass, with a bar, then each test with a check mark or a cross,
 * and under a failing one why it fails.
 * Open while a test fails; the student opens it otherwise.
 *
 * @example
 * <TestResults tests={[{ desc: '`carre(3)` vaut `9`', passed: false, message: 'carre(3) renvoie 6' }]} />
 */
export function TestResults(props: { tests: readonly TestResult[]; class?: string }) {
  const passed = () => props.tests.filter((t) => t.passed).length
  const all = () => passed() === props.tests.length
  return (
    <details
      open={!all()}
      class={cn('not-prose group overflow-hidden rounded-xl ring-1 ring-slate-200', props.class)}
    >
      <summary class="flex cursor-pointer list-none items-center gap-3 bg-slate-50 px-4 py-2.5 select-none [&::-webkit-details-marker]:hidden">
        <span class="text-sm font-semibold">Tests</span>
        <span
          class="flex h-2 flex-1 overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={props.tests.length}
          aria-valuenow={passed()}
        >
          <span
            class={cn('transition-[width]', all() ? 'bg-emerald-500' : 'bg-emerald-400')}
            style={{ width: `${(100 * passed()) / Math.max(props.tests.length, 1)}%` }}
          />
        </span>
        <span class="text-sm text-slate-600 tabular-nums">
          {passed()} test{passed() !== 1 ? 's' : ''} correct{passed() !== 1 ? 's' : ''} sur{' '}
          {props.tests.length}
        </span>
        <span class="text-xs text-slate-400 transition-transform group-open:rotate-180">▾</span>
      </summary>
      <ul class="divide-y divide-slate-100 border-t border-slate-100">
        <For each={props.tests}>
          {(test) => (
            <li class="px-4 py-2.5">
              <div class="flex items-baseline gap-3">
                <span
                  role="img"
                  aria-label={test.passed ? 'Correct' : 'Incorrect'}
                  class={cn(
                    'grid size-5 shrink-0 translate-y-0.5 place-items-center self-start rounded-full text-[0.65rem]',
                    test.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700',
                  )}
                >
                  <Fa icon={test.passed ? faCheck : faXmark} />
                </span>
                <span class={cn('min-w-0', test.passed ? 'text-slate-600' : 'font-medium')}>
                  <InlineCode text={test.desc} />
                </span>
              </div>
              <Show when={!test.passed && test.message}>
                {(message) => (
                  <div class="mt-1.5 ml-8 rounded-lg bg-red-50 px-3 py-1.5 font-mono text-sm whitespace-pre-wrap text-red-900">
                    {message()}
                  </div>
                )}
              </Show>
            </li>
          )}
        </For>
      </ul>
    </details>
  )
}
