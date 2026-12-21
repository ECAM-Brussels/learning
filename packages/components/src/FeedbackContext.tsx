import { createContext } from 'solid-js'

export const FeedbackContext = createContext<{
  /** The step's grade, once the student answers. */
  correct?: boolean
  /** The mark of one input, when the step grades each: its grade otherwise. */
  mark?: (field: string) => boolean | undefined
}>({ correct: undefined })
