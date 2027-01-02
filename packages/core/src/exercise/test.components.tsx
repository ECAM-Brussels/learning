import type { JSX } from '@solidjs/web'
import { mock } from 'bun:test'

/** The components exercises use, without the editors and renderers that need a real browser. */
await mock.module('@learning/components', async () => {
  const { Boundary, ErrorFallback, Pending, Skeleton } =
    await import('../../../components/src/Boundary')
  const { ClientOnly } = await import('../../../components/src/ClientOnly')
  const { Form } = await import('../../../components/src/Form')
  const { FeedbackContext } = await import('../../../components/src/FeedbackContext')
  const { Pagination } = await import('../../../components/src/Pagination')
  const { Scope } = await import('../../../components/src/Scope')
  const { Spinner } = await import('../../../components/src/Spinner')
  const { Attempt } = await import('../../../components/src/Attempt')
  const { CheckMark } = await import('../../../components/src/CheckMark')
  const environments = await import('../../../components/src/Environment')
  const { Coach } = await import('../../../components/src/Coach')
  const { Modal } = await import('../../../components/src/Modal')
  const { Table } = await import('../../../components/src/Table')
  const { InlineCode, TestResults } = await import('../../../components/src/TestResults')
  const { PageRecorder, useLang } = await import('../../../components/src/Meta')
  const progress = await import('../../../components/src/Progress')
  const notation = await import('../../../components/src/MathNotation')
  const hero = await import('../../../components/src/Hero')
  const classHelpers = await import('../../../components/src/classes')
  const keyboard = await import('../../../components/src/keyboardOpen')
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
  const { Geogebra } = await import('../../../components/src/Geogebra')
  const { Formula } = await import('../../../components/src/Formula')
  const { Steps } = await import('../../../components/src/LearningSequence')
  const { createContext } = await import('solid-js')
  return {
    ...progress,
    ...notation,
    ...hero,
    ...classHelpers,
    ...keyboard,
    Attempt,
    Board,
    CheckMark,
    ...environments,
    Coach,
    Boundary,
    Pending,
    Skeleton,
    Spinner,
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
    TestResults,
    InlineCode,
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
    preloadMathLive: () => {},
    Youtube: (props: { src: string }) => <div data-testid="video" data-src={props.src} />,
    Geogebra,
    Formula,
    Steps,
    // reveal.js needs a real browser; drawing on a deck, a server.
    Deck: (props: { children?: JSX.Element }) => <div data-testid="deck">{props.children}</div>,
    AnnotationsContext: createContext(null),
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
