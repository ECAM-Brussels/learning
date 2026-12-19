import { describe, expect, test } from 'bun:test'
import { createRoot } from 'solid-js'

await import('../../../packages/core/src/exercise/test.mocks')

const { byHand, complexity } = await import('./_bank')
const { matches, tokens } = await import('./_by-hand')
const { dijkstra } = await import('../05-weighted-graphs/_graphs')
const { bfs, click, dfs, prim } = await import('./_graphs-by-hand')
const { heapAfter, huffmanBits, selectActivities } = await import('./_greedy-by-hand')
const { mergePrints } = await import('./_merge-sort-by-hand')

function testBank<Id extends string>(
  name: string,
  questions: readonly Id[],
  draw: (id: Id, seed: number) => unknown,
) {
  describe(`SA4T exam bank, ${name}`, () => {
    for (const id of questions) {
      test(`${id}: every question has a well-formed answer`, () => {
        for (let seed = 0; seed < 300; seed++) {
          // Outside any page: the formulas of the question's JSX are disposed at once.
          const rendered = createRoot((dispose) => {
            const question = draw(id, seed)
            dispose()
            return question as Record<string, unknown>
          })
          if ('graph' in rendered) {
            const graph = rendered.graph as Record<string, Record<string, number>>
            const { dist } = dijkstra(graph, rendered.start as string)
            expect(Object.keys(dist).length).toBe(Object.keys(graph).length)
            continue
          }
          const answer = rendered.answer as string
          if ('choices' in rendered) {
            expect(Object.keys(rendered.choices as object)).toContain(answer)
            continue
          }
          expect(answer).not.toMatch(/NaN|undefined|Infinity/)
          expect(tokens(answer).length).toBeGreaterThan(0)
          expect(matches(answer, answer, rendered.mode as 'order')).toBe(true)
        }
      })
    }
  })
}

testBank('by hand', byHand.questions, (id, seed) =>
  byHand.render(byHand.generate({ questions: [id] }, seed)),
)
testBank('complexity', complexity.questions, (id, seed) =>
  complexity.render(complexity.generate({ questions: [id] }, seed)),
)

describe('answers', () => {
  test('orders, sets and numbers', () => {
    expect(matches('a c b', 'A, C, B', 'order')).toBe(true)
    expect(matches('A, B, C', 'A, C, B', 'order')).toBe(false)
    expect(matches('C A', 'A, C', 'set')).toBe(true)
    expect(matches('0.25, 1/2, 0.333', '1/4, 1/2, 1/3', 'numbers')).toBe(true)
    expect(matches('1/4, 1/2', '1/4, 1/2, 1/3', 'numbers')).toBe(false)
    expect(matches('[1, 4] [2, 3]', '[1, 4] [2, 3]', 'numbers')).toBe(true)
    expect(matches('-3, 2', '-3, 2', 'numbers')).toBe(true)
  })
})

describe('algorithms', () => {
  const grid = {
    A: ['B', 'D'],
    B: ['A', 'C', 'E'],
    C: ['B', 'F'],
    D: ['A', 'E'],
    E: ['B', 'D', 'F'],
    F: ['C', 'E'],
  }

  test('BFS and DFS follow the lists, as in session 4', () => {
    expect(bfs(grid, 'A').join(' ')).toBe('A B D C E F')
    expect(dfs(grid, 'A').join(' ')).toBe('A B C F E D')
  })

  test('Prim adds the lightest edge out of the tree', () => {
    const graph = {
      A: { B: 3, D: 1 },
      B: { A: 3, C: 2, E: 5 },
      C: { B: 2, F: 4 },
      D: { A: 1, E: 6 },
      E: { B: 5, D: 6, F: 7 },
      F: { C: 4, E: 7 },
    }
    expect(prim(graph)).toEqual({ tree: ['A', 'D', 'B', 'C', 'F', 'E'], total: 15 })
  })

  test('one click of the random surfer, in 72nds', () => {
    // The web of session 6, from page 1.
    expect(
      click({ 1: ['2', '3'], 2: ['3'], 3: ['1', '4'], 4: ['1', '2', '3'] }, [12, 0, 0, 0]),
    ).toEqual([0, 36, 36, 0])
  })

  test('Huffman, heaps, activities and merge sort', () => {
    expect(huffmanBits([5, 9, 12, 13, 16, 45])).toBe(224)
    expect(heapAfter([5, 3, 2, 1, 4], 0)).toEqual([1, 2, 3, 5, 4])
    expect(heapAfter([5, 3, 2, 1, 4], 1)).toEqual([2, 4, 3, 5])
    expect(
      selectActivities([
        [1, 4],
        [3, 5],
        [0, 6],
        [5, 7],
        [3, 9],
        [5, 9],
      ]),
    ).toEqual(['A', 'D'])
    expect(mergePrints([4, 1, 3, 2])).toEqual(['[4] [1]', '[3] [2]', '[1, 4] [2, 3]'])
  })
})
