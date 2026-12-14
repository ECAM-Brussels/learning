import { render } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { Figure } from './Figure'

const viewBox = (container: HTMLElement) => container.querySelector('svg')!.getAttribute('viewBox')

/** Each label's box, as numbers, and how its content is aligned. */
const labels = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('foreignObject')).map((box) => {
    const div = box.firstElementChild as HTMLElement
    return {
      x: Number(box.getAttribute('x')),
      y: Number(box.getAttribute('y')),
      width: Number(box.getAttribute('width')),
      height: Number(box.getAttribute('height')),
      justify: div.style.justifyContent,
      align: div.style.alignItems,
      text: div.textContent,
    }
  })

describe('Figure', () => {
  test('shows the points of fit, with padding pixels around, y upwards', () => {
    const { container } = render(() => (
      <Figure
        fit={[
          [0, 0],
          [4, 3],
        ]}
        unit={10}
        padding={5}
        label="test"
      />
    ))
    expect(viewBox(container)).toBe('-5 -35 50 40')
  })

  test('adds margin units around, rounded out to whole units with wholeUnits', () => {
    const { container } = render(() => (
      <Figure
        fit={[
          [0.5, 0.5],
          [2.2, 1],
        ]}
        margin={1}
        wholeUnits
        unit={10}
        padding={0}
        label="test"
      />
    ))
    expect(viewBox(container)).toBe('-10 -20 50 30')
  })

  test('takes smaller units when the figure would be wider than size', () => {
    const { container } = render(() => (
      <Figure
        fit={[
          [0, 0],
          [10, 0],
        ]}
        unit={40}
        size={200}
        padding={0}
        label="test"
      />
    ))
    expect(viewBox(container)).toBe('0 0 200 0')
  })

  test("labels a polygon's sides and vertices outside it, each anchored by its near side", () => {
    const { container } = render(() => (
      <Figure
        fit={[
          [0, 0],
          [4, 3],
        ]}
        unit={10}
        label="test"
      >
        <Figure.Polygon
          points={[
            [0, 0],
            [4, 0],
            [0, 3],
          ]}
          sides={['4', undefined, '3']}
          names={['C', 'B', 'A']}
        />
      </Figure>
    ))
    const [bottom, left, C] = labels(container)
    // Below the side along the x-axis, which is at y = 0 in pixels: the label starts under it.
    expect(bottom).toMatchObject({ y: 5, align: 'start', justify: 'center' })
    // Left of the side along the y-axis, at x = 0: the label ends before it, whatever its width.
    expect(left!.x + left!.width).toBe(-5)
    expect(left!.justify).toBe('end')
    // The vertex at the origin, away from the centre: below and to the left.
    expect(C).toMatchObject({ justify: 'end', align: 'start' })
  })

  test('writes a length beside a segment, away from a point', () => {
    const { container } = render(() => (
      <Figure
        fit={[
          [0, 0],
          [2, 2],
        ]}
        unit={10}
        label="test"
      >
        <Figure.Length from={[0, 0]} to={[2, 0]} awayFrom={[1, -1]}>
          a + b
        </Figure.Length>
      </Figure>
    ))
    const [length] = labels(container)
    // Away from a point below the segment: above it, ending 5 pixels over it.
    expect(length!.y + length!.height).toBe(-5)
    expect(length!.align).toBe('end')
  })

  test('draws a grid line every step and the axes, numbered except at the origin', () => {
    const { container } = render(() => (
      <Figure
        fit={[
          [-1, -1],
          [2, 1],
        ]}
        unit={20}
        label="test"
      >
        <Figure.Grid />
        <Figure.Axes />
      </Figure>
    ))
    // 4 vertical lines and 3 horizontal ones, then the 2 axes.
    expect(container.querySelectorAll('line')).toHaveLength(9)
    const numbers = Array.from(container.querySelectorAll('text')).map((t) => t.textContent)
    expect(numbers).toEqual(['−1', '1', '2', '−1', '1', '0'])
  })

  test('fills a polygon with water from the bottom up, its surface level however it is turned', () => {
    const water = (points: [number, number][], level: number) => {
      const { container } = render(() => (
        <Figure fit={points} unit={10} label="test">
          <Figure.Water points={points} level={level} />
        </Figure>
      ))
      const d = container.querySelector('path[fill-opacity]')?.getAttribute('d') ?? ''
      container.remove()
      return d
        .split(/[MLZ]/)
        .filter((pair) => pair.trim())
        .map((pair) =>
          pair
            .trim()
            .split(' ')
            .map((n) => Math.round(Number(n) * 10) / 10 || 0),
        )
    }
    const square: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]
    expect(water(square, 0.25)).toEqual([
      [0, 0],
      [10, 0],
      [10, -2.5],
      [0, -2.5],
    ])
    const diamond: [number, number][] = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]
    expect(water(diamond, 0.5).map(([, y]) => y)).toEqual([10, 0, 0])
    expect(water(square, 0)).toEqual([])
  })
})
