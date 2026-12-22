// Each step is saved with its name, which tells an answer to it from one to another exercise a page put in its place:
// every step of the package has one, its own, and keeps it.
import { expect, test } from 'bun:test'
import { findSteps } from './saved'

test('every step has a name of its own, saved with its answers', async () => {
  const names = new Map<string, string[]>()
  const unnamed: string[] = []
  const seen = new Set<unknown>()
  for (const [where, step] of await findSteps()) {
    // A step exported twice, by name and as the module's default, is one step.
    if (seen.has(step)) continue
    seen.add(step)
    const name = (step as { config: { name?: string } }).config.name
    if (!name) unnamed.push(where)
    else names.set(name, [...(names.get(name) ?? []), where])
  }
  expect(unnamed).toEqual([])
  expect([...names].filter(([, steps]) => steps.length > 1)).toEqual([])
})
