import { expect, expectTypeOf, test } from 'bun:test'
import { findMistake, pickData, type Found } from './diagnosis'

const diagnosis = [
  { name: 'sign', made: false, data: { part: 'sin' } },
  { name: 'sign', made: true, data: { part: 'cos' } },
  { name: 'inside', made: false, data: { part: 'sin' } },
  { name: 'inside', made: false, data: { part: 'cos' } },
]

test('a mistake that can be made at several places is where the answer shows it, otherwise at the first', () => {
  expect(findMistake(diagnosis, 'sign')).toMatchObject({ made: true, data: { part: 'cos' } })
  expect(findMistake(diagnosis, 'inside')).toMatchObject({ made: false, data: { part: 'sin' } })
})

test('a mistake that the data do not allow is none', () => {
  expect(findMistake(diagnosis, 'constant-kept')).toBeUndefined()
})

test('each mistake gives the fields of its own data, by the names they are read as, and an unknown one is refused', () => {
  const list: (
    Found<'sign', { part: string }> | Found<'factor', { part: string; factor: number }>
  )[] = [
    { name: 'factor', made: true, data: { part: 'cos', factor: 2 } },
    { name: 'sign', made: false, data: { part: 'sin' } },
  ]
  const fields = { part: 'part', times: 'factor' } as const
  expect(pickData(list, 'factor', fields)).toEqual({ part: 'cos', times: 2 })
  expectTypeOf(pickData(list, 'factor', fields)).toEqualTypeOf<{ part: string; times: number }>()
  expectTypeOf(pickData(list, 'sign', fields)).toEqualTypeOf<{ part: string }>()
  // @ts-expect-error No mistake gives `prat`
  pickData(list, 'sign', { part: 'prat' })
  // @ts-expect-error No mistake is named `sgin`
  pickData(list, 'sgin', { part: 'part' })
})
