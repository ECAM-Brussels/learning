import { describe, expect, test } from 'bun:test'
import {
  changesGradeSince,
  currentVersion,
  isAnotherStep,
  migrateSaved,
  type Migration,
} from './migrate'

/** A step that renamed its input `answer` to `attempt`, then started saving its numbers as strings. */
const migrations: Migration[] = [
  ({ data, state: { answer, ...state } }) => ({ data, state: { ...state, attempt: answer } }),
  {
    migrate: ({ data, state }) => ({ data: { a: String((data as { a: number }).a) }, state }),
    changesGrade: true,
  },
]

describe('a saved answer', () => {
  test('saved before versions were, is read through every migration', () => {
    expect(migrateSaved(migrations, { data: { a: 1 }, state: { answer: 'x' } })).toEqual({
      data: { a: '1' },
      state: { attempt: 'x' },
      version: 3,
    })
  })

  test('is migrated only from the version it was saved with', () => {
    expect(
      migrateSaved(migrations, { data: { a: 1 }, state: { attempt: 'x' }, version: 2 }),
    ).toEqual({ data: { a: '1' }, state: { attempt: 'x' }, version: 3 })
    const current = { data: { a: '1' }, state: { attempt: 'x' }, version: 3 }
    expect(migrateSaved(migrations, current)).toEqual(current)
  })

  test('of a step that never changed, is read as saved', () => {
    expect(migrateSaved(undefined, { data: { a: 1 }, state: {} })).toEqual({
      data: { a: 1 },
      state: {},
      version: 1,
    })
  })

  test('saved by a newer version than the page reading it, is left as it is', () => {
    const newer = { data: { a: '1' }, state: {}, version: 4 }
    expect(migrateSaved(migrations, newer)).toEqual(newer)
  })

  test('keeps what it records besides its data and answer', () => {
    expect(migrateSaved(migrations, { data: { a: 1 }, state: {}, correct: true })).toMatchObject({
      correct: true,
    })
  })
})

describe('a step', () => {
  test('is at version 1, and one more for each migration', () => {
    expect(currentVersion()).toBe(1)
    expect(currentVersion(migrations)).toBe(3)
  })

  test('tells when a migration changed what is right, for a teacher to regrade', () => {
    expect(changesGradeSince(migrations, 1)).toBe(true)
    expect(changesGradeSince(migrations.slice(0, 1), 1)).toBe(false)
    expect(changesGradeSince(migrations, 3)).toBe(false)
  })

  test('reads an answer to another named exercise as none, and one saved without a name as its own', () => {
    expect(isAnotherStep({ stepName: 'math/Simple' }, 'math/algebra/Factor')).toBe(true)
    expect(isAnotherStep({ stepName: 'math/algebra/Factor' }, 'math/algebra/Factor')).toBe(false)
    expect(isAnotherStep({ stepName: null }, 'math/algebra/Factor')).toBe(false)
    expect(isAnotherStep({ stepName: 'math/Simple' }, undefined)).toBe(false)
  })
})
