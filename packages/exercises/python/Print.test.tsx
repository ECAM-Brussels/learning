import { grade } from '@learning/core/testing'
import { describe, expect, setDefaultTimeout, test } from 'bun:test'
import { Print } from './Print'

setDefaultTimeout(120_000)

describe('Print', () => {
  const question = { message: 'Vive Python' }

  test('a student whose program prints the message is right, case aside', async () => {
    expect(await grade(Print, question, { code: /* python */ `print('vive python')` })).toBe(true)
  })

  test('a student whose program prints something else, or nothing, is wrong', async () => {
    expect(await grade(Print, question, { code: /* python */ `print('Hello world')` })).toBe(false)
    expect(await grade(Print, question, { code: /* python */ `x = 'Vive Python'` })).toBe(false)
  })
})
