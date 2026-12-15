/**
 * Tests of exercises written as scripts of the conversation.
 * The package's test setup must load `src/exercise/test.mocks` first (`preload` in its bunfig.toml).
 */
export {
  answers,
  asks,
  asksHelp,
  ends,
  refuses,
  shows,
  testConversation,
} from './src/exercise/script'

export { answerRecorder, grade, regradeSavedAnswer, savedAnswerParses } from './src/exercise/base'
