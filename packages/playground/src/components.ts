import { Deck, Figure, Geogebra, Steps, Youtube } from '@learning/components'
import { listDataNames, Sequence } from '@learning/core'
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
  /**
   * The props it takes: for a step, those of its data, besides `id`, `skill` and `options`,
   * or none listed when its data is one of several shapes, which its schema checks.
   */
  props: () => Promise<string[] | undefined>
  /** What it takes inside, if anything. */
  children?: boolean
  /** What the menu « Insérer » writes, and Monaco's completion: `$1` is where the cursor goes. */
  snippet: string
}

/** The props a page may give every step, besides its data: none that takes a function. */
const STEP_PROPS = ['id', 'skill', 'options']

/** A step of `@learning/exercises`, loaded once a page uses it. */
function step<M extends Record<string, unknown>>(
  module: string,
  load: () => Promise<M>,
  name: keyof M & string,
  snippet: string,
): Allowed {
  const component = lazy(load, { export: name }) as Allowed['component']
  return {
    module,
    export: name,
    step: true,
    component,
    props: async () => {
      const loaded = (await load())[name] as { config?: { schema: { data: never } } }
      const data = loaded.config ? listDataNames(loaded.config.schema.data) : []
      return data.length > 0 ? [...STEP_PROPS, ...data] : undefined
    },
    children: true,
    snippet,
  }
}

const exercises = '@learning/exercises'

/** A component of the platform, already in the page's bundle. */
function part(
  module: string,
  name: string,
  component: unknown,
  props: string[],
  snippet: string,
  children = false,
): Allowed {
  return {
    module,
    export: name.split('.')[0]!,
    component: component as AnyComponent,
    props: () => Promise.resolve(props),
    children,
    snippet,
  }
}

/**
 * The components a playground page may use, its exercises, figures and embeds:
 * none runs code of its own, or reaches the server beyond the CAS.
 * Each takes only values written as they are (`literal.ts`), never a function.
 */
