import { fireEvent, render, screen } from '@solidjs/testing-library'
import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from 'bun:test'
import { flush } from 'solid-js'
import { Carousel } from './Carousel'

const slides = ['Analyse', 'Géométrie', 'Python'].map((title) => ({
  title,
  content: () => <p>Exemple de {title}</p>,
}))

/** The carousel, 300 pixels wide: happy-dom lays nothing out, so the width and the scroll are given. */
function renderCarousel(props: { autoPlay?: boolean } = {}) {
  render(() => <Carousel label="Exemples" slides={slides} {...props} />)
  const track = screen.getAllByRole('group')[0]!.parentElement!
  Object.defineProperty(track, 'clientWidth', { value: 300 })
  const scrollTo = (left: number) => {
    track.scrollLeft = left
    fireEvent.scroll(track)
    flush()
  }
  track.scrollTo = ((options: ScrollToOptions) => scrollTo(options.left ?? 0)) as never
  return { swipeTo: scrollTo }
}

const click = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }))
  flush()
}

/** The titles of the slides that can be read and used. */
const shown = () =>
  Array.from(document.querySelectorAll('[role=group]:not([inert])')).map((slide) =>
    slide.getAttribute('aria-label'),
  )
const marked = () => document.querySelector('[aria-current]')?.getAttribute('aria-label')

describe('Carousel', () => {
  test('shows the first slide', () => {
    renderCarousel()
    expect(shown()).toEqual(['Analyse'])
    expect(marked()).toBe('Analyse')
  })

  test('the arrows go from slide to slide, and around at the ends', () => {
    renderCarousel()
    click('Suivant')
    expect(shown()).toEqual(['Géométrie'])
    click('Précédent')
    click('Précédent')
    expect(shown()).toEqual(['Python'])
    click('Suivant')
    expect(shown()).toEqual(['Analyse'])
  })

  test('a dot goes to its slide', () => {
    renderCarousel()
    click('Python')
    expect(shown()).toEqual(['Python'])
    expect(marked()).toBe('Python')
  })

  test('swiping marks the slide it stops on', () => {
    const { swipeTo } = renderCarousel()
    swipeTo(290)
    expect(shown()).toEqual(['Géométrie'])
    expect(marked()).toBe('Géométrie')
  })

  test('has no pause button and stays still unless asked to play', () => {
    renderCarousel()
    expect(screen.queryByRole('button', { name: 'Mettre en pause' })).toBeNull()
  })
})

describe('Carousel that plays by itself', () => {
  const { IntersectionObserver } = globalThis
  let see: (isIntersecting: boolean) => void
  beforeEach(() => {
    jest.useFakeTimers()
    globalThis.IntersectionObserver = class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        see = (isIntersecting) => {
          callback([{ isIntersecting }])
          flush()
        }
      }
      observe() {}
      disconnect() {}
    } as never
  })
  afterEach(() => {
    jest.useRealTimers()
    globalThis.IntersectionObserver = IntersectionObserver
  })

  const play = () => {
    renderCarousel({ autoPlay: true })
    flush()
    see(true)
    return screen.getByRole('region', { name: 'Exemples' })
  }
  const wait = (ms: number) => {
    jest.advanceTimersByTime(ms)
    flush()
  }

  test('shows each slide for eight seconds, and starts again after the last', () => {
    play()
    wait(7900)
    expect(shown()).toEqual(['Analyse'])
    wait(200)
    expect(shown()).toEqual(['Géométrie'])
    wait(8000)
    expect(shown()).toEqual(['Python'])
    wait(8000)
    expect(shown()).toEqual(['Analyse'])
  })

  test('waits while the reader points at it or has scrolled past it', () => {
    const carousel = play()
    fireEvent.pointerEnter(carousel)
    flush()
    wait(20_000)
    expect(shown()).toEqual(['Analyse'])
    fireEvent.pointerLeave(carousel)
    flush()
    see(false)
    wait(20_000)
    expect(shown()).toEqual(['Analyse'])
    see(true)
    wait(8000)
    expect(shown()).toEqual(['Géométrie'])
  })

  test('stays on the slide the reader picks', () => {
    play()
    click('Python')
    wait(20_000)
    expect(shown()).toEqual(['Python'])
  })

  test('the reader pauses it, and starts it again', () => {
    play()
    click('Mettre en pause')
    wait(20_000)
    expect(shown()).toEqual(['Analyse'])
    click('Lecture automatique')
    wait(8000)
    expect(shown()).toEqual(['Géométrie'])
  })

  test("stays still when the reader's system asks for less motion", () => {
    const matchMedia = spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as never)
    play()
    wait(20_000)
    expect(shown()).toEqual(['Analyse'])
    matchMedia.mockRestore()
  })
})
