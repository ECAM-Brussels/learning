import { afterEach, describe, expect, test } from 'bun:test'
import { readProgress, readSequence } from './context.local'

const sequence = { url: '/page', sequenceId: 'guest' }

afterEach(() => localStorage.clear())

describe("a guest's answers, kept in their browser", () => {
  test('an answer saved before its step had data still shows, with its grade', () => {
    localStorage.setItem(
      '/page:guest:0',
      JSON.stringify([{ state: { code: 'x' }, submitted: true, correct: true }]),
    )
    expect(readSequence(sequence)[0]?.[0]).toMatchObject({ data: {}, state: { code: 'x' } })
    expect(readProgress(sequence)).toEqual({ 0: true })
  })

  test('an exercise opened without an answer has no grade yet', () => {
    localStorage.setItem('/page:guest:0', JSON.stringify([{ data: { n: 1 }, state: {} }]))
    expect(readProgress(sequence)).toEqual({ 0: null })
  })

  test('a wrong step makes the exercise wrong', () => {
    localStorage.setItem(
      '/page:guest:2',
      JSON.stringify([
        { data: {}, state: {}, submitted: true, correct: true },
        { data: {}, state: {}, submitted: true, correct: false },
      ]),
    )
    expect(readProgress(sequence)).toEqual({ 2: false })
  })

  test('something else stored under the key reads as no answer, rather than breaking the page', () => {
    localStorage.setItem('/page:guest:0', 'not JSON')
    localStorage.setItem('/page:guest:1', JSON.stringify({ not: 'a list' }))
    expect(readSequence(sequence)).toEqual({ 0: {}, 1: {} })
  })

  test("another sequence's answers stay apart", () => {
    localStorage.setItem(
      '/page:other:0',
      JSON.stringify([{ data: {}, state: {}, submitted: true }]),
    )
    expect(readSequence(sequence)).toEqual({})
  })
})
