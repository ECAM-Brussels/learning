import { expect, test } from 'bun:test'

await import('../../../../../../packages/core/src/exercise/test.mocks')

const { bank } = await import('../exam/_bank')
const { course } = await import('./_sessions')

test("the exam's questions practise skills of the course", () => {
  const skills = Array.from({ length: 300 }, (_, seed) => [
    bank.skill(bank.generate({}, seed)),
  ]).flat()
  expect(skills.filter((id) => !course.view.has(id))).toEqual([])
})
