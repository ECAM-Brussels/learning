import { cn } from './classes'
import { useLang } from './Meta'

/**
 * A ring that turns while something loads, as large as `class` makes it (`size-10` by default).
 * `decorative` beside a text that says what loads, as `Pending` shows it, which then speaks for it.
 *
 * @example
 * <Boundary fallback={<Spinner />}>…</Boundary>
 */
export function Spinner(props: { class?: string; decorative?: boolean }) {
  const lang = useLang()
  return (
    <div
      role={props.decorative ? undefined : 'status'}
      aria-hidden={props.decorative ? 'true' : undefined}
      aria-label={props.decorative ? undefined : lang() === 'en' ? 'Loading' : 'Chargement'}
      class={cn(
        'size-10 animate-spin rounded-full border-4 border-sky-300 border-t-transparent',
        props.class,
      )}
    />
  )
}
