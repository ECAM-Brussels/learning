import { describe, expect, it } from 'bun:test'
import {
  ancestors,
  defineCourse,
  defineView,
  descendants,
  domains,
  isSkillId,
  isWithin,
  skills,
  union,
  visibleGraph,
  type SkillId,
} from '.'

describe('the skill graph', () => {
  it('names only skills as prerequisites', () => {
    for (const skill of skills.values()) {
      for (const prerequisite of skill.requires) expect(isSkillId(prerequisite)).toBe(true)
    }
  })

  it('has no skill requiring itself, its ancestors or its subgraph', () => {
    for (const skill of skills.values()) {
      const related = [skill.id, ...ancestors(skill.id), ...descendants(skill.id)]
      expect(skill.requires.filter((id) => related.includes(id))).toEqual([])
    }
  })

  it('has no cycle of prerequisites', () => {
    const done = new Set<SkillId>()
    const visit = (id: SkillId, path: SkillId[]) => {
      if (path.includes(id)) throw new Error(`Cycle: ${[...path, id].join(' → ')}`)
      if (done.has(id)) return
      for (const prerequisite of skills.get(id)!.requires) visit(prerequisite, [...path, id])
      done.add(id)
    }
    expect(() => {
      for (const id of skills.keys()) visit(id, [])
    }).not.toThrow()
  })

  it('shows every skill in one domain', () => {
    const shown = domains.flatMap((domain) => [...domain.view])
    expect(shown.sort()).toEqual([...skills.keys()].sort())
    // Both have their page at /skills/<id>.
    expect(domains.filter((domain) => isSkillId(domain.id))).toEqual([])
  })

  it('has labels in every language', () => {
    for (const skill of skills.values()) {
      for (const label of Object.values(skill.label)) expect(label.trim()).not.toBe('')
    }
  })
})

describe('the hierarchy', () => {
  it('goes up and down', () => {
    expect(ancestors('algebra/factoring/factor-of-root')).toEqual([
      'algebra/factoring/from-roots',
      'algebra/factoring',
    ])
    expect(descendants('algebra/completing-the-square')).toEqual([
      'algebra/completing-the-square/monic',
      'algebra/completing-the-square/general',
    ])
    expect(isWithin('algebra/factoring/factor-of-root', 'algebra/factoring')).toBe(true)
    expect(isWithin('algebra/factoring', 'algebra/factoring')).toBe(true)
    expect(isWithin('algebra/factoring', 'algebra/factoring/from-roots')).toBe(false)
  })
})

describe('views', () => {
  it('include the subgraph of a skill, minus what is removed', () => {
    const view = defineView({
      skills: ['algebra/factoring'],
      remove: ['algebra/factoring/from-roots'],
    })
    expect([...view].sort()).toEqual([
      'algebra/factoring',
      'algebra/factoring/common-factor',
      'algebra/factoring/difference-of-squares',
      'algebra/factoring/perfect-square',
    ])
  })

  it('combine', () => {
    const view = union(
      defineView({ skills: ['algebra/expanding'] }),
      defineView({ skills: ['algebra/remarkable-identities'] }),
    )
    expect(view.size).toBe(2)
  })
})

describe('courses', () => {
  const course = defineCourse({
    first: ['python/numpy'],
    second: ['python/numpy/linspace', 'python/plotting'],
  })

  it('finds the session of a skill, the closest one named', () => {
    expect(course.findSession('python/numpy')).toBe('first')
    expect(course.findSession('python/numpy/norm')).toBe('first')
    expect(course.findSession('python/numpy/linspace')).toBe('second')
    expect(course.findSession('python/functions')).toBeUndefined()
  })

  it('lists what each session teaches', () => {
    const first = course.listSkills('first')
    expect(first).toContain('python/numpy/norm')
    expect(first).not.toContain('python/numpy/linspace')
    expect(first).not.toContain('python/numpy')
    expect(course.listSkills('second')).toEqual(['python/numpy/linspace', 'python/plotting'])
  })
})

describe('visibleGraph', () => {
  const view = defineView({ skills: ['algebra/factoring', 'algebra/completing-the-square'] })

  it('shows the top skills collapsed, with prerequisites from outside the view apart', () => {
    const { nodes, edges } = visibleGraph(view)
    expect(nodes.filter((n) => !n.boundary).map((n) => n.id)).toEqual([
      'algebra/factoring',
      'algebra/completing-the-square',
    ])
    expect(nodes.filter((n) => n.boundary).map((n) => n.id)).toEqual([
      'algebra/expanding',
      'algebra/remarkable-identities',
      'algebra/polynomial-roots',
      'algebra/polynomial-division',
    ])
    expect(edges).toContainEqual({
      from: 'algebra/remarkable-identities',
      to: 'algebra/factoring',
    })
    expect(edges).toContainEqual({
      from: 'algebra/polynomial-roots',
      to: 'algebra/factoring',
    })
    expect(nodes.every((n) => !n.expanded)).toBe(true)
    expect(nodes.find((n) => n.id === 'algebra/factoring')?.expandable).toBe(true)
  })

  it('draws an expanded skill around its children, and the edges between them', () => {
    const { nodes, edges } = visibleGraph(view, new Set(['algebra/completing-the-square']))
    expect(nodes.find((n) => n.id === 'algebra/completing-the-square/monic')?.container).toBe(
      'algebra/completing-the-square',
    )
    expect(edges).toContainEqual({
      from: 'algebra/completing-the-square/monic',
      to: 'algebra/completing-the-square/general',
    })
  })

  it('moves a prerequisite to the nearest skill shown', () => {
    const { edges } = visibleGraph(view, new Set(['algebra/factoring']))
    expect(edges).toContainEqual({
      from: 'algebra/polynomial-roots',
      to: 'algebra/factoring/from-roots',
    })
    expect(edges).not.toContainEqual({
      from: 'algebra/polynomial-roots',
      to: 'algebra/factoring',
    })
  })

  it('ignores the expansion of a skill without children in the view', () => {
    const { nodes } = visibleGraph(view, new Set(['algebra/expanding']))
    expect(nodes.find((n) => n.id === 'algebra/expanding')?.expanded).toBe(false)
  })
})
