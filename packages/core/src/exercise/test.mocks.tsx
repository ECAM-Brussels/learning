import { mock } from 'bun:test'
import type { ClassProgress } from './progress.remote'
import './test.components'

export const hasPermissions = mock(async (_: string[]) => true)
export const getCourseProgress = mock(async (_: string): Promise<ClassProgress> => ({
  pages: [],
  students: [],
}))
export const getUser = mock(async (): Promise<{ id: string } | null> => null)
await mock.module('../auth', () => ({ getUser }))
await mock.module('./context.remote', () => ({
  default: {},
  fetchSequence: async () => null,
  getProgress: async () => null,
  getStats: async () => [],
}))
await mock.module('./progress.remote', () => ({
  getMyProgress: async () => null,
  getMyMastery: async () => null,
  getStudents: async () => [],
  getStudentProgress: async () => null,
  getCourseProgress,
}))
await mock.module('../permissions', () => ({ hasPermissions, getRole: async () => 'guest' }))
await mock.module('../annotations.remote', () => ({ annotations: {} }))
