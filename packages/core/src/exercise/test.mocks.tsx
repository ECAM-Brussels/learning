import { mock } from 'bun:test'
import './test.components'

export const hasPermissions = mock(async (_: string[]) => true)
await mock.module('../auth', () => ({ getUser: async () => null }))
await mock.module('./context.remote', () => ({
  default: {},
  fetchSequence: async () => null,
  getProgress: async () => null,
  getStats: async () => [],
}))
await mock.module('../permissions', () => ({ hasPermissions, getRole: async () => 'guest' }))
await mock.module('../annotations.remote', () => ({ annotations: {} }))
