import { expect, test } from 'bun:test'

await import('../../../../../../packages/core/src/exercise/test.mocks')

const { byHand, complexity } = await import('../exam/_bank')
const { course } = await import('./_sessions')

test("the exam's questions practise skills of the course", () => {
  const skills = Array.from({ length: 300 }, (_, seed) => [
    byHand.skill(byHand.generate({}, seed)),
    complexity.skill(complexity.generate({}, seed)),
  ]).flat()
  expect(skills.filter((id) => !course.view.has(id))).toEqual([])
})
