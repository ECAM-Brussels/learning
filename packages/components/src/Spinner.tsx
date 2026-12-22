import { cn } from './classes'
import { useLang } from './Meta'

/**
 * A ring that turns while something loads, as large as `class` makes it (`size-10` by default).
 *
 * @example
 * <Boundary fallback={<Spinner />}>…</Boundary>
 */
export function Spinner(props: { class?: string }) {
  const lang = useLang()
  return (
    <div
      role="status"
      aria-label={lang() === 'en' ? 'Loading' : 'Chargement'}
      class={cn(
        'size-10 animate-spin rounded-full border-4 border-sky-300 border-t-transparent',
        props.class,
      )}
    />
  )
}
