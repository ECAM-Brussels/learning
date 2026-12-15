import { fireEvent, screen } from '@solidjs/testing-library'
import { expect, test } from 'bun:test'

await import('../../../../../../../packages/core/src/exercise/test.mocks')

if (!('IntersectionObserver' in globalThis))
  Object.assign(globalThis, {
    IntersectionObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
    },
  })

export const stored = (id: string) =>
  (
    JSON.parse(localStorage.getItem(`/:${id}:0`) ?? 'null') as
      { state: unknown; data: unknown; correct?: boolean }[] | null
  )?.[0]
export const choose = (label: string) => fireEvent.click(screen.getAllByLabelText(label).at(-1)!)
export const submit = () =>
  fireEvent.click(screen.getAllByRole('button', { name: 'Soumettre' }).at(-1)!)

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
