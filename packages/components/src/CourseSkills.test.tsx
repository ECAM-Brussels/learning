import { defineCourse, type Mastery } from '@learning/skills'
import { configure, render, screen } from '@solidjs/testing-library'
import { describe, expect, mock, setDefaultTimeout, test } from 'bun:test'

// Laying out the first graph can take over a second, the default, on a busy machine such as CI's.
configure({ asyncUtilTimeout: 10_000 })
setDefaultTimeout(30_000)

await mock.module('@solidjs/router', () => ({
  useLocation: () => ({ pathname: '/course/page' }),
}))

const { Meta } = await import('./Meta')
const { CourseSkillMap, SkillsBySession } = await import('./CourseSkills')

const course = defineCourse({
  '01-descent': ['numerical/optimisation/gradient-descent'],
  '02-taylor': ['numerical/taylor'],
})

function show(mastery: Mastery | null) {
  return render(() => (
    <Meta href="/" title="Test">
      <CourseSkillMap
        course={course}
        mastery={mastery}
        href={(session) => `/course/${session}`}
        skillHref={(id) => `/skills/${id}`}
      />
      <SkillsBySession
        course={course}
        mastery={mastery}
        href={(session) => `/course/${session}`}
        title={(session) => `Séance ${session}`}
      />
    </Meta>
  ))
}

describe("a course's skills", () => {
  test('lead to the session that teaches them, and outside ones to their page', async () => {
    const { container } = show(null)
    const skill = await screen.findByRole('link', { name: 'Descente de gradient' })
    expect(skill.getAttribute('href')).toBe('/course/01-descent')
    const outside = Array.from(container.querySelectorAll('svg a'), (a) => a.getAttribute('href'))
    expect(outside.some((href) => href?.startsWith('/skills/'))).toBe(true)
    expect(screen.getByRole('link', { name: 'Séance 02-taylor' }).getAttribute('href')).toBe(
      '/course/02-taylor',
    )
  })

  test('show no mastery to a guest', async () => {
    show(null)
    await screen.findByRole('link', { name: 'Descente de gradient' })
    expect(screen.queryByText('À travailler ensuite') === null).toBe(true)
    expect(screen.queryAllByRole('img').length).toBe(0)
  })

  test('show students their mastery, on the map and in the sessions', async () => {
    show({ 'numerical/optimisation/gradient-descent': 'mastered' })
    await screen.findByRole('link', { name: 'Descente de gradient, maîtrisée' })
    screen.getByRole('link', { name: 'Polynômes de Maclaurin, pas commencée' })
    screen.getByText('À travailler ensuite')
    expect(screen.getAllByRole('img').map((mark) => mark.getAttribute('aria-label'))).toEqual([
      'Maîtrisée',
      'Pas commencée',
    ])
  })
})
