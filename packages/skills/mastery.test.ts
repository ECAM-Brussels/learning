import { describe, expect, it } from 'bun:test'
import { defineView, isNext, masteryOf } from './index'

const view = defineView({ skills: ['numerical/differentiation', 'numerical/newton-raphson'] })
const AD = 'numerical/automatic-differentiation'
const root = 'numerical/newton-raphson/root'

describe('masteryOf', () => {
  it('sums up a group from its skills, however deep', () => {
    const group = 'numerical/differentiation'
    expect(masteryOf(group, {}, view)).toEqual({ state: 'todo', mastered: 0, total: 5 })
    expect(masteryOf(group, { [`${AD}/tangent`]: 'mastered' }, view)).toMatchObject({
      state: 'started',
      mastered: 1,
    })
    const both = { [root]: 'mastered', 'numerical/newton-raphson/minimum': 'mastered' } as const
    expect(masteryOf('numerical/newton-raphson', both, view).state).toBe('mastered')
  })
})

describe('isNext', () => {
  it('is a skill not yet mastered whose prerequisites in the view are', () => {
    // Its only prerequisite, derivatives, is outside the view.
    expect(isNext(`${AD}/dual-numbers`, {}, view)).toBe(true)
    expect(isNext(root, {}, view)).toBe(false)
    expect(isNext(root, { [`${AD}/tangent`]: 'started' }, view)).toBe(false)
    expect(isNext(root, { [`${AD}/tangent`]: 'mastered' }, view)).toBe(true)
    expect(isNext(root, { [`${AD}/tangent`]: 'mastered', [root]: 'mastered' }, view)).toBe(false)
  })
})
