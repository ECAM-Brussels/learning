import { PageRecorder } from '@learning/components'
import type { SkillId } from '@learning/skills'
import { noop } from 'es-toolkit'
import { untrack, useContext } from 'solid-js'
import * as v from 'valibot'
import { gradeAnswer } from '../grade'
import { PreviewContext } from '../preview'
import { ShapeSchema } from '../shape'
import { isDrawn, isThenable, resolveData, type StepSchema } from '../stepProps'
import type { StepPlace } from './place'
import type { StepBodyProps } from './props'
import type { StepSkill } from './skill'

/**
 * Reports the step to the page's recorder, which lists every page's exercises (`pages.json`)
 * and checks their model answers (`solutions.test.tsx`).
 * A preview's steps save nothing, so they aren't exercises of the page.
 */
export function useRecording<S extends StepSchema, B, A>(
  props: StepBodyProps<S, B, A>,
  place: StepPlace,
  { withinContext }: StepSkill,
) {
  const recorder = useContext(PreviewContext) ? null : useContext(PageRecorder)
  untrack(() => {
    const id = place.ownId()
    if (id) recorder?.sequence({ id, exercises: 1 })
  })
  untrack(() => {
    const sequenceId = place.parent ? place.parent().sequenceId : props.id
    if (!recorder?.step || !sequenceId || (place.parent && place.slot === undefined)) return
    let skill: SkillId | undefined
    if (typeof props.skill === 'string') skill = props.skill
    else {
      // What the CAS finds is left out: the list of exercises can't depend on whether SymAPI is running.
      const found =
        props.skill && !isDrawn(props)
          ? props.skill(v.parse(ShapeSchema(props.schema.data), props.data))
          : undefined
      if (isThenable(found)) found.then(undefined, noop)
      skill = withinContext(isThenable(found) ? undefined : found)
    }
    recorder.step({ sequenceId, position: place.slot ?? 0, skill })
  })
  untrack(() => {
    const solution = props.solution
    if (!solution || !recorder?.solution) return
    const { sequenceId, sequencePosition, position } = place.stepContext()
    const data = async () => resolveData(props)
    recorder.solution({
      sequenceId,
      sequencePosition,
      position,
      grade: async () => gradeAnswer(props, { data: await data(), state: solution }),
      saved: async () => ({ data: await data(), state: solution }),
      wrongAnswers: async () => {
        if (!props.wrongAnswers) return []
        const parsed = v.parse(ShapeSchema(props.schema.data), await data())
        const known = await props.wrongAnswers(parsed)
        return known.map(({ mistake, answer, named }) => ({
          mistake,
          named,
          grade: async () => gradeAnswer(props, { data: await data(), state: answer }),
        }))
      },
    })
  })
}
