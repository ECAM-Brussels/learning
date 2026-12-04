import { mock } from 'bun:test'
import './test.components'

export const hasPermissions = mock(async (_: string[]) => true)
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
  getStudents: async () => [],
  getStudentProgress: async () => null,
}))
await mock.module('../permissions', () => ({ hasPermissions, getRole: async () => 'guest' }))
await mock.module('../annotations.remote', () => ({ annotations: {} }))
