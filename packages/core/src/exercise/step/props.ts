import type { Compute, Solution, StepInternals, StepProps, StepSchema, TypesOf } from '../stepProps'
import type { StoredStep } from '../storedStep'

/** What `Step` takes: a step's props, its `id` on the page, and a model answer for the tests. */
export type StepBodyProps<S extends StepSchema, B, A> = StepProps<S, B, A> &
  StepInternals<S> & {
    id?: string
    solution?: Solution<S>
    /** `compute` compiled once by `createStep`, each moment cached by `query`; else compiled here. */
    compiled?: Compute<TypesOf<S>, B, A>
  }

/** A saved step as its schema reads it: its data and answer parsed. */
export type ParsedStep<S extends StepSchema> = StoredStep<S['data'], S['inputs'], 'output'>

/** What the student entered, as the fields hold it: LaTeX rather than expressions. */
export type Draft<S extends StepSchema> = Partial<TypesOf<S>['draft']>
