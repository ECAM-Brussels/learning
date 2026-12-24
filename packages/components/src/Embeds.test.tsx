import { render, screen } from '@solidjs/testing-library'
import { afterEach, beforeEach, describe, expect, type Mock, spyOn, test } from 'bun:test'
import { Card } from './Card'
import { Geogebra } from './Geogebra'
import { Video } from './Video'
import { Youtube } from './Youtube'

const iframe = (container: HTMLElement) => container.querySelector('iframe')!

// happy-dom reports every iframe it refuses to load.
let consoleError: Mock<typeof console.error>
beforeEach(() => {
  consoleError = spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => consoleError.mockRestore())

describe('Card', () => {
  test('links its image and content', () => {
    render(() => (
      <Card image="/cover.png" href="/course">
        Cours
      </Card>
    ))
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', '/course')
    expect(link).toHaveTextContent('Cours')
    expect(link.querySelector('img')).toHaveAttribute('src', '/cover.png')
  })
})

describe('Youtube', () => {
  test('embeds a watch link at 560×315 by default', () => {
    const { container } = render(() => <Youtube src="https://www.youtube.com/watch?v=abc" />)
    expect(iframe(container)).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/abc')
    expect(iframe(container)).toHaveAttribute('width', '560')
    expect(iframe(container)).toHaveAttribute('height', '315')
  })

  test('keeps embed links and scales its size by zoom', () => {
    const { container } = render(() => (
      <Youtube src="https://www.youtube.com/embed/abc" width={400} height={200} zoom={1.5} />
    ))
    expect(iframe(container)).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/abc')
    expect(iframe(container)).toHaveAttribute('width', '600')
    expect(iframe(container)).toHaveAttribute('height', '300')
  })

  test.each([
    ['https://youtu.be/abc-_1?t=90', 'abc-_1?start=90'],
    ['https://www.youtube.com/shorts/abc', 'abc'],
    ['https://www.youtube.com/watch?v=abc&t=1m30s&list=xyz', 'abc?start=90'],
    ['https://youtube.com/embed/abc?start=12', 'abc?start=12'],
  ])('plays the video of %s from its start time', (src, embedded) => {
    const { container } = render(() => <Youtube src={src} />)
    expect(iframe(container)).toHaveAttribute(
      'src',
      `https://www.youtube-nocookie.com/embed/${embedded}`,
    )
  })

  test.each([
    'javascript:alert(1)',
    'https://example.com/watch?v=abc',
    'https://www.youtube.com/watch?v=a"b',
    'not an address',
  ])('shows an error instead of a frame for %s, which is no video of YouTube', (src) => {
    const { container } = render(() => <Youtube src={src} />)
    expect(container.querySelector('iframe')).toBeNull()
    expect(container).toHaveTextContent("Cette adresse n'est pas celle d'une vidéo YouTube")
  })
})

describe('Geogebra', () => {
  test('embeds the material at 900×600 by default', () => {
    const { container } = render(() => <Geogebra id="abc" />)
    expect(iframe(container)).toHaveAttribute('width', '900')
    expect(iframe(container)).toHaveAttribute('height', '600')
    expect(iframe(container).getAttribute('src')).toBe(
      'https://www.geogebra.org/material/iframe/id/abc/width/900/height/600/ai/false/smb/false/stb/false',
    )
  })

  test('sizes the iframe and the material alike', () => {
    const { container } = render(() => (
      <Geogebra id="abc" width={300} height={200} class="mx-auto" />
    ))
    expect(iframe(container)).toHaveAttribute('width', '300')
    expect(iframe(container)).toHaveAttribute('height', '200')
    expect(iframe(container)).toHaveClass('mx-auto')
    expect(iframe(container).getAttribute('src')).toContain('/id/abc/width/300/height/200/')
  })

  test('may not replace the page it is on', () => {
    const { container } = render(() => <Geogebra id="abc" />)
    expect(iframe(container).getAttribute('sandbox')).not.toContain('allow-top-navigation')
    expect(iframe(container).getAttribute('sandbox')).toContain('allow-scripts')
  })

  test.each(['../../evil', 'abc?x=1', 'a/b'])(
    'shows an error instead of a frame for the identifier %s',
    (id) => {
      const { container } = render(() => <Geogebra id={id} />)
      expect(container.querySelector('iframe')).toBeNull()
      expect(container).toHaveTextContent(
        "Cet identifiant n'est pas celui d'une appliquette GeoGebra",
      )
    },
  )
})

describe('Video', () => {
  test('plays the video with its narration as captions, loading nothing until played', () => {
    const video = { src: '/videos/abc.mp4', captions: '/videos/abc.vtt' }
    const { container } = render(() => <Video video={video} class="mx-auto" />)
    const element = container.querySelector('video')!
    expect(element).toHaveAttribute('src', '/videos/abc.mp4')
    expect(element).toHaveAttribute('preload', 'none')
    expect(element).toHaveClass('mx-auto')
    expect(element.querySelector('track')).toHaveAttribute('src', '/videos/abc.vtt')
  })
})
