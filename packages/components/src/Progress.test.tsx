import { render, screen } from '@solidjs/testing-library'
import { describe, expect, mock, test } from 'bun:test'
import { createSignal, flush } from 'solid-js'

await mock.module('@solidjs/router', () => ({
  useLocation: () => ({ pathname: '/course/page' }),
}))

const { Meta } = await import('./Meta')
const { CourseProgress, ProgressBar, ProgressLegend, StatusBar } = await import('./Progress')

const exercises = (...statuses: ('correct' | 'incorrect' | 'started' | 'todo')[]) =>
  statuses.map((status) => ({ status }))

const widths = () =>
  Array.from(screen.getByRole('img').children).map(
    (segment) => (segment as HTMLElement).style.width,
  )

describe('ProgressBar', () => {
  test('gives each status a share of the bar, in a fixed order, and names them', () => {
    render(() => <ProgressBar exercises={exercises('todo', 'correct', 'todo', 'incorrect')} />)
    expect(widths()).toEqual(['25%', '25%', '50%'])
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      'Réussis : 1, Échoués : 1, À faire : 2',
    )
  })

  test('speaks the language of the page', () => {
    render(() => (
      <Meta href="/" title="Home" lang="en">
        <ProgressBar exercises={exercises('correct', 'started')} />
      </Meta>
    ))
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Passed: 1, In progress: 1')
  })
})

describe('StatusBar', () => {
  test('follows its counts, with their numbers and labels when large', () => {
    const [counts, setCounts] = createSignal({ correct: 1, todo: 1 })
    render(() => <StatusBar counts={counts()} label={(status) => status} large />)
    expect(screen.getByRole('img').textContent).toBe('11')
    setCounts({ correct: 3, todo: 1 })
    flush()
    expect(widths()).toEqual(['75%', '25%'])
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('correct : 3, todo : 1')
  })
})

describe('CourseProgress', () => {
  test("sums its pages' exercises, and lists each page with its own", () => {
    render(() => (
      <CourseProgress
        title="Course"
        pages={[
          { url: '/course/a', title: 'A', exercises: exercises('correct', 'todo') },
          { url: '/course/b', title: 'B', exercises: exercises('correct', 'incorrect', 'todo') },
        ]}
      />
    ))
    expect(screen.getByText('Course').closest('summary')?.textContent).toContain('2/5')
    expect(screen.getByRole('link', { name: 'B' }).getAttribute('href')).toBe('/course/b')
    expect(screen.getByRole('link', { name: 'B' }).parentElement?.textContent).toContain('1/3')
  })
})

describe('ProgressLegend', () => {
  test('shows how many have each status when given counts', () => {
    render(() => <ProgressLegend counts={{ correct: 2 }} />)
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Réussis (2)',
      'Échoués (0)',
      'En cours (0)',
      'À faire (0)',
    ])
  })
})
