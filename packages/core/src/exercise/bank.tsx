import { PageRecorder } from '@learning/components'
import { isWithin, type SkillId } from '@learning/skills'
import { query } from '@solidjs/router'
import { dynamic } from '@solidjs/web'
import { createMemo, untrack, useContext, type Component } from 'solid-js'
import * as v from 'valibot'
import { createRandom, type Random } from '../random'
import { createDerivedStep } from './createDerivedStep'
import { createStep, type StepComponent } from './createStep'
import { findHiddenValue, findRemote, isHidden, type Grader, type Hidden } from './hidden'
import type { Options } from './options'
import { Sequence } from './sequence'
import type { InferShape } from './shape'
import { listDataNames, type StepSchema } from './stepProps'

type Params = Record<string, number | string | boolean>
const Params = v.record(v.string(), v.union([v.number(), v.string(), v.boolean()]))

/**
 * A kind of question, generated from a few parameters, that practises a skill of the graph.
 *
 * Only the parameters are saved, so `render` must be pure:
 * the same parameters must always give the same question.
 */
export type Question<Id extends string, D> = {
  /** Saved with the answers, so it must not change once students have answered. */
  id: Id
  skill: SkillId | ((params: Params) => SkillId)
  step: StepComponent<StepSchema>
  generate: (random: Random) => Params
  render: ((params: Params) => D) | Hidden<(params: Params) => D>
}

type AnyQuestion = Question<string, unknown>

/** A question drawn on the server, as the browser receives it. */
const Rendered = v.record(v.string(), v.unknown())
const GradeResponse = v.object({
  correct: v.boolean(),
  marks: v.optional(v.record(v.string(), v.boolean())),
})

/**
 * Defines a kind of question, generated from a few random parameters.
 *
 * - `id`: saved with the answers, namespaced by course like `'MA1M/power-rule'`: never change it;
 * - `skill`: the skill of the graph (`@learning/skills`) it practises, which several questions may share,
 *   or a function of the parameters that gives it, written after `generate`, from which TypeScript infers their types.
 *   When the step finds a more precise skill within it, as `Factor` does, that one is saved;
 * - `step`: the exercise that asks the question, such as `MultipleChoice` or `Simple`;
 * - `generate`: draws the parameters, only from the `random` it receives, never from `Math.random`;
 * - `render`: turns the parameters into the step's data, and must be pure,
 *   since only the parameters are saved and the question is rebuilt from them.
 *   Wrapped in `server$`, it runs on the server, which keeps what the step hides (a multiple choice's answer)
 *   and grades the answers: its data is then plain data, text written in Markdown with maths between `$`.
 *
 * @example
 * export const powerRule = defineQuestion('MA1M/power-rule', {
 *   skill: 'analysis/derivatives',
 *   step: MultipleChoice,
 *   generate: (random) => ({ a: random.int(2, 10), n: random.int(3, 7) }),
 *   render: (data) => {
 *     // Destructured here, not in the parameters, which solid/no-destructure takes for a component's props.
 *     const { a, n } = data
 *     return {
 *       prompt: <p>Dérivez {tex`${a}x^${n}`}</p>,
 *       choices: { right: tex`${a * n}x^${n - 1}`, exponent: tex`${a}x^${n - 1}` },
 *       answer: 'right',
 *       shuffle: true,
 *     }
 *   },
 * })
 */
export function defineQuestion<const Id extends string, P extends Params, S extends StepSchema>(
  id: Id,
  question: {
    skill: SkillId | ((params: NoInfer<P>) => SkillId)
    step: StepComponent<S>
    generate: (random: Random) => P
    render:
      | ((params: P) => InferShape<S['data']>)
      | Hidden<(params: P) => Record<string, unknown> & Partial<InferShape<S['data']>>>
  },
): Question<Id, InferShape<S['data']>> {
  // The parameters' type only matters between generate, skill and render, which it has been checked for.
  return { id, ...question } as unknown as Question<Id, InferShape<S['data']>>
}

const resolveSkill = (question: AnyQuestion, params: Params) =>
  typeof question.skill === 'function' ? question.skill(params) : question.skill

/** The server function of a question drawn on the server, which the build wrote from `server$`. */
const findQuestionServer = (question: AnyQuestion) =>
  isHidden(question.render) ? findRemote(question.render) : undefined

/** The question's render when the browser has it: always but for one drawn on the server. */
function findRender(question: AnyQuestion): ((params: Params) => unknown) | undefined {
  if (!isHidden(question.render)) return question.render
  return findHiddenValue(question.render)?.value
}

/** The step that asks a question, whose saved data is the question's id and parameters. */
function questionStep(question: AnyQuestion) {
  const server = findQuestionServer(question)
  // Once for each question: its prompt, grade and skill all read it.
  const draw =
    server &&
    query(
      async (params: Params) => v.parse(Rendered, await server({ kind: 'render', params })),
      `question-${question.id}`,
    )
  const render = findRender(question)
  const { config } = createDerivedStep(question.step, {
    schema: { kind: v.literal(question.id), params: Params },
    data: ({ params }) => {
      if (render) return render(params) as Record<string, unknown>
      if (!draw) throw new Error(`The question ${question.id} has no render`)
      const drawn = draw(params)
      return Object.fromEntries(
        listDataNames(question.step.config.schema.data).map((name) => [
          name,
          drawn.then((data) => data[name]),
        ]),
      )
    },
  })
  return createStep({
    ...config,
    // Part of the step rather than a SkillContext around it, which a retry in its feedback wouldn't inherit.
    skill: async (data) => {
      const declared = resolveSkill(question, data.params)
      try {
        const found = typeof config.skill === 'function' ? await config.skill(data) : config.skill
        return found && isWithin(found, declared) ? found : declared
      } catch (error) {
        console.error('Could not find a more precise skill for a question', error)
        return declared
      }
    },
  })
}

