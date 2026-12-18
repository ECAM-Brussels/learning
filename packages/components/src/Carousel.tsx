import { faChevronLeft, faChevronRight, faPause, faPlay } from '@fortawesome/free-solid-svg-icons'
import { dynamic } from '@solidjs/web'
import { createEffect, createSignal, For, onSettled, Show, type Component } from 'solid-js'
import { Fa } from './Fa'
import { cn, tw } from './classes'

export type CarouselSlide = { title: string; content: Component }

/** How long a slide shows before the next one, in milliseconds: enough to read an exercise. */
const READING_TIME = 8000

/**
 * Slides side by side, one shown at a time, as high as the highest:
 * the reader swipes, or uses the arrows and the dots.
 * With `autoPlay`, it also moves by itself, until the reader picks a slide or pauses it,
 * and waits while they point at it, reach it with the keyboard or can't see it.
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
  /** Whether slides follow one another by themselves, unless the reader's system asks for less motion. */
  autoPlay?: boolean
  class?: string
  /** Classes of each slide, such as its padding: what overflows a slide is cut. */
  slideClass?: string
}) {
  let section!: HTMLElement
  let track!: HTMLDivElement
  const [current, setCurrent] = createSignal(0, { name: 'carousel-current' })
  // Scrolling alone changes the current slide, so that swipes and buttons agree.
  const show = (index: number) => {
    const count = props.slides.length
    track.scrollTo({ left: ((index + count) % count) * track.clientWidth })
  }
  const [playing, setPlaying] = createSignal(() => props.autoPlay ?? false, {
    name: 'carousel-playing',
  })
  const [pointed, setPointed] = createSignal(false, { name: 'carousel-pointed' })
  const [focused, setFocused] = createSignal(false, { name: 'carousel-focused' })
  const [visible, setVisible] = createSignal(false, { name: 'carousel-visible' })
  const pick = (index: number) => {
    setPlaying(false)
    show(index)
  }
  onSettled(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false)
    let onScreen = false
    const update = () => setVisible(onScreen && !document.hidden)
    const observer = new IntersectionObserver(
      (entries) => {
        onScreen = entries.at(-1)?.isIntersecting ?? false
        update()
      },
      { threshold: 0.5 },
    )
    observer.observe(section)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  })
  createEffect(
    () => playing() && visible() && !pointed() && !focused() && { next: current() + 1 },
    (turn) => {
      if (!turn) return
      const timer = setTimeout(() => show(turn.next), READING_TIME)
      return () => clearTimeout(timer)
    },
    { name: 'carousel-auto-play' },
  )
  const arrow = tw`flex size-9 cursor-pointer items-center justify-center rounded-full text-sm text-slate-500 hover:bg-slate-100 hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:outline-none`
  return (
    <section
      ref={section}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      // A button clicked with the mouse keeps the focus: only the keyboard's holds the slide.
      onFocusIn={(event) => setFocused(event.target.matches(':focus-visible'))}
      onFocusOut={() => setFocused(false)}
      aria-roledescription="carrousel"
      aria-label={props.label}
      class={cn('min-w-0', props.class)}
    >
      <div
        ref={track}
        class="scrollbar-none flex snap-x snap-mandatory overflow-x-auto motion-safe:scroll-smooth"
        onPointerDown={() => setPlaying(false)}
        onWheel={(event) => {
          if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) setPlaying(false)
        }}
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
        <p aria-live={playing() ? 'off' : 'polite'} class="text-sm text-slate-500">
          {props.slides[current()]?.title}
        </p>
        <div class="flex items-center">
          <Show when={props.autoPlay}>
            <button
              type="button"
              aria-label={playing() ? 'Mettre en pause' : 'Lecture automatique'}
              class={arrow}
              onClick={() => setPlaying((playing) => !playing)}
            >
              <Fa icon={playing() ? faPause : faPlay} />
            </button>
          </Show>
          <button
            type="button"
            aria-label="Précédent"
            class={arrow}
            onClick={() => pick(current() - 1)}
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
                onClick={() => pick(index())}
              >
                <span class="size-2 rounded-full bg-slate-300 transition-colors group-hover:bg-sky-500 group-aria-current:bg-sky-800" />
              </button>
            )}
          </For>
          <button
            type="button"
            aria-label="Suivant"
            class={arrow}
            onClick={() => pick(current() + 1)}
          >
            <Fa icon={faChevronRight} />
          </button>
        </div>
      </div>
    </section>
  )
}