export const allowed: Record<string, Allowed> = {
  Expand: step(
    `${exercises}/math/algebra/Expand`,
    () => import('@learning/exercises/math/algebra/Expand'),
    'Expand',
    '<Expand id="${1:developper}" expr="${2:(x + 2)^2}" />',
  ),
  Factor: step(
    `${exercises}/math/algebra/Factor`,
    () => import('@learning/exercises/math/algebra/Factor'),
    'Factor',
    '<Factor id="${1:factoriser}" expr="${2:x^2 - 5x + 6}" />',
  ),
  CommonFactor: step(
    `${exercises}/math/algebra/CommonFactor`,
    () => import('@learning/exercises/math/algebra/CommonFactor'),
    'CommonFactor',
    '<CommonFactor id="${1:facteur-commun}" expr="${2:6x^2 + 4x}" />',
  ),
  CompleteSquare: step(
    `${exercises}/math/algebra/CompleteSquare`,
    () => import('@learning/exercises/math/algebra/CompleteSquare'),
    'CompleteSquare',
    '<CompleteSquare id="${1:carre}" expr="${2:2(x - 1)^2 + 3}" />',
  ),
  RemarkableIdentity: step(
    `${exercises}/math/algebra/RemarkableIdentity`,
    () => import('@learning/exercises/math/algebra/RemarkableIdentity'),
    'RemarkableIdentity',
    '<RemarkableIdentity id="${1:identite}" expr="${2:x^2 - 9}" identity="${3:a^2 - b^2}" />',
  ),
  Root: step(
    `${exercises}/math/algebra/Root`,
    () => import('@learning/exercises/math/algebra/Root'),
    'Root',
    '<Root id="${1:racine}" expr="${2:x^2 - 5x + 6}" />',
  ),
  Derivative: step(
    `${exercises}/math/calculus/Derivative`,
    () => import('@learning/exercises/math/calculus/Derivative'),
    'Derivative',
    '<Derivative id="${1:derivee}" f="${2:x^3 - 2x}" />',
  ),
  DerivativeAtPoint: step(
    `${exercises}/math/calculus/DerivativeAtPoint`,
    () => import('@learning/exercises/math/calculus/DerivativeAtPoint'),
    'DerivativeAtPoint',
    '<DerivativeAtPoint id="${1:derivee-en-un-point}" f="${2:x^3}" x="${3:2}" />',
  ),
  Integrate: step(
    `${exercises}/math/calculus/Integrate`,
    () => import('@learning/exercises/math/calculus/Integrate'),
    'Integrate',
    '<Integrate id="${1:integrale}" expr="${2:3x^2 + 2x}" low="${3:0}" high="${4:2}" />',
  ),
  Antiderivative: step(
    `${exercises}/math/calculus/Integrate`,
    () => import('@learning/exercises/math/calculus/Integrate'),
    'Antiderivative',
    '<Antiderivative id="${1:primitive}" expr="${2:3x^2 + 2x}" />',
  ),
  Pythagoras: step(
    `${exercises}/math/geometry/Pythagoras`,
    () => import('@learning/exercises/math/geometry/Pythagoras'),
    'Pythagoras',
    '<Pythagoras id="${1:hypotenuse}" a="${2:3}" b="${3:4}" />',
  ),
  CoordinatePythagoras: step(
    `${exercises}/math/geometry/CoordinatePythagoras`,
    () => import('@learning/exercises/math/geometry/CoordinatePythagoras'),
    'CoordinatePythagoras',
    "<CoordinatePythagoras id=\"${1:distance}\" A={['1', '-2']} B={['4', '2']} triangle />",
  ),
  RightTriangleAngle: step(
    `${exercises}/math/geometry/RightTriangleAngle`,
    () => import('@learning/exercises/math/geometry/RightTriangleAngle'),
    'RightTriangleAngle',
    '<RightTriangleAngle id="${1:angle}" a="${2:4}" b="${3:3}" angle="A" />',
  ),
  VectorNorm: step(
    `${exercises}/math/geometry/VectorNorm`,
    () => import('@learning/exercises/math/geometry/VectorNorm'),
    'VectorNorm',
    "<VectorNorm id=\"${1:norme}\" components={['-2', '5']} triangle />",
  ),
  MultipleChoice: step(
    `${exercises}/MultipleChoice`,
    () => import('@learning/exercises/MultipleChoice'),
    'MultipleChoice',
    '<MultipleChoice\n  id="${1:qcm}"\n  prompt="${2:Quelle fonction est égale à sa dérivée\u202f?}"\n  choices={{ A: tex`x^2`, B: tex`e^x`, C: tex`\\\\ln x` }}\n  answer="${3:B}"\n/>',
  ),
  Sequence: {
    module: '@learning/core',
    export: 'Sequence',
    component: Sequence as unknown as AnyComponent,
    props: () => Promise.resolve(['id', 'options']),
    children: true,
    snippet:
      '<Sequence id="${1:serie}">\n  <Expand expr="(x + 1)^2" />\n  <Factor expr="x^2 - 1" />\n</Sequence>',
  },
  Figure: part(
    '@learning/components',
    'Figure',
    Figure,
    ['fit', 'margin', 'wholeUnits', 'unit', 'size', 'padding', 'label', 'class'],
    '<Figure fit={[[0, 0], [4, 3]]} margin={1} wholeUnits label="${1:Un vecteur}">\n  <Figure.Grid />\n  <Figure.Axes />\n  <Figure.Arrow from={[0, 0]} to={[4, 3]} label="\\\\vec v" />\n</Figure>',
    true,
  ),
  'Figure.Grid': part(
    '@learning/components',
    'Figure.Grid',
    Figure.Grid,
    ['step'],
    '<Figure.Grid />',
  ),
  'Figure.Axes': part(
    '@learning/components',
    'Figure.Axes',
    Figure.Axes,
    ['every'],
    '<Figure.Axes />',
  ),
  'Figure.Point': part(
    '@learning/components',
    'Figure.Point',
    Figure.Point,
    ['at', 'name', 'nameAwayFrom', 'dot'],
    '<Figure.Point at={[${1:1}, ${2:2}]} name="${3:A}" />',
  ),
  'Figure.Segment': part(
    '@learning/components',
    'Figure.Segment',
    Figure.Segment,
    ['from', 'to', 'dashed', 'thick'],
    '<Figure.Segment from={[0, 0]} to={[${1:3}, ${2:2}]} />',
  ),
  'Figure.Arrow': part(
    '@learning/components',
    'Figure.Arrow',
    Figure.Arrow,
    ['from', 'to', 'label', 'labelAwayFrom', 'class'],
    '<Figure.Arrow from={[0, 0]} to={[${1:3}, ${2:2}]} label="${3:\\\\vec u}" />',
  ),
  'Figure.Polygon': part(
    '@learning/components',
    'Figure.Polygon',
    Figure.Polygon,
    ['points', 'names', 'sides', 'fill', 'dashed', 'open'],
    '<Figure.Polygon points={[[0, 0], [4, 0], [4, 3]]} names={["A", "B", "C"]} />',
  ),
  'Figure.RightAngle': part(
    '@learning/components',
    'Figure.RightAngle',
    Figure.RightAngle,
    ['at', 'towards', 'size'],
    '<Figure.RightAngle at={[4, 0]} towards={[[0, 0], [4, 3]]} />',
  ),
  'Figure.Angle': part(
    '@learning/components',
    'Figure.Angle',
    Figure.Angle,
    ['at', 'between', 'label'],
    '<Figure.Angle at={[0, 0]} between={[[4, 0], [4, 3]]} label="\\\\alpha" />',
  ),
  'Figure.Rectangle': part(
    '@learning/components',
    'Figure.Rectangle',
    Figure.Rectangle,
    ['at', 'width', 'height', 'fill', 'dashed', 'label'],
    '<Figure.Rectangle at={[0, 0]} width={${1:2}} height={${2:1}} />',
  ),
  'Figure.Length': part(
    '@learning/components',
    'Figure.Length',
    Figure.Length,
    ['from', 'to', 'awayFrom'],
    '<Figure.Length from={[0, 0]} to={[4, 0]} awayFrom={[4, 3]}>${1:4}</Figure.Length>',
    true,
  ),
  'Figure.Label': part(
    '@learning/components',
    'Figure.Label',
    Figure.Label,
    ['at'],
    '<Figure.Label at={[${1:1}, ${2:1}]}>${3:x}</Figure.Label>',
    true,
  ),
  Geogebra: part(
    '@learning/components',
    'Geogebra',
    Geogebra,
    ['id', 'width', 'height', 'class'],
    '<Geogebra id="${1:G2yWterN}" width={800} height={600} />',
  ),
  Youtube: part(
    '@learning/components',
    'Youtube',
    Youtube,
    ['src', 'width', 'height', 'zoom', 'class'],
    '<Youtube src="${1:https://www.youtube.com/watch?v=WUvTyaaNkzM}" />',
  ),
  Steps: part('@learning/components', 'Steps', Steps, [], '', true),
}

/** Whether a page may use the component it writes `name`. */
export const isAllowed = (name: string) => Object.hasOwn(allowed, name)

/**
 * The parts of a deck, which the pipeline makes of `:::::deck` and a page may write itself,
 * such as `<Deck.Standout>` (`content/doc/slides.mdx`).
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

/** The component of a part of a deck, `Deck.Slide` for `'Deck.Slide'`. */
export const findDeckPart = (name: string) =>
  isDeckPart(name)
    ? (Deck[name.slice('Deck.'.length) as (typeof deckParts)[number]] as unknown as AnyComponent)
    : undefined
