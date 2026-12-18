import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { flush } from 'solid-js'
import { Carousel } from './Carousel'

const slides = ['Analyse', 'Géométrie', 'Python'].map((title) => ({
  title,
  content: () => <p>Exemple de {title}</p>,
}))

/** The carousel, 300 pixels wide: happy-dom lays nothing out, so the width and the scroll are given. */
function renderCarousel() {
  render(() => <Carousel label="Exemples" slides={slides} />)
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
})
