/**
 * What a run reports: each step, then the result, what was printed, or the error.
 * `Done` is what a language adds to the last output, such as JavaScript's elements of the page.
 */
export type Output<Done extends object = object> =
  | ({
      id: string
      result?: string
      error?: string
      stdout?: string
      format?: 'text' | 'latex' | 'image'
      /** The run goes on, as a page shown after it: later outputs replace this one. */
      live?: boolean
      status: 'done'
    } & Done)
  | {
      id: string
      status: 'loading' | 'importing' | 'executing'
      error?: never
      result?: never
      stdout?: never
      format?: never
      live?: never
    }

export type FinalOutput<Done extends object = object> = Extract<Output<Done>, { status: 'done' }>

export type Input<O = Record<string, unknown>> = {
  id: string
  code: string
  options?: O
}

/**
 * Sends code to run, and calls `onOutput` with each output for it until it is done,
 * or, once it is `live`, until it is stopped.
 * Returns a function that stops listening.
 */
export type Transport<O = Record<string, unknown>, Done extends object = object> = (
  input: Input<O>,
  onOutput: (output: Output<Done>) => void,
) => () => void
