import type { JSX } from '@solidjs/web'
import { mock } from 'bun:test'

/** The components exercises use, without the editors and renderers that need a real browser. */
await mock.module('@learning/components', async () => {
  const { Boundary, ErrorFallback } = await import('../../../components/src/Boundary')
  const { ClientOnly } = await import('../../../components/src/ClientOnly')
  const { Form } = await import('../../../components/src/Form')
  const { FeedbackContext } = await import('../../../components/src/FeedbackContext')
  const { Pagination } = await import('../../../components/src/Pagination')
  const { Scope } = await import('../../../components/src/Scope')
  const { Attempt } = await import('../../../components/src/Attempt')
  const { CheckMark } = await import('../../../components/src/CheckMark')
  const { Question } = await import('../../../components/src/Environment')
  const { Coach } = await import('../../../components/src/Coach')
  const { Modal } = await import('../../../components/src/Modal')
  const { Markdown } = await import('../../../components/src/Markdown')
  const { Table } = await import('../../../components/src/Table')
  const { PageRecorder, useLang } = await import('../../../components/src/Meta')
  const progress = await import('../../../components/src/Progress')
  const notation = await import('../../../components/src/MathNotation')
  const hero = await import('../../../components/src/Hero')
  const classHelpers = await import('../../../components/src/classes')
  const { GraphDiagram, TreeDiagram } = await import('../../../components/src/Diagrams')
  const { Figure } = await import('../../../components/src/Figure')
  await import('../../../components/src/jsxgraphStubs')
  const { Board } = await import('../../../components/src/Board')
  // A point's coordinates as two inputs, one answer of a conversation test, `answers(Step, '4 ; 2')`.
  await mock.module('../../../components/src/CoordinatesField', () => ({
    default: (props: {
      name: string
      value?: [number, number]
      onInput?: (coordinates: [number | undefined, number | undefined]) => void
      readonly?: boolean
    }) => {
      const inputs: HTMLInputElement[] = []
      const parse = (text: string) => (text.trim() === '' ? undefined : Math.round(Number(text)))
      return [0, 1].map((i) => (
        <input
          ref={(el) => (inputs[i] = el)}
          data-field={props.name}
          data-part={i}
          value={props.value?.[i] ?? ''}
          readonly={props.readonly}
          onInput={() => props.onInput?.([parse(inputs[0]!.value), parse(inputs[1]!.value)])}
        />
      ))
    },
  }))
  const { PointInput } = await import('../../../components/src/PointInput')
  return {
    ...progress,
    ...notation,
    ...hero,
    ...classHelpers,
    Attempt,
    // Its maths as their LaTeX, as `Latex` below shows them, so that a script names a choice as it is written.
    Markdown: (props: { value?: string; class?: string; inline?: boolean }) => (
      <Markdown
        class={props.class}
        inline={props.inline}
        value={props.value?.replace(/\$([^$]+)\$/g, (_, latex: string) => `\`${latex}\``)}
      />
    ),
    Board,
    CheckMark,
    Question,
    Coach,
    Boundary,
    ClientOnly,
    Figure,
    GraphDiagram,
    TreeDiagram,
    ErrorFallback,
    Form,
    FeedbackContext,
    Pagination,
    PointInput,
    Modal,
    PageRecorder,
    Scope,
    Table,
    useLang,
    MathField: (props: JSX.InputHTMLAttributes<HTMLInputElement>) => (
      <input data-testid="math-field" {...props} />
    ),
    QuantityField: (props: JSX.InputHTMLAttributes<HTMLInputElement>) => (
      <input data-testid="quantity-field" {...props} />
    ),
    VectorField: (props: JSX.InputHTMLAttributes<HTMLInputElement> & { dimension: number }) => (
      <input data-testid="vector-field" data-dimension={props.dimension} {...props} />
    ),
    Youtube: (props: { src: string }) => <div data-testid="video" data-src={props.src} />,
    Highlight: (props: { code: string }) => <pre>{props.code}</pre>,
    Latex: (props: { value: string }) => <span>{props.value}</span>,
    Python: () => null,
    // The editor, Monaco or CodeMirror, as a text area: what the student types is its value.
    Code: (props: { children: string; onChange?: (value: string) => void; readOnly?: boolean }) => (
      <textarea
        data-testid="code"
        value={props.children}
        readonly={props.readOnly}
        onInput={(e) => props.onChange?.(e.currentTarget.value)}
      />
    ),
  }
})
