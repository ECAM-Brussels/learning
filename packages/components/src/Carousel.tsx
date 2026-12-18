import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons'
import { dynamic } from '@solidjs/web'
import { createSignal, For, type Component } from 'solid-js'
import { Fa } from './Fa'
import { cn, tw } from './classes'

export type CarouselSlide = { title: string; content: Component }

/**
 * Slides side by side, one shown at a time, as high as the highest:
 * the reader swipes, or uses the arrows and the dots. It never moves by itself.
 * For slides to present, use a `Deck`.
 *
 * @example
 * <Carousel
 *   label="Exemples"
 *   slides={[
 *     { title: 'Analyse', content: Derivative },
 *     { title: 'Géométrie', content: Pythagoras },
 *   ]}
 * />
 */
export function Carousel(props: {
  /** What the slides are, for screen readers. */
  label: string
  slides: CarouselSlide[]
  class?: string
  /** Classes of each slide, such as its padding: what overflows a slide is cut. */
  slideClass?: string
}) {
  let track!: HTMLDivElement
  const [current, setCurrent] = createSignal(0, { name: 'carousel-current' })
  // Scrolling alone changes the current slide, so that swipes and buttons agree.
  const show = (index: number) => {
    const count = props.slides.length
    track.scrollTo({ left: ((index + count) % count) * track.clientWidth })
  }
  const arrow = tw`flex size-9 cursor-pointer items-center justify-center rounded-full text-sm text-slate-500 hover:bg-slate-100 hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:outline-none`
  return (
    <section
      aria-roledescription="carrousel"
      aria-label={props.label}
      class={cn('min-w-0', props.class)}
    >
      <div
        ref={track}
        class="scrollbar-none flex snap-x snap-mandatory overflow-x-auto motion-safe:scroll-smooth"
        onScroll={() => setCurrent(Math.round(track.scrollLeft / track.clientWidth))}
      >
        <For each={props.slides}>
          {(slide, index) => {
            const Content = dynamic(() => slide.content)
            return (
              <div
                role="group"
                aria-label={slide.title}
                inert={index() !== current()}
                class={cn('w-full shrink-0 snap-start snap-always', props.slideClass)}
              >
                <Content />
              </div>
            )
          }}
        </For>
      </div>
      <div class="flex items-center justify-between gap-4 border-t border-slate-100 px-4 py-2">
        <p aria-live="polite" class="text-sm text-slate-500">
          {props.slides[current()]?.title}
        </p>
        <div class="flex items-center">
          <button
            type="button"
            aria-label="Précédent"
            class={arrow}
            onClick={() => show(current() - 1)}
          >
            <Fa icon={faChevronLeft} />
          </button>
          <For each={props.slides}>
            {(slide, index) => (
              <button
                type="button"
                aria-label={slide.title}
                aria-current={index() === current() ? 'true' : undefined}
                class="group flex size-6 cursor-pointer items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:outline-none"
                onClick={() => show(index())}
              >
                <span class="size-2 rounded-full bg-slate-300 transition-colors group-hover:bg-sky-500 group-aria-current:bg-sky-800" />
              </button>
            )}
          </For>
          <button
            type="button"
            aria-label="Suivant"
            class={arrow}
            onClick={() => show(current() + 1)}
          >
            <Fa icon={faChevronRight} />
          </button>
        </div>
      </div>
    </section>
  )
}
