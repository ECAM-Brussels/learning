import { answerRecorder, savedAnswerParses } from '@learning/core/testing'
import { afterAll } from 'bun:test'
import { findSteps, keyOf, readSaved, writeSaved, type SavedAnswer } from './saved'

// Outside CI, the answers the tests save join those already recorded, which are never removed:
// what a step saved must still parse, through its migrations, and grade the same (`saved.test.ts`).
if (!Bun.env.CI) {
  const heard: {
    step: unknown
    version?: number | null
    data: unknown
    state: unknown
    correct?: boolean | null
  }[] = []
  answerRecorder.current = (step, saved) => heard.push({ step, ...saved })
  afterAll(async () => {
    if (heard.length === 0) return
    const names = new Map([...(await findSteps())].map(([name, step]) => [step, name]))
    const all = new Map(readSaved().map((answer) => [keyOf(answer), answer]))
    for (const { step, version, data, state, correct } of heard) {
      const name = names.get(step)
      // A step of a test, or of another package.
      if (!name) continue
      // A question whose page gives part of it, such as a multiple choice's choices, can't be checked without that page.
      const config = step as Parameters<typeof savedAnswerParses>[0]
      if (!savedAnswerParses(config, { version, data, state, correct } as never)) continue
      const answer: SavedAnswer = {
        step: name,
        // Version 1 left out, as the rows recorded before versions were.
        ...(version && version > 1 ? { version } : {}),
        data,
        state,
        correct: correct ?? null,
      }
      if (!all.has(keyOf(answer))) all.set(keyOf(answer), answer)
    }
    writeSaved([...all.values()])
  })
}
