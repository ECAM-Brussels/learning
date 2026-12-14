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
  const { Coach } = await import('../../../components/src/Coach')
  const { Modal } = await import('../../../components/src/Modal')
  const { Table } = await import('../../../components/src/Table')
  const { PageRecorder, useLang } = await import('../../../components/src/Meta')
  const progress = await import('../../../components/src/Progress')
  const classHelpers = await import('../../../components/src/classes')
  const { GraphDiagram, TreeDiagram } = await import('../../../components/src/Diagrams')
  const { Figure } = await import('../../../components/src/Figure')
  await import('../../../components/src/jsxgraphStubs')
  const { Board } = await import('../../../components/src/Board')
  const { PointInput } = await import('../../../components/src/PointInput')
  return {
    ...progress,
    ...classHelpers,
    Attempt,
    Board,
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
    Youtube: (props: { src: string }) => <div data-testid="video" data-src={props.src} />,
    Highlight: (props: { code: string }) => <pre>{props.code}</pre>,
    Latex: (props: { value: string }) => <span>{props.value}</span>,
    Python: () => null,
  }
})
