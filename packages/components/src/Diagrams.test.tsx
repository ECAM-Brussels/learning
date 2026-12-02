import { render } from '@solidjs/testing-library'
import { describe, expect, test } from 'bun:test'
import { GraphDiagram, TreeDiagram, type TreeNode } from './Diagrams'

const circle = (container: HTMLElement, label: string) => {
  const text = Array.from(container.querySelectorAll('text')).find((t) => t.textContent === label)!
  const shape = text.previousElementSibling!
  return { x: Number(shape.getAttribute('cx')), y: Number(shape.getAttribute('cy')), shape, text }
}

describe('GraphDiagram', () => {
  const graph = { A: ['B', 'C'], B: ['A'], C: ['A'] }
  const positions = { A: [0, 0], B: [100, -50], C: [100, 50] } as const

  test('draws each undirected edge once, and each directed one as an arrow', () => {
    const undirected = render(() => <GraphDiagram graph={graph} positions={positions} />)
    expect(undirected.container.querySelectorAll('line')).toHaveLength(2)
    expect(undirected.container.querySelectorAll('path')).toHaveLength(0)
    const directed = render(() => (
      <GraphDiagram graph={{ A: ['B'], B: ['C'], C: [] }} positions={positions} directed />
    ))
    expect(directed.container.querySelectorAll('line')).toHaveLength(2)
    expect(directed.container.querySelectorAll('path')).toHaveLength(2)
  })

  test('colours vertices and edges, labels vertices, and lists items below', () => {
    const { container } = render(() => (
      <GraphDiagram
        graph={graph}
        positions={positions}
        colors={{ A: 'orange', B: 'blue' }}
        highlighted={[['B', 'A']]}
        labels={{ A: 0, B: 1 }}
        list={{ label: 'Queue:', items: ['B', 'C'] }}
      />
    ))
    expect(circle(container, 'A').shape.getAttribute('fill')).toBe('#eb811b')
    expect(circle(container, 'A').text.getAttribute('fill')).toBe('white')
    expect(circle(container, 'B').shape.getAttribute('fill')).toBe('#bfdbfe')
    expect(circle(container, 'C').shape.getAttribute('fill')).toBe('#f1f5f9')
    const widths = Array.from(container.querySelectorAll('line')).map((l) =>
      l.getAttribute('stroke-width'),
    )
    expect(widths.toSorted()).toEqual(['2', '5'])
    expect(container.textContent).toContain('Queue:')
    expect(container.querySelectorAll('rect')).toHaveLength(2)
    expect(container.querySelector('svg')!.getAttribute('viewBox')).toBe('-60 -80 230 240')
  })
})

describe('TreeDiagram', () => {
  const leaf = (label: string): TreeNode => ({ label })

  test('spaces leaves evenly and puts parents above the middle of their children', () => {
    const tree: TreeNode = {
      label: 'r',
      children: [leaf('a'), { label: 'n', children: [leaf('b'), leaf('c')] }],
    }
    const { container } = render(() => <TreeDiagram tree={tree} />)
    const [a, b, c, n, r] = ['a', 'b', 'c', 'n', 'r'].map((label) => circle(container, label))
    expect([a!.x, b!.x, c!.x]).toEqual([60, 180, 300])
    expect(n!.x).toBe(240)
    expect(r!.x).toBe(150)
    expect([r!.y, n!.y, b!.y]).toEqual([50, 160, 270])
  })

  test('draws a forest side by side, and keeps room for a given width and depth', () => {
    const { container } = render(() => (
      <TreeDiagram tree={[leaf('a'), leaf('b')]} width={4} depth={2} />
    ))
    expect(container.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 600 320')
    // Two leaves 1.6 apart, centred in a width of 4.
    expect([circle(container, 'a').x, circle(container, 'b').x]).toEqual([204, 396])
  })

  test('a complete tree keeps each node in its place, as in a heap', () => {
    const heap = (values: number[], i = 0): TreeNode | undefined =>
      i < values.length
        ? { label: values[i]!, children: [heap(values, 2 * i + 1), heap(values, 2 * i + 2)] }
        : undefined
    const before = render(() => <TreeDiagram tree={heap([1, 3, 5, 7])!} complete />)
    const after = render(() => <TreeDiagram tree={heap([1, 3, 5, 7, 4])!} complete />)
    for (const label of ['1', '3', '5', '7']) {
      expect(circle(after.container, label).x).toBe(circle(before.container, label).x)
    }
    expect(circle(after.container, '4').x).toBeGreaterThan(circle(after.container, '3').x)
  })

  test('shows bits on edges, colours, and boxes for longer labels', () => {
    const { container } = render(() => (
      <TreeDiagram
        tree={{
          label: 'fib(3)',
          color: 'orange',
          children: [
            { label: 'fib(2)', edge: '0' },
            { label: 'fib(1)', edge: '1' },
          ],
        }}
        shape="box"
        mono
      />
    ))
    expect(container.querySelectorAll('rect')).toHaveLength(3)
    expect(container.querySelector('rect')!.getAttribute('fill')).toBe('#eb811b')
    const bits = Array.from(container.querySelectorAll('text')).filter((t) =>
      /^[01]$/.test(t.textContent!),
    )
    expect(bits.map((t) => Number(t.getAttribute('x')))).toEqual([72, 168])
  })
})
