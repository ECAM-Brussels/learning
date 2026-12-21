import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { For, Show } from 'solid-js'
import * as v from 'valibot'

await import('./test.mocks')
const { testConversation, conversation } = await import('./script')
const { answers, shows, asks, refuses, ends } = await import('./turns')
const { createStep } = await import('./base')
const { converse } = await import('./conversation')
const { Figure } = await import('@learning/components')

const Half = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      La moitié de {ctx.data.n}
      {'\u202f'}? {ctx.inputs.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) * 2 === ctx.data.n,
})

const Double = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      Le double de {ctx.data.n}
      {'\u202f'}? {ctx.inputs.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) === ctx.data.n * 2,
  feedback: (ctx) => (
    <Show when={!ctx.correct}>
      <Half n={ctx.data.n * 2}>
        <ctx.Self />
      </Half>
    </Show>
  ),
})

const Pair = createStep({
  schema: { data: {}, inputs: { a: 'string', b: 'string' } },
  prompt: (ctx) => (
    <p>
      {ctx.inputs.a} et {ctx.inputs.b}
    </p>
  ),
  grade: (ctx) => ctx.inputs.a === '1' && ctx.inputs.b === '2',
})

/** An icon, as `CheckMark` draws a mark: an image named by its label, without text. */
const Mark = (props: { correct: boolean }) => (
  <span role="img" aria-label={props.correct ? 'Correct' : 'Incorrect'}>
    <svg aria-hidden="true" />
  </span>
)

/** Marks each field once graded, as a step whose fields are right or wrong apart does. */
const MarkedPair = createStep({
  options: { allowResubmissions: true },
  schema: { data: {}, inputs: { a: 'string', b: 'string' } },
  prompt: (ctx) => (
    <>
      <p>
        a{'\u00a0'}: {ctx.inputs.a}
        <Show when={ctx.state.correct !== undefined}>
          <Mark correct={ctx.state.saved?.a === '1'} />
        </Show>
      </p>
      <p>
        b{'\u00a0'}: {ctx.inputs.b}
        <Show when={ctx.state.correct !== undefined}>
          <Mark correct={ctx.state.saved?.b === '2'} />
        </Show>
      </p>
    </>
  ),
  grade: (ctx) => ctx.inputs.a === '1' && ctx.inputs.b === '2',
})

/** Its feedback draws a triangle, an image whose text is the labels of its sides. */
const Side = createStep({
  schema: { data: {}, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      AC{'\u00a0'}: {ctx.inputs.answer}
    </p>
  ),
  grade: (ctx) => ctx.inputs.answer === '4',
  feedback: () => (
    <Figure
      fit={[
        [0, 0],
        [4, 3],
      ]}
      label="Un triangle rectangle"
    >
      <Figure.Polygon
        points={[
          [0, 0],
          [4, 0],
          [4, 3],
        ]}
        sides={['AC = 4']}
      />
    </Figure>
  ),
})

const Whole = createStep({
  schema: {
    data: {},
    inputs: {
      answer: v.pipe(
        v.string(),
        v.check((s) => !s.includes('/'), 'Pas de fraction'),
      ),
    },
  },
  prompt: (ctx) => (
    <p>
      Un entier{'\u00a0'}: {ctx.inputs.answer}
    </p>
  ),
  grade: (ctx) => ctx.inputs.answer === '2',
})

const Pick = createStep({
  schema: { data: {}, inputs: { selection: v.array(v.string()) } },
  prompt: (ctx) => (
    <For
      each={[
        ['a', 'Un, deux'],
        ['b', 'Trois'],
      ]}
    >
      {([key, text]) => (
        <label>
          <input
            type="radio"
            name="pick"
            data-field="selection"
            data-choice={key}
            onChange={() => ctx.state.set('selection', [key!])}
          />
          {text}
        </label>
      )}
    </For>
  ),
  grade: (ctx) => ctx.inputs.selection[0] === 'a',
  feedback: (ctx) => <p>{ctx.correct ? 'Bien' : 'Non'}</p>,
})

/** The line of this file holding this text, as a failure quotes it. */
const findLine = (text: string) =>
  readFileSync(import.meta.path, 'utf8')
    .split('\n')
    .findIndex((line) => line.includes(text)) + 1

