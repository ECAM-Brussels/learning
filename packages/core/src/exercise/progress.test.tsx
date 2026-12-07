import { render, screen } from '@solidjs/testing-library'
import { afterEach, describe, expect, test } from 'bun:test'
import { TeacherLinks } from './context'

const { getUser, hasPermissions } = await import('./test.mocks')
const { MyProgress } = await import('./progress')

const links = {
  student: (id: string) => `/students/${id}`,
  course: (c: string) => `/students?course=${c}`,
}

afterEach(() => {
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
