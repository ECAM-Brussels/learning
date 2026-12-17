import { expect, test } from 'bun:test'

// Before any exercise, so that they load with the mocks.
await import('../../../../packages/core/src/exercise/test.mocks')

export const drawsWholeNumbers = (generators: Record<string, () => object>) => {
  for (const [name, generate] of Object.entries(generators)) {
    test(`${name}: draws whole numbers, 300 times`, () => {
      for (let i = 0; i < 300; i++) {
        const data = generate()
        const values = Object.values(data).flat()
        expect({ data, wholeNumbers: values.every(Number.isInteger) }).toMatchObject({
          wholeNumbers: true,
        })
      }
    })
  }
}
