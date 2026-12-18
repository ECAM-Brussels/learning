export { annotations } from './src/annotations.remote'
export * from './src/auth'
export * from './src/chem'
export { CONSTANTS, constant, type ConstantName } from './src/constants'
export { Encrypted, decrypt, encrypt } from './src/crypto'
export {
  diagnoseDerivative,
  findDerivativeRule,
  listDerivativeMistakes,
  type DerivativeMistake,
  type DerivativeMistakeCode,
  type DerivativeRule,
} from './src/derivatives'
export * from './src/exercise/bank'
export {
  Step as Exercise,
  Step,
  createDerivedStep,
  createStep,
  schemas,
  withVariable,
  type Attempt,
  type FeedbackProps,
  type Nothing,
} from './src/exercise/base'
export { SkillContext, StepContext, TeacherLinks, exerciseAnchor } from './src/exercise/context'
export { Exam } from './src/exercise/exam'
export { formatAnswer } from './src/exercise/grading'
export { countOpenReports, listReports, type GradingReport } from './src/exercise/grading.remote'
export * from './src/exercise/options'
export { Preview } from './src/exercise/preview'
export { MyPageProgress, MyProgress } from './src/exercise/progress'
export {
  getCourseProgress,
  getMyMastery,
  getMyProgress,
  getStudentProgress,
  getStudents,
  type ClassProgress,
  type PageProgress,
  type Student,
} from './src/exercise/progress.remote'
export { Sequence, preloadSequences } from './src/exercise/sequence'
export { answers, asks, asksHelp, ends, refuses, shows, type Turn } from './src/exercise/turns'
export {
  Expression,
  // Only some of its overloads are deprecated, which the rule can't tell apart where it isn't called.
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  expr,
  matrix,
  quantity,
  vector,
  type Dimension,
  type DimensionIssue,
  type Matrix,
  type NumericIssue,
  type NumericTolerance,
  type Quantity,
  type QuantityIssue,
  type Vector,
} from './src/expr'
export {
  diagnoseAntiderivative,
  findLinearInside,
  integrateByTable,
  listAntiderivativeMistakes,
  type AntiderivativeMistake,
  type AntiderivativeMistakeCode,
} from './src/integrals'
export { isMathJsonFunction } from './src/mathjson'
export { normalizeUrl, registerPages, type PageEntry } from './src/pages'
export { registerPageSources } from './src/pageSources'
export * from './src/permissions'
export {
  describeDimensionIssue,
  describeNumericIssue,
  describeRounding,
  diagnoseNumber,
  type DimensionVector,
} from './src/physics'
export * from './src/py'
export * from './src/random'
export { default as symapi } from './src/symapi'
export * from './src/tex'
export * from './src/validation'
