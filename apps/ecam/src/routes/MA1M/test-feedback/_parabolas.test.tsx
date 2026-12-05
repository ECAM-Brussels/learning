import { expect, mock, test } from 'bun:test'

// The shared test mocks replace the components with a set that leaves out Board:
// replace only the server functions the page's modules import.
const core = '../../../../../../packages/core/src'
await mock.module(`${core}/auth`, () => ({ getUser: async () => null }))
await mock.module(`${core}/permissions`, () => ({
  hasPermissions: async () => true,
  getRole: async () => 'guest',
}))
await mock.module(`${core}/exercise/context.remote`, () => ({
  default: {},
  fetchSequence: async () => null,
  getProgress: async () => null,
  getStats: async () => [],
}))
await mock.module(`${core}/annotations.remote`, () => ({ annotations: {} }))

const { randomParabola } = await import('./_parabolas')

// Expanding and grading are done by SymAPI, which only core's tests can record:
// the grading is tried on the dev server.
test('every parabola is well formed', () => {
  for (let i = 0; i < 300; i++) {
    const saved = JSON.stringify(randomParabola())
    expect(saved).toContain('x')
    expect(saved).not.toMatch(/NaN|undefined|Infinity/)
  }
})
