import { createMemo, onSettled, refresh, useContext, type Accessor } from 'solid-js'
import * as v from 'valibot'
import { Options, OptionsContext } from '../options'
import type { StepSchema, TypesOf } from '../stepProps'
import type { StepBodyProps } from './props'

/**
 * The step's options, its own over those of the `ExerciseOptions` around it.
 * `raw` is what the steps in its feedback inherit; `options` is parsed, with its dates decided,
 * and decided again every second, so that a deadline closes the step when it passes.
 */
export function useStepOptions<S extends StepSchema, B, A>(
  props: Pick<StepBodyProps<S, B, A>, 'options'>,
  exerciseData: Accessor<TypesOf<S>['dataInput']>,
) {
  const inherited = useContext(OptionsContext)
  // Async only when the options are a function of the data: options are refreshed every second,
  // and each refresh would otherwise start, and abandon, a flight in every step.
  const raw = createMemo(() => {
    const around = inherited()
    const own = props.options
    if (typeof own !== 'function') return { ...around, ...own }
    const data = exerciseData()
    return Promise.resolve(own(data)).then((computed) => ({ ...around, ...computed }))
  })
  const options = createMemo(() => v.parse(Options, raw()))
  onSettled(() => {
    const interval = setInterval(() => {
      void refresh(options)
    }, 1000)
    return () => clearInterval(interval)
  })
  return { raw, options }
}
