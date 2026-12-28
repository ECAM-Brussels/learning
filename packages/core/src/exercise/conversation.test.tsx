import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { For, Show } from 'solid-js'
import * as v from 'valibot'

await import('./test.mocks')
const { conversation } = await import('./script')
// The words of a script as a test imports them.
const { answers, shows, asks, refuses, ends } = await import('../../testing')
const { createStep } = await import('./createStep')
const { converse } = await import('./conversation')
const { Figure } = await import('@learning/components')

const Half = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      La moitié de {ctx.data.n}
      {'\u202f'}? {ctx.fields.answer}
    </p>
  ),
  grade: (ctx) => Number(ctx.inputs.answer) * 2 === ctx.data.n,
})

const Double = createStep({
  schema: { data: { n: 'number' }, inputs: { answer: 'string' } },
  prompt: (ctx) => (
    <p>
      Le double de {ctx.data.n}
      {'\u202f'}? {ctx.fields.answer}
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
      {ctx.fields.a} et {ctx.fields.b}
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
        a{'\u00a0'}: {ctx.fields.a}
        <Show when={ctx.draft.correct !== undefined}>
          <Mark correct={ctx.draft.saved?.a === '1'} />
        </Show>
      </p>
      <p>
        b{'\u00a0'}: {ctx.fields.b}
        <Show when={ctx.draft.correct !== undefined}>
          <Mark correct={ctx.draft.saved?.b === '2'} />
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
      AC{'\u00a0'}: {ctx.fields.answer}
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
      Un entier{'\u00a0'}: {ctx.fields.answer}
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
            onChange={() => ctx.draft.set('selection', [key!])}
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

describe('conversation', () => {
  test(
    'tells which step asks, and what the page says',
    conversation(
      () => <Double n={3} />,
      [
        asks(Double, 'Le double de 3'),
        answers(Double, '5'),
        shows('La moitié de 6'),
        answers(Half, '3'),
        answers(Double, { answer: '6' }),
        ends(),
      ],
    ),
  )

  test(
    'compares text without its spaces, as formulas vary in them',
    conversation(() => <Double n={3} />, [asks(Double, 'Le    double de 3')]),
  )

  test('an exercise of a page goes on after the question its feedback asks', async () => {
    localStorage.clear()
    // With an id, as on a page: `conversation` puts its exercise within a step's context.
    const student = converse(() => <Double id="on-a-page" n={3} />)
    await student.answer('5')
    expect(await student.waiting()).toBe(Half)
    await student.answer('3')
    expect(await student.waiting()).toBe(Double)
    await student.answer('6')
    expect(await student.waitingCount()).toBe(0)
  })

  test(
    'shows only what appeared since the last answer',
    conversation(
      () => <Double n={3} />,
      [answers(Double, '5'), shows('La moitié de 6'), answers(Half, '3'), shows('Le double de 3')],
    ),
  )

  test(
    'ticks a choice by its key, or by its text, commas included',
    conversation(
      () => <Pick options={{ allowResubmissions: true }} />,
      [answers(Pick, 'b'), shows('Non'), answers(Pick, 'Un, deux'), shows('Bien')],
    ),
  )

  test(
    'names fields by their input',
    conversation(() => <Pair />, [answers(Pair, { b: '2', a: '1' }), ends()]),
  )

  test(
    'answers a step that allows resubmissions again after a wrong answer',
    conversation(
      () => <Half n={8} options={{ allowResubmissions: true }} />,
      [answers(Half, '3'), answers(Half, '4'), ends()],
    ),
  )

  test(
    'reads a mark drawn as an icon by its label, in its place',
    conversation(
      () => <MarkedPair />,
      [
        answers(MarkedPair, { a: '1', b: '3' }),
        shows('CorrectIncorrect'),
        answers(MarkedPair, { a: '1', b: '2' }),
        shows('Correct'),
        ends(),
      ],
    ),
  )

  test(
    'reads the labels inside a figure, not its description',
    conversation(() => <Side />, [answers(Side, '3'), shows('AC = 4'), ends()]),
  )

  test('text shown before the last answer no longer counts', async () => {
    localStorage.clear()
    const student = converse(() => <Double id="before" n={3} />, { timeout: 300 })
    await student.answer('5')
    await expect(student.sees('Le double de 3')).rejects.toThrow('since the last answer')
  })

  test('names fields only as the exercise does', () => {
    expect(() => {
      // @ts-expect-error -- Pair has no field c.
      answers(Pair, { a: '1', c: '2' })
      // @ts-expect-error -- Pair has two fields: they must be named.
      answers(Pair, '1')
    }).not.toThrow()
  })

  test('refuses an answer its checks refuse, and says why', async () => {
    const run = conversation(
      () => <Whole />,
      [refuses(Whole, '1/2', { because: 'Pas de fraction' }), answers(Whole, '2'), ends()],
    )
    await expect(run()).resolves.toBeUndefined()
  })
})

describe('a failing conversation', () => {
  test('names the turn as written, and its line', async () => {
    const run = conversation(
      () => <Double n={3} />,
      [
        answers(Double, '5'),
        asks(Double), // the turn that fails
      ],
    )
    await expect(run()).rejects.toThrow(
      `Turn 2, line ${findLine('the turn that fails')}: asks(Double): another exercise asks instead: La moitié de 6`,
    )
  })

  test('names a turn written in a string as a string', async () => {
    const run = conversation(
      () => <Double n={3} />,
      [
        asks(Double, 'answers(1)'), // a turn in a string
      ],
    )
    await expect(run()).rejects.toThrow(
      `Turn 1, line ${findLine('a turn in a string')}: asks(Double, 'answers(1)'): the question says instead`,
    )
  })

  test('tells apart scripts of the same words', async () => {
    const run = conversation(
      () => <Double n={3} />,
      [
        answers(Double, '5'),
        ends(), // the second of these words
      ],
    )
    await expect(run()).rejects.toThrow(
      `Turn 2, line ${findLine('the second of these words')}: ends(): 1 question(s) still wait for an answer`,
    )
  })

  test('names only the turn when the file shows other turns', async () => {
    const turns = [answers(Double, '5'), ends()]
    await expect(conversation(() => <Double n={3} />, turns)()).rejects.toThrow(
      /^Turn 2: 1 question/,
    )
  })

  test('says which fields the exercise has', async () => {
    const run = conversation(() => <Pair />, [answers(Pair, { a: '1', c: '2' } as never)])
    await expect(run()).rejects.toThrow('The step waiting has no field c, but a, b')
  })

  test("says what refused an answer that can't be refused", async () => {
    const run = conversation(() => <Whole />, [refuses(Whole, '2', { because: 'Pas de fraction' })])
    await expect(run()).rejects.toThrow('Turn 1')
  })
})
