import { describe, expect, test } from 'bun:test'
import { createRoot } from 'solid-js'

await import('../../../packages/core/src/exercise/test.mocks')

const { bank } = await import('./_bank')

/** A question outside any page: the formulas of its JSX are disposed at once. */
const drawOnce = <T,>(draw: () => T) =>
  createRoot((dispose) => {
    const question = draw()
    dispose()
    return question
  })

describe('MN1M question bank', () => {
  for (const kind of bank.questions) {
    // 300 draws of each question: CI, running every package's tests at once, takes more than Bun's five seconds.
    test(`${kind}: the answer is always one of three or four choices`, () => {
      for (let seed = 0; seed < 300; seed++) {
        const data = bank.generate({ questions: [kind] }, seed)
        const { choices, answer } = drawOnce(() => bank.render(data))
        if (answer === undefined) throw new Error(`${kind} must declare its answer`)
        const keys = choices instanceof Map ? [...choices.keys()] : Object.keys(choices)
        // Bun types its asymmetric matchers as any.
        const contains = expect.arrayContaining([answer].flat()) as unknown
        expect({ data, keys }).toMatchObject({ keys: contains })
        expect(keys.length).toBeWithin(3, 5)
        expect(keys.join('|')).not.toMatch(/NaN|undefined|Infinity/)
      }
    }, 30_000)
  }
})
