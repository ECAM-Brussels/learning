// Every answer the steps' tests saved still parses with its step's schema and gets the same grade:
// on main, until the database is purged, a step may not change what its saved answers mean (AGENTS.md, "Exercise steps").
// On `next`, a step whose answers change meaning has its rows removed from saved-answers.json.
import { regradeSavedAnswer } from '@learning/core/testing'
import { expect, setDefaultTimeout, test } from 'bun:test'
import { findSteps, readSaved } from './saved'

setDefaultTimeout(120_000)

test('every saved answer still parses and gets the same grade', async () => {
  const steps = await findSteps()
  const problems: string[] = []
  for (const answer of readSaved()) {
    const step = steps.get(answer.step) as Parameters<typeof regradeSavedAnswer>[0] | undefined
    const shown = `${answer.step} ${JSON.stringify({ data: answer.data, state: answer.state })}`
    if (!step) {
      problems.push(`${shown}: the step was removed or renamed`)
      continue
    }
    const { parses, correct } = await regradeSavedAnswer(step, {
      data: answer.data as Record<string, unknown>,
      state: answer.state as Record<string, unknown>,
      submitted: true,
      correct: answer.correct,
    })
    if (!parses) problems.push(`${shown}: no longer parses`)
    else if (correct !== answer.correct) {
      problems.push(`${shown}: graded ${String(correct)}, saved as ${String(answer.correct)}`)
    }
  }
  expect(problems.join('\n')).toBe('')
})
