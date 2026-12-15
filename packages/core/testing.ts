/**
 * Tests of exercises written as scripts of the conversation.
 * The package's test setup must load `src/exercise/test.mocks` first (`preload` in its bunfig.toml).
 */
export { answers, asks, ends, refuses, shows, testConversation } from './src/exercise/script'

export { answerRecorder, regradeSavedAnswer, savedAnswerParses } from './src/exercise/base'
