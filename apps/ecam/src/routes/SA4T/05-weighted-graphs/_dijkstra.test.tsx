import { describe, expect, test } from 'bun:test'

await import('../../../../../../packages/core/src/exercise/test.mocks')

const { isDijkstraOrder, parseOrder, PRACTICE, wrongDistances } = await import('./_dijkstra')

describe('Dijkstra by hand', () => {
  test('accepts the order and distances of the practice graph, however the order is written', () => {
    expect(isDijkstraOrder(PRACTICE, 'A', parseOrder('A, C, B, E, D, F'))).toBe(true)
    expect(isDijkstraOrder(PRACTICE, 'A', parseOrder('a c b e d f'))).toBe(true)
    expect(isDijkstraOrder(PRACTICE, 'A', parseOrder('A → C → B → E → D → F'))).toBe(true)
    const distances = { A: '0', B: '5', C: '3', D: '8', E: ' 7', F: '13' }
    expect(wrongDistances(PRACTICE, 'A', distances)).toEqual([])
  })

  test('rejects an order that takes a farther vertex first, or stops early', () => {
    expect(isDijkstraOrder(PRACTICE, 'A', parseOrder('A B C E D F'))).toBe(false)
    expect(isDijkstraOrder(PRACTICE, 'A', parseOrder('A C B D E F'))).toBe(false)
    expect(isDijkstraOrder(PRACTICE, 'A', parseOrder('A C B E D'))).toBe(false)
    expect(isDijkstraOrder(PRACTICE, 'A', parseOrder('A C B E D F F'))).toBe(false)
  })

  test('accepts either vertex on a tie', () => {
    const tie = { S: { X: 1, Y: 1 }, X: { S: 1 }, Y: { S: 1 } }
    expect(isDijkstraOrder(tie, 'S', ['S', 'X', 'Y'])).toBe(true)
    expect(isDijkstraOrder(tie, 'S', ['S', 'Y', 'X'])).toBe(true)
  })

  test('names the vertices whose distance is wrong or missing', () => {
    expect(wrongDistances(PRACTICE, 'A', { A: '0', B: '7', C: '3', D: '9', E: '7' })).toEqual([
      'B',
      'D',
      'F',
    ])
  })
})
