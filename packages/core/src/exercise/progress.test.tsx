import { render, screen } from '@solidjs/testing-library'
import { afterEach, describe, expect, test } from 'bun:test'
import { TeacherLinks } from './context'

const { getMyProgress, getUser, hasPermissions } = await import('./test.mocks')
const { ContinueLink, findLastPage, MyPageProgress, MyProgress } = await import('./progress')

const links = {
  student: (id: string) => `/students/${id}`,
  course: (c: string) => `/students?course=${c}`,
}

afterEach(() => {
  getMyProgress.mockImplementation(async () => null)
  getUser.mockImplementation(async () => null)
  hasPermissions.mockImplementation(async () => true)
})

describe('MyProgress', () => {
  test("links a teacher to each student's results in the course", async () => {
    getUser.mockImplementation(async () => ({ id: 'prof' }))
    render(() => (
      <TeacherLinks value={links}>
        <MyProgress course="/C" />
      </TeacherLinks>
    ))
    const link = await screen.findByRole('link', { name: 'Résultats par étudiant·e' })
    expect(link.getAttribute('href')).toBe('/students?course=/C')
  })

  test('gives no such link to a student', async () => {
    getUser.mockImplementation(async () => ({ id: 'student' }))
    hasPermissions.mockImplementation(async () => false)
    render(() => (
      <TeacherLinks value={links}>
        <MyProgress course="/C" />
      </TeacherLinks>
    ))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByRole('link')).toBeNull()
  })
})

const page = (url: string, day: string, status: 'correct' | 'todo') => ({
  url,
  title: url,
  lastActive: new Date(day),
  exercises: [{ sequenceId: 'a', sequencePosition: 0, status }],
})

describe('findLastPage', () => {
  test('finds the page answered last, not one only opened since', () => {
    const pages = [
      page('/C/1', '2026-10-01', 'correct'),
      page('/C/2', '2026-11-01', 'correct'),
      page('/C/3', '2026-12-01', 'todo'),
    ]
    expect(findLastPage(pages)?.url).toBe('/C/2')
  })

  test('finds none for a student who has answered nothing', () => {
    expect(findLastPage([page('/C/1', '2026-10-01', 'todo')])).toBeUndefined()
  })
})

describe('ContinueLink', () => {
  test("leads a guest to the course's first page", async () => {
    render(() => <ContinueLink course="/C" start="/C/1" />)
    const link = await screen.findByRole('link', { name: 'Commencer' })
    expect(link).toHaveAttribute('href', '/C/1')
  })
})

describe('MyPageProgress', () => {
  test("shows a student's progress on a page with exercises, and nothing on one without", async () => {
    getMyProgress.mockImplementation(async () => [
      page('/C/1', '2026-10-01', 'correct'),
      { url: '/C/intro', title: 'Intro', exercises: [] },
    ])
    render(() => (
      <>
        <MyPageProgress url="/C/1" />
        <div data-testid="intro">
          <MyPageProgress url="/C/intro" />
        </div>
      </>
    ))
    expect(await screen.findByText('1/1')).toBeTruthy()
    expect(screen.getByTestId('intro').textContent).toBe('')
  })
})