/** How many times a question whose skill depends on its parameters is drawn, to find the skill asked. */
const ATTEMPTS = 100

/**
 * A bank of questions.
 * Its `Practice` is an endless series of them, drawn at random,
 * restricted to a skill and its subgraph, or to some questions, if given.
 *
 * @example
 * export const bank = createQuestionBank(powerRule, chainRule)
 *
 * // In a page:
 * <bank.Practice id="entrainement" />
 * <bank.Practice id="derivees" skill="analysis/derivatives" />
 */
export function createQuestionBank<const Q extends readonly AnyQuestion[]>(...list: Q) {
  type Id = Q[number]['id']
  type Rendered = Q[number] extends Question<string, infer D> ? D : never
  // `kind` is the name saved answers already use for the question's id.
  type Data = { kind: Id; params: Params }
  type Filter = { skill?: SkillId; questions?: readonly Id[] }

  if (list.length === 0) throw new Error('A question bank needs at least one question')
  const byId = new Map<string, AnyQuestion>()
  for (const question of list) {
    if (byId.has(question.id)) throw new Error(`The question id "${question.id}" is defined twice`)
    byId.set(question.id, question)
  }
  const questions = list.map((question) => question.id) as [Id, ...Id[]]
  const Data = v.object({ kind: v.picklist(questions), params: Params })

  function generate(filter: Filter = {}, seed?: string | number): Data {
    const random = createRandom(seed)
    const candidates = questions.filter((id) => filter.questions?.includes(id) ?? true)
    for (const kind of random.shuffle(candidates)) {
      const question = byId.get(kind)!
      const attempts = typeof question.skill === 'function' ? ATTEMPTS : 1
      for (let i = 0; i < attempts; i++) {
        const params = question.generate(random)
        if (!filter.skill || isWithin(resolveSkill(question, params), filter.skill)) {
          return { kind, params }
        }
      }
    }
    throw new Error(`No question of this bank matches ${JSON.stringify(filter)}`)
  }

  const render = (data: Data) => {
    const draw = findRender(byId.get(data.kind)!)
    if (!draw)
      throw new Error(`The question ${data.kind} is drawn on the server, which alone renders it`)
    return draw(data.params) as Rendered
  }

  /** The skill a question practises, before its step finds a more precise one. */
  const skill = (data: Data) => resolveSkill(byId.get(data.kind)!, data.params)

  /** The skills its questions can practise, found by drawing those whose skill depends on their parameters. */
  function listSkills(filter: Filter = {}): SkillId[] {
    const found = list
      .filter((question) => filter.questions?.includes(question.id as Id) ?? true)
      .flatMap((question) => {
        if (typeof question.skill !== 'function') return [question.skill]
        // Seeded, to find the same skills each time.
        const random = createRandom(question.id)
        return Array.from({ length: ATTEMPTS }, () =>
          resolveSkill(question, question.generate(random)),
        )
      })
    return [...new Set(found)]
      .filter((id) => !filter.skill || isWithin(id, filter.skill))
      .sort((a, b) => a.localeCompare(b))
  }

  // The id is saved with the parameters, so that a saved question is restored with its own step.
  const steps = Object.fromEntries(
    list.map((question) => [question.id, questionStep(question)]),
  ) as unknown as Record<Id, Component<{ data: Data; grader?: Grader }>>

  /** The server function that grades a question drawn on the server. */
  const findGrader = (kind: Id): Grader | undefined => {
    const server = findQuestionServer(byId.get(kind)!)
    if (!server) return undefined
    return async (request) =>
      v.parse(
        GradeResponse,
        await server({ ...request, kind: 'grade', params: request.data.params as Params }),
      )
  }

  function PracticeQuestion(props: { saved: unknown; filter: Filter }) {
    const fresh = untrack(() =>
      generate({ skill: props.filter.skill, questions: props.filter.questions }),
    )
    const data = createMemo(() => {
      const saved = v.safeParse(Data, props.saved)
      return saved.success ? saved.output : fresh
    })
    const Step = dynamic((): Component<{ data: Data; grader?: Grader }> => steps[data().kind])
    return <Step data={data()} grader={findGrader(data().kind)} />
  }

  /**
   * An endless series of questions from the bank, restricted to a skill or some questions if given.
   * Resubmissions are off by default, as a new question follows each answer.
   *
   * @example
   * <bank.Practice id="entrainement" skill="numerical/integration" />
   */
  function Practice(props: Filter & { id: string; options?: Options }) {
    const recorder = useContext(PageRecorder)
    untrack(() =>
      recorder?.practice?.({
        sequenceId: props.id,
        skills: listSkills(props),
        questionsGradedOnServer: list.flatMap((question) =>
          isHidden(question.render) ? [question.id] : [],
        ),
      }),
    )
    return (
      <Sequence
        id={props.id}
        options={{ allowResubmissions: false, ...props.options }}
        next={(page) => <PracticeQuestion saved={page.saved} filter={props} />}
      />
    )
  }

  return { Practice, generate, render, skill, listSkills, questions, steps }
}
