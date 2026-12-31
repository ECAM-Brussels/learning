import { expect, test } from 'bun:test'
import { findMistake } from './diagnosis'

const diagnosis = [
  { name: 'sign', part: 'sin', made: false },
  { name: 'sign', part: 'cos', made: true },
  { name: 'inside', part: 'sin', made: false },
  { name: 'inside', part: 'cos', made: false },
]

test('a mistake that can be made at several places is where the answer shows it, otherwise at the first', () => {
  expect(findMistake(diagnosis, 'sign')).toMatchObject({ part: 'cos', made: true })
  expect(findMistake(diagnosis, 'inside')).toMatchObject({ part: 'sin', made: false })
})

test('a mistake that the data do not allow is none', () => {
  expect(findMistake(diagnosis, 'constant-kept')).toBeUndefined()
})
