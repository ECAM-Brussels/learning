/**
 * Tests of exercises written as scripts of the conversation.
 * The package's test setup must load `src/exercise/test.mocks` first (`preload` in its bunfig.toml).
 */
export { conversation } from './src/exercise/script'
export { answers, asks, ends, refuses, shows, typedVector } from './src/exercise/turns'
/** @public For the conversations of a step with a `help`. */
export { asksHelp } from './src/exercise/turns'

export { listFeedbackTests, listModuleFeedbackTests } from './src/exercise/feedback.testing'
export { grade, regradeSavedAnswer, savedAnswerParses } from './src/exercise/grade'
export { changesGradeSince } from './src/exercise/migrate'
export { answerRecorder } from './src/exercise/registry'
