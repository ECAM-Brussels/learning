import { expect, test } from 'bun:test'

// Before any exercise, so that they load with the mocks.
await import('../../../../packages/core/src/exercise/test.mocks')

export const drawsWholeNumbers = (generators: Record<string, () => object>) => {
  for (const [name, generate] of Object.entries(generators)) {
    test(`${name}: draws whole numbers, 300 times`, () => {
      for (let i = 0; i < 300; i++) {
        const data = generate()
        // A letter, such as t in a component, is an unknown that the question names.
        const numbers = Object.values(data)
          .flat()
          .filter((value) => typeof value !== 'string')
        expect({ data, wholeNumbers: numbers.every(Number.isInteger) }).toMatchObject({
          wholeNumbers: true,
        })
      }
    })
  }
}
