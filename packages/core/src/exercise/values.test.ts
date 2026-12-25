import { describe, expect, test } from 'bun:test'
import { compileValues, type ComputeValues } from './values'

type Types = {
  data: { a: number }
  dataInput: { a: number }
  inputs: { answer: string }
  draft: { answer?: string }
  inputNames: 'answer'
}

/** A promise and the function that resolves it, to decide when a value is ready. */
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

const compile = <B, A>(compute: ComputeValues<Types, B, A>) => compileValues(compute)

describe('values', () => {
  test('computes the values asked from the data, and those answered from the answer too', async () => {
    const { asked, answered } = compile((v) =>
      v
        .asked('double', ({ a }) => a * 2)
        .answered('right', ({ answer, double }) => Number(answer) === double),
    )
    const found = await asked!({ data: { a: 3 } })
    expect(found).toEqual({ double: 6 })
    expect(await answered!({ ...found, data: { a: 3 }, inputs: { answer: '6' } })).toEqual({
      right: true,
    })
  })

  test('starts values that read nothing of each other at once', async () => {
    const started: string[] = []
    const first = deferred<number>()
    const { asked } = compile((v) =>
      v
        .asked('slow', () => {
          started.push('slow')
          return first.promise
        })
        .asked('fast', () => {
          started.push('fast')
          return 2
        }),
    )
    const result = asked!({ data: { a: 1 } })
    await Promise.resolve()
    expect(started).toEqual(['slow', 'fast'])
    first.resolve(1)
    expect(await result).toEqual({ slow: 1, fast: 2 })
  })

  test('waits for the values a value reads before computing it', async () => {
    const first = deferred<number>()
    const { asked } = compile((v) =>
      v.asked('base', () => first.promise).asked('next', ({ base }) => base + 1),
    )
    const result = asked!({ data: { a: 1 } })
    first.resolve(10)
    expect(await result).toEqual({ base: 10, next: 11 })
  })

  test('fails with the error of a value that a value reads, and that it reads after an await', async () => {
    const { asked } = compile((v) =>
      v
        .asked('broken', (): number => {
          throw new Error('not a polynomial')
        })
        .asked('late', async ({ a }) => {
          await Promise.resolve()
          return a
        })
        .asked('reader', async (scope) => {
          await Promise.resolve()
          return scope.late + scope.broken
        }),
    )
    await expect(asked!({ data: { a: 1 } })).rejects.toThrow('not a polynomial')
  })

  test('refuses at run time a value read before it is declared, as its type does', async () => {
    const { asked } = compile((v) =>
      v
        // @ts-expect-error -- `later` is declared after it.
        .asked('early', ({ later }) => later as unknown)
        .asked('later', () => 1),
    )
    await expect(asked!({ data: { a: 1 } })).rejects.toThrow(
      'The value early reads later, declared after it',
    )
  })

  test('leaves out a moment without values', () => {
    const { asked, answered } = compile((v) => v.answered('length', ({ answer }) => answer.length))
    expect(asked).toBeUndefined()
    expect(answered).toBeDefined()
  })
})
