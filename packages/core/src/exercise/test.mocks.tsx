import { query } from '@solidjs/router'
import { mock } from 'bun:test'
import type { ClassProgress, PageProgress } from './progress.remote'
import './test.components'

export const hasPermissions = mock(async (_: string[]) => true)
export const getCourseProgress = mock(async (_: string): Promise<ClassProgress> => ({
  pages: [],
  students: [],
}))
export const getMyProgress = mock(async (_?: string): Promise<PageProgress[] | null> => null)
export const getUser = mock(async (): Promise<{ id: string } | null> => null)
await mock.module('../auth', () => ({ getUser }))
await mock.module('./context.remote', () => ({
  default: {},
  fetchSequence: async () => null,
  getProgress: async () => null,
  getStats: async () => [],
}))
await mock.module('./progress.remote', () => ({
  getMyProgress,
  getMyMastery: async () => null,
  getStudents: async () => [],
  getStudentProgress: async () => null,
  getCourseProgress,
}))
export const countOpenReports = mock(async () => 0)
export const grading = {
  canRegrade: mock(async (_url: string) => false),
  getMyReport: Object.assign(
    mock(async (_key: unknown): Promise<unknown> => null),
    {
      keyFor: () => 'getMyReport',
    },
  ),
  getStepReports: Object.assign(
    mock(async (_scope: unknown): Promise<unknown[]> => []),
    {
      keyFor: () => 'getStepReports',
    },
  ),
  fetchAnswers: mock(async (_scope: unknown): Promise<unknown[]> => []),
  reportGrading: mock(async (_key: unknown, _comment: string) => {}),
  applyRegrade: mock(async (_scope: unknown, _changes: unknown[], _graded: unknown[]) => ({
    changed: 0,
    skipped: 0,
    closed: 0,
  })),
  rejectReport: mock(async (_id: string, _reply: string) => {}),
  listReports: async () => [],
  // A query, as the real one is, so that a test sees what refreshes it.
  countOpenReports: query(() => countOpenReports(), 'countOpenReports'),
}
await mock.module('./grading.remote', () => grading)
await mock.module('../auth/permissions', () => ({ hasPermissions, getRole: async () => 'guest' }))
await mock.module('../pages/annotations.remote', () => ({ annotations: {} }))
