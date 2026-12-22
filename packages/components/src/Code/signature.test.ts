import { describe, expect, test } from 'bun:test'
import { splitSignature } from './signature'

describe('the signature above the code', () => {
  test('sets apart the argument the student is typing', () => {
    const signature = splitSignature({
      label: "print(*values, sep=' ', end='\\n')",
      params: ['*values', "sep=' '", "end='\\n'"],
      index: 1,
    })
    expect(signature).toEqual({
      before: 'print(*values, ',
      argument: "sep=' '",
      after: ", end='\\n')",
    })
  })

  test('finds the argument after the parenthesis, not in the function’s name', () => {
    const signature = splitSignature({ label: 'max(m, a)', params: ['m', 'a'], index: 0 })
    expect(signature).toEqual({ before: 'max(', argument: 'm', after: ', a)' })
  })

  test('sets apart no argument when the cursor is past the last one', () => {
    const signature = splitSignature({ label: 'abs(x, /)', params: ['x', '/'], index: null })
    expect(signature).toEqual({ before: 'abs(x, /)', argument: '', after: '' })
  })
})
