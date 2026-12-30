import { Figure, Geogebra, Steps, Youtube } from '@learning/components'
import { listDataNames, Sequence } from '@learning/core'
import { snippets, type SnippetName } from '@learning/mdx/snippets'
import { lazy, type Component } from 'solid-js'

type AnyComponent = Component<Record<string, unknown>>

/** What a playground page may use, by the name it writes. */
export type Allowed = {
  /** Where a course's page imports it from, which a page of the playground may also write. */
  module: string
  /** The name it is exported as there: `Figure` for `Figure.Grid`. */
  export: string
  /** A step saves answers, and needs an `id` unless a `Sequence` gives one. */
  step?: boolean
  component: AnyComponent & { preload?: () => Promise<unknown> }
  /** What it is exported as, loaded: what a page's code meets under its name, a step as a step. */
  load: () => Promise<unknown>
  /**
   * The props it takes: for a step, those of its data, besides `id`, `skill` and `options`,
   * or none listed when its data is one of several shapes, which its schema checks.
   */
  props: () => Promise<string[] | undefined>
  /** What it takes inside, if anything. */
  children?: boolean
  /** What the menu « Insérer » writes, and the editors' completion: `$1` is where the cursor goes. */
  snippet: string
}

/** The props a page may give every step, besides its data: none that takes a function. */
const STEP_PROPS = ['id', 'skill', 'options']

/** A step of `@learning/exercises`, loaded once a page uses it, as `snippets` (`@learning/mdx`) describes it. */
function step<M extends Record<string, unknown>>(
  name: keyof M & SnippetName,
  load: () => Promise<M>,
): Allowed {
  const component = lazy(load, { export: name }) as Allowed['component']
  return {
    ...snippets[name],
    component,
    load: async () => (await load())[name],
    props: async () => {
      const loaded = (await load())[name] as { config?: { schema: { data: never } } }
      const data = loaded.config ? listDataNames(loaded.config.schema.data) : []
      return data.length > 0 ? [...STEP_PROPS, ...data] : undefined
    },
  }
}

/** A component of the platform, already in the page's bundle. */
function part(name: SnippetName, component: unknown, props: string[]): Allowed {
  return {
    ...snippets[name],
    component: component as AnyComponent,
    load: () => Promise.resolve(component),
    props: () => Promise.resolve(props),
  }
}

/**
 * The components a playground page has without an import, its exercises, figures and embeds:
 * none reaches the server beyond the CAS, or needs what the sandboxed frame lacks.
 */
export const allowed: Record<string, Allowed> = {
  Expand: step('Expand', () => import('@learning/exercises/math/algebra/Expand')),
  Factor: step('Factor', () => import('@learning/exercises/math/algebra/Factor')),
  CommonFactor: step('CommonFactor', () => import('@learning/exercises/math/algebra/CommonFactor')),
  CompleteSquare: step(
    'CompleteSquare',
    () => import('@learning/exercises/math/algebra/CompleteSquare'),
  ),
  RemarkableIdentity: step(
    'RemarkableIdentity',
    () => import('@learning/exercises/math/algebra/RemarkableIdentity'),
  ),
  Root: step('Root', () => import('@learning/exercises/math/algebra/Root')),
  Derivative: step('Derivative', () => import('@learning/exercises/math/calculus/Derivative')),
  DerivativeAtPoint: step(
    'DerivativeAtPoint',
    () => import('@learning/exercises/math/calculus/DerivativeAtPoint'),
  ),
  Integrate: step('Integrate', () => import('@learning/exercises/math/calculus/Integrate')),
  Antiderivative: step(
    'Antiderivative',
    () => import('@learning/exercises/math/calculus/Integrate'),
  ),
  Pythagoras: step('Pythagoras', () => import('@learning/exercises/math/geometry/Pythagoras')),
  CoordinatePythagoras: step(
    'CoordinatePythagoras',
    () => import('@learning/exercises/math/geometry/CoordinatePythagoras'),
  ),
  RightTriangleAngle: step(
    'RightTriangleAngle',
    () => import('@learning/exercises/math/geometry/RightTriangleAngle'),
  ),
  VectorNorm: step('VectorNorm', () => import('@learning/exercises/math/geometry/VectorNorm')),
  MultipleChoice: step('MultipleChoice', () => import('@learning/exercises/MultipleChoice')),
  Sequence: {
    ...snippets.Sequence,
    component: Sequence as unknown as AnyComponent,
    load: () => Promise.resolve(Sequence),
    props: () => Promise.resolve(['id', 'options']),
  },
  Figure: part('Figure', Figure, [
    'fit',
    'margin',
    'wholeUnits',
    'unit',
    'size',
    'padding',
    'label',
    'class',
  ]),
  'Figure.Grid': part('Figure.Grid', Figure.Grid, ['step']),
  'Figure.Axes': part('Figure.Axes', Figure.Axes, ['every']),
  'Figure.Point': part('Figure.Point', Figure.Point, ['at', 'name', 'nameAwayFrom', 'dot']),
  'Figure.Segment': part('Figure.Segment', Figure.Segment, ['from', 'to', 'dashed', 'thick']),
  'Figure.Arrow': part('Figure.Arrow', Figure.Arrow, [
    'from',
    'to',
    'label',
    'labelAwayFrom',
    'class',
  ]),
  'Figure.Polygon': part('Figure.Polygon', Figure.Polygon, [
    'points',
    'names',
    'sides',
    'fill',
    'dashed',
    'open',
  ]),
  'Figure.RightAngle': part('Figure.RightAngle', Figure.RightAngle, ['at', 'towards', 'size']),
  'Figure.Angle': part('Figure.Angle', Figure.Angle, ['at', 'between', 'label']),
  'Figure.Rectangle': part('Figure.Rectangle', Figure.Rectangle, [
    'at',
    'width',
    'height',
    'fill',
    'dashed',
    'label',
  ]),
  'Figure.Length': part('Figure.Length', Figure.Length, ['from', 'to', 'awayFrom']),
  'Figure.Label': part('Figure.Label', Figure.Label, ['at']),
  Geogebra: part('Geogebra', Geogebra, ['id', 'width', 'height', 'class']),
  Youtube: part('Youtube', Youtube, ['src', 'width', 'height', 'zoom', 'class']),
  Steps: part('Steps', Steps, []),
}

/** Whether a page may use the component it writes `name`. */
export const isAllowed = (name: string) => Object.hasOwn(allowed, name)

/**
 * The parts of a deck, which the pipeline makes of `:::::deck` and a page may write itself,
 * such as `<Deck.Standout>` (`content/doc/pages/slides.mdx`).
 * Listed: in development, the `Deck` imported is a wrapper (solid-refresh) that doesn't own them.
 */
const deckParts = [
  'Slide',
  'Title',
  'Section',
  'Standout',
  'Stack',
  'Fragment',
  'Columns',
  'Notes',
  'Alert',
] as const

export const isDeckPart = (name: string) =>
  name.startsWith('Deck.') && (deckParts as readonly string[]).includes(name.slice('Deck.'.length))
