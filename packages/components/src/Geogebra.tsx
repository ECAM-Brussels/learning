import { Show } from 'solid-js'
import { cn } from './classes'

type GeogebraProps = {
  class?: string
  /** In pixels, 600 by default. */
  height?: number
  /** The applet's identifier: the end of its address, `geogebra.org/m/G2yWterN`. */
  id: string
  /** In pixels, 900 by default. */
  width?: number
}

/**
 * A GeoGebra applet, by its identifier: for a ready-made animation, simpler than a `Board`.
 * Its frame may run the applet's scripts and open windows, but not replace the page.
 *
 * @example
 * <Geogebra id="G2yWterN" width={800} height={600} />
 */
export function Geogebra(props: GeogebraProps) {
  const width = () => Math.round(props.width ?? 900)
  const height = () => Math.round(props.height ?? 600)
  return (
    <Show
      // Only an identifier: the address is built from it, and leads nowhere else on geogebra.org.
      when={/^[A-Za-z0-9]+$/.test(props.id)}
      fallback={
        <p class="text-red-700">
          Cet identifiant n'est pas celui d'une appliquette GeoGebra{'\u00a0'}: {props.id}
        </p>
      }
    >
      <iframe
        class={cn('max-w-full', props.class)}
        width={width()}
        height={height()}
        loading="lazy"
        allowfullscreen
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        src={`https://www.geogebra.org/material/iframe/id/${props.id}/width/${width()}/height/${height()}/ai/false/smb/false/stb/false`}
      />
    </Show>
  )
}