describe('testConversation', () => {
  testConversation('tells which step asks, and what the page says', () => <Double n={3} />, [
    asks(Double, 'Le double de 3'),
    answers(Double, '5'),
    shows('La moitié de 6'),
    answers(Half, '3'),
    answers(Double, { answer: '6' }),
    ends(),
  ])

  testConversation(
    'compares text without its spaces, as formulas vary in them',
    () => <Double n={3} />,
    [asks(Double, 'Le    double de 3')],
  )

  test('an exercise of a page goes on after the question its feedback asks', async () => {
    localStorage.clear()
    // With an id, as on a page: `testConversation` puts its exercise within a step's context.
    const student = converse(() => <Double id="on-a-page" n={3} />)
    await student.answer('5')
    expect(await student.waiting()).toBe(Half)
    await student.answer('3')
    expect(await student.waiting()).toBe(Double)
    await student.answer('6')
    expect(await student.waitingCount()).toBe(0)
  })

  testConversation('shows only what appeared since the last answer', () => <Double n={3} />, [
    answers(Double, '5'),
    shows('La moitié de 6'),
    answers(Half, '3'),
    shows('Le double de 3'),
  ])

  testConversation(
    'ticks a choice by its key, or by its text, commas included',
    () => <Pick options={{ allowResubmissions: true }} />,
    [answers(Pick, 'b'), shows('Non'), answers(Pick, 'Un, deux'), shows('Bien')],
  )

  testConversation('names fields by their input', () => <Pair />, [
    answers(Pair, { b: '2', a: '1' }),
    ends(),
  ])

  testConversation(
    'answers a step that allows resubmissions again after a wrong answer',
    () => <Half n={8} options={{ allowResubmissions: true }} />,
    [answers(Half, '3'), answers(Half, '4'), ends()],
  )

  testConversation(
    'reads a mark drawn as an icon by its label, in its place',
    () => <MarkedPair />,
    [
      answers(MarkedPair, { a: '1', b: '3' }),
      shows('CorrectIncorrect'),
      answers(MarkedPair, { a: '1', b: '2' }),
      shows('Correct'),
      ends(),
    ],
  )

  testConversation('reads the labels inside a figure, not its description', () => <Side />, [
    answers(Side, '3'),
    shows('AC = 4'),
    ends(),
  ])

  test('text shown before the last answer no longer counts', async () => {
    localStorage.clear()
    const student = converse(() => <Double id="before" n={3} />, { timeout: 300 })
    await student.answer('5')
    await expect(student.sees('Le double de 3')).rejects.toThrow('since the last answer')
  })

  test('names fields only as the exercise does', () => {
    // @ts-expect-error -- Pair has no field c.
    answers(Pair, { a: '1', c: '2' })
    // @ts-expect-error -- Pair's b is missing.
    answers(Pair, { a: '1' })
    // @ts-expect-error -- Pair has two fields: they must be named.
    answers(Pair, '1')
  })

  testConversation('refuses an answer its checks refuse, and says why', () => <Whole />, [
    refuses(Whole, '1/2', { because: 'Pas de fraction' }),
    answers(Whole, '2'),
    ends(),
  ])
})

describe('a failing conversation', () => {
  test('names the turn as written, and its line', async () => {
    const run = conversation('fails on its second turn', () => <Double n={3} />, [
      answers(Double, '5'),
      asks(Double), // the turn that fails
    ])
    await expect(run()).rejects.toThrow(
      `Turn 2, line ${findLine('the turn that fails')}: asks(Double): another exercise asks instead: La moitié de 6`,
    )
  })

  test('names a turn written in a string as a string', async () => {
    const run = conversation('the same title', () => <Double n={3} />, [
      asks(Double, 'answers(1)'), // first of the same title
    ])
    await expect(run()).rejects.toThrow(
      `Turn 1, line ${findLine('first of the same title')}: asks(Double, 'answers(1)'): the question says instead`,
    )
  })

  test('tells apart scripts of the same title', async () => {
    const run = conversation('the same title', () => <Double n={3} />, [
      answers(Double, '5'),
      ends(), // second of the same title
    ])
    await expect(run()).rejects.toThrow(
      `Turn 2, line ${findLine('second of the same title')}: ends(): 1 question(s) still wait for an answer`,
    )
  })

  test('names only the turn when the file shows other turns', async () => {
    const turns = [answers(Double, '5'), ends()]
    await expect(conversation('built elsewhere', () => <Double n={3} />, turns)()).rejects.toThrow(
      /^Turn 2: 1 question/,
    )
  })

  test('says which fields the exercise has', async () => {
    const run = conversation('a field it lacks', () => <Pair />, [
      answers(Pair, { a: '1', c: '2' } as never),
    ])
    await expect(run()).rejects.toThrow('The step waiting has no field c, but a, b')
  })

  test("says what refused an answer that can't be refused", async () => {
    const run = conversation('nothing to refuse', () => <Whole />, [
      refuses(Whole, '2', { because: 'Pas de fraction' }),
    ])
    await expect(run()).rejects.toThrow('Turn 1')
  })
})
