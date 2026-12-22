import { getRequestEvent } from '@solidjs/web'
import { createHash } from 'node:crypto'
import 'server-only'
import * as v from 'valibot'
import { ensurePermissions } from '../permissions'
import { NewAnswerSchema, safeParseAnswer } from './answer'
import { settleVerdicts } from './grade'
import { canRegrade } from './grading.remote'
import type { GradeRequest, GradeResponse, QuestionRequest } from './hidden'
import { writeStep } from './saving.server'
import { ShapeSchema } from './shape'
import type { MaybeAsync, StepConfig, StepSchema, TypesOf } from './stepProps'

// Import it only inside 'use server' functions, which the build writes from `server$`: the browser's build strips them with their imports.

const Json = v.record(v.string(), v.unknown())

const Request = v.object({
  place: v.object({
    url: v.string(),
    sequenceId: v.string(),
    sequencePosition: v.pipe(v.number(), v.integer(), v.minValue(0)),
    position: v.pipe(v.number(), v.integer(), v.minValue(0)),
  }),
  data: Json,
  inputs: Json,
  skill: v.optional(v.string()),
  stepName: v.optional(v.string()),
  version: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
  options: v.object({ allowResubmissions: v.boolean(), softDelete: v.boolean() }),
  regrade: v.optional(v.boolean()),
})

type HidingStep<S extends StepSchema> = { config: Pick<StepConfig<S>, 'schema' | 'hidden'> }

/**
 * Grades an answer with what a page keeps on the server (`server$`), in the server function the build writes:
 * a signed-in student's answer is saved with the grade found here, a guest's is only graded,
 * and a teacher's regrade of a saved answer is graded without saving anything.
 * Everything but `hidden` comes from a browser: it is parsed, and the answer read with the step's schema.
 * `only` binds the grader to its question, so that its hidden answer can't grade another:
 * the id a page gives the exercise, or a bank's question id, which the saved data holds (`kind`).
 */
export async function gradeRequest<S extends StepSchema>(
  step: HidingStep<S>,
  rawRequest: GradeRequest,
  hidden: Partial<TypesOf<S>['data']>,
  only: { sequenceId?: string; kind?: string } = {},
): Promise<GradeResponse> {
  const request = v.parse(Request, rawRequest)
  const { schema, hidden: hiding } = step.config
  if (!hiding)
    throw new Error('This step keeps nothing on the server: it declares no hidden fields')
  if (only.sequenceId !== undefined && request.place.sequenceId !== only.sequenceId) {
    throw new Error(`This grader is for the exercise ${only.sequenceId}`)
  }
  if (only.kind !== undefined && request.data.kind !== only.kind) {
    throw new Error(`This grader is for the question ${only.kind}`)
  }
  const answer = await safeParseAnswer(NewAnswerSchema(schema.inputs), request.inputs)
  if (!answer.success) throw new Error("The answer doesn't have the form the step asks for")
  const { correct, marks } = await settleVerdicts(hiding.grade({ hidden, inputs: answer.output }))
  if (request.regrade) {
    if (!(await canRegrade(request.place.url))) {
      throw new Error("Only the course's teachers regrade its answers")
    }
    return { correct, marks }
  }
  const user = getRequestEvent()?.locals.user
  if (user) {
    await ensurePermissions(['exercise:answerOwn'])
    await writeStep(
      { ...request.place, userEmail: user.email },
      {
        data: request.data,
        state: v.parse(Json, JSON.parse(JSON.stringify(answer.output))),
        submitted: true,
        correct,
        skill: request.skill,
        stepName: request.stepName,
        version: request.version,
      },
      request.options,
    )
  }
  return { correct, marks }
}

/**
 * A question of a bank drawn on the server (`server$` around its `render`): its data without what the step hides,
 * the keys its hidden values name renamed and their order mixed, or the grade of an answer to it.
 */
export async function serveQuestion<S extends StepSchema>(
  step: HidingStep<S>,
  questionId: string,
  render: (params: Record<string, unknown>) => MaybeAsync<Record<string, unknown>>,
  raw: QuestionRequest,
) {
  const hiding = step.config.hidden
  if (!hiding)
    throw new Error('This step keeps nothing on the server: it declares no hidden fields')
  const params = v.parse(Json, raw.params)
  const data = obscureKeys(await render(params), hiding)
  if (raw.kind === 'grade') {
    // Read with the step's schema: what the browser receives stays as the render gave it,
    // since the schema may make of it what JSON can't hold, such as a multiple choice's choices.
    const question = v.parse(ShapeSchema(step.config.schema.data), data)
    return gradeRequest(step, raw, question, { kind: questionId })
  }
  return { ...data, ...Object.fromEntries(hiding.fields.map((f) => [f, redact(data[f])])) }
}

/** A value of the same form that tells nothing: `''` for a key, `[]` for a list of them. */
function redact(value: unknown): unknown {
  if (typeof value === 'string') return ''
  if (typeof value === 'number') return 0
  if (typeof value === 'boolean') return false
  if (Array.isArray(value)) return []
  if (value && typeof value === 'object') return {}
  return value
}

/**
 * Renames the keys of `keysOf`, and the hidden values that name them, after what each choice shows:
 * neither the names nor their order then depend on which is right, or on the order the question was written in.
 */
function obscureKeys(
  data: Record<string, unknown>,
  hiding: { fields: readonly string[]; keysOf?: string },
) {
  const keyed = hiding.keysOf ? data[hiding.keysOf] : undefined
  if (!hiding.keysOf || !keyed || typeof keyed !== 'object') return data
  const named = Object.entries(keyed).map(
    ([key, value]) => [key, nameAfterContent(JSON.stringify(value)), value] as const,
  )
  const names = new Map(named.map(([key, name]) => [key, name]))
  const rename = (value: unknown): unknown => {
    if (typeof value === 'string') return names.get(value) ?? value
    if (Array.isArray(value)) return value.map(rename)
    return value
  }
  const renamed = named
    .map(([, name, value]) => [name, value] as const)
    .sort(([a], [b]) => a.localeCompare(b))
  return {
    ...data,
    [hiding.keysOf]: Object.fromEntries(renamed),
    ...Object.fromEntries(hiding.fields.map((field) => [field, rename(data[field])])),
  }
}

/** A choice's name after what it shows, the same at each build and on the server (`apps/ecam/serverValues.ts`). */
const nameAfterContent = (content: string) =>
  `c${createHash('sha256').update(content).digest('hex').slice(0, 8)}`
