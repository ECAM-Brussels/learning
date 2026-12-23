import { Attempt } from '@learning/components'
import {
  createStep,
  describeFormulaIssue,
  describeReactionIssue,
  describeSyntaxIssue,
  parseFormula,
  parseReaction,
  tex,
} from '@learning/core'
import { For, Show } from 'solid-js'

/** Why the text typed so far can't be read, if it can't, as the student types. */
function SyntaxHint(props: { text: unknown; kind: 'formula' | 'reaction' }) {
  const issue = () => {
    if (typeof props.text !== 'string' || !props.text.trim()) return undefined
    const parsed = props.kind === 'formula' ? parseFormula(props.text) : parseReaction(props.text)
    return parsed.success ? undefined : parsed.issue
  }
  return (
    <Show when={issue()}>
      {(found) => <p class="text-sm text-red-800">{describeSyntaxIssue(found())}</p>}
    </Show>
  )
}

export const WriteFormula = createStep({
  schema: {
    data: { name: 'string', expected: 'formula' },
    inputs: { attempt: 'formula' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Écrivez la formule de {ctx.data.name}
        {'\u00a0'}:
      </p>
      <Attempt>
        <ctx.fields.attempt />
      </Attempt>
      <SyntaxHint text={ctx.draft.current.attempt} kind="formula" />
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.isEqual(ctx.data.expected),
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <For each={ctx.inputs.attempt.diagnose(ctx.data.expected)}>
        {(issue) => <p>{describeFormulaIssue(issue)}</p>}
      </For>
      <ctx.Self />
    </Show>
  ),
})

export const Balance = createStep({
  schema: {
    data: { reaction: 'reaction' },
    inputs: { attempt: 'reaction' },
  },
  prompt: (ctx) => (
    <>
      <p>
        Équilibrez l'équation {tex`${ctx.data.reaction.latex()}`}, avec les plus petits coefficients
        entiers{'\u00a0'}:
      </p>
      <Attempt>
        <ctx.fields.attempt />
      </Attempt>
      <SyntaxHint text={ctx.draft.current.attempt} kind="reaction" />
    </>
  ),
  grade: (ctx) => ctx.inputs.attempt.diagnose(ctx.data.reaction.balance()).length === 0,
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <For each={ctx.inputs.attempt.diagnose(ctx.data.reaction.balance())}>
        {(issue) => <p>{describeReactionIssue(issue)}</p>}
      </For>
      <ctx.Self />
    </Show>
  ),
})
