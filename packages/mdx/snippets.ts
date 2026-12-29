/**
 * The components a page writes most, what imports them and what an editor writes for each:
 * the playground's « Insérer » menu and completions (`packages/playground/src/components.ts`)
 * and VS Code's (`packages/vscode`). In a snippet, `${1:…}` is where the cursor goes next.
 */
export type Snippet = {
  /** Where a course's page imports it from. */
  module: string
  /** The name it is exported as there: `Figure` for `Figure.Grid`. */
  export: string
  /** A step, which saves answers under its `id`. */
  step: boolean
  /** What it takes inside, if anything. */
  children: boolean
  snippet: string
}

/**
 * The components the site gives every page, which a page writes without importing them:
 * those that pages of every course use. The site provides each (`providedComponents` in `apps/ecam/src/mdxComponents.tsx`),
 * and the editors' completions add no import for them.
 */
export const providedNames = [
  'Sequence',
  'MultipleChoice',
  'PythonCode',
  'Board',
  'Figure',
  'Coach',
  'Youtube',
  'Video',
  'Geogebra',
  'Card',
  'Fact',
  'Facts',
] as const

export type ProvidedName = (typeof providedNames)[number]

export const snippets = {
  Expand: {
    module: '@learning/exercises/math/algebra/Expand',
    export: 'Expand',
    step: true,
    children: true,
    snippet: '<Expand id="${1:developper}" expr="${2:(x + 2)^2}" />',
  },
  Factor: {
    module: '@learning/exercises/math/algebra/Factor',
    export: 'Factor',
    step: true,
    children: true,
    snippet: '<Factor id="${1:factoriser}" expr="${2:x^2 - 5x + 6}" />',
  },
  CommonFactor: {
    module: '@learning/exercises/math/algebra/CommonFactor',
    export: 'CommonFactor',
    step: true,
    children: true,
    snippet: '<CommonFactor id="${1:facteur-commun}" expr="${2:6x^2 + 4x}" />',
  },
  CompleteSquare: {
    module: '@learning/exercises/math/algebra/CompleteSquare',
    export: 'CompleteSquare',
    step: true,
    children: true,
    snippet: '<CompleteSquare id="${1:carre}" expr="${2:2(x - 1)^2 + 3}" />',
  },
  RemarkableIdentity: {
    module: '@learning/exercises/math/algebra/RemarkableIdentity',
    export: 'RemarkableIdentity',
    step: true,
    children: true,
    snippet:
      '<RemarkableIdentity id="${1:identite}" expr="${2:x^2 - 9}" identity="${3:a^2 - b^2}" />',
  },
  Root: {
    module: '@learning/exercises/math/algebra/Root',
    export: 'Root',
    step: true,
    children: true,
    snippet: '<Root id="${1:racine}" expr="${2:x^2 - 5x + 6}" />',
  },
  Derivative: {
    module: '@learning/exercises/math/calculus/Derivative',
    export: 'Derivative',
    step: true,
    children: true,
    snippet: '<Derivative id="${1:derivee}" f="${2:x^3 - 2x}" />',
  },
  DerivativeAtPoint: {
    module: '@learning/exercises/math/calculus/DerivativeAtPoint',
    export: 'DerivativeAtPoint',
    step: true,
    children: true,
    snippet: '<DerivativeAtPoint id="${1:derivee-en-un-point}" f="${2:x^3}" x="${3:2}" />',
  },
  Integrate: {
    module: '@learning/exercises/math/calculus/Integrate',
    export: 'Integrate',
    step: true,
    children: true,
    snippet: '<Integrate id="${1:integrale}" expr="${2:3x^2 + 2x}" low="${3:0}" high="${4:2}" />',
  },
  Antiderivative: {
    module: '@learning/exercises/math/calculus/Integrate',
    export: 'Antiderivative',
    step: true,
    children: true,
    snippet: '<Antiderivative id="${1:primitive}" expr="${2:3x^2 + 2x}" />',
  },
  Pythagoras: {
    module: '@learning/exercises/math/geometry/Pythagoras',
    export: 'Pythagoras',
    step: true,
    children: true,
    snippet: '<Pythagoras id="${1:hypotenuse}" a="${2:3}" b="${3:4}" />',
  },
  CoordinatePythagoras: {
    module: '@learning/exercises/math/geometry/CoordinatePythagoras',
    export: 'CoordinatePythagoras',
    step: true,
    children: true,
    snippet:
      "<CoordinatePythagoras id=\"${1:distance}\" A={['1', '-2']} B={['4', '2']} triangle />",
  },
  RightTriangleAngle: {
    module: '@learning/exercises/math/geometry/RightTriangleAngle',
    export: 'RightTriangleAngle',
    step: true,
    children: true,
    snippet: '<RightTriangleAngle id="${1:angle}" a="${2:4}" b="${3:3}" angle="A" />',
  },
  VectorNorm: {
    module: '@learning/exercises/math/geometry/VectorNorm',
    export: 'VectorNorm',
    step: true,
    children: true,
    snippet: "<VectorNorm id=\"${1:norme}\" components={['-2', '5']} triangle />",
  },
  MultipleChoice: {
    module: '@learning/exercises/MultipleChoice',
    export: 'MultipleChoice',
    step: true,
    children: true,
    snippet:
      '<MultipleChoice\n  id="${1:qcm}"\n  prompt="${2:Quelle fonction est égale à sa dérivée ?}"\n  choices={{ A: tex`x^2`, B: tex`e^x`, C: tex`\\\\ln x` }}\n  answer="${3:B}"\n/>',
  },
  Sequence: {
    module: '@learning/core',
    export: 'Sequence',
    step: false,
    children: true,
    snippet:
      '<Sequence id="${1:serie}">\n  <Expand expr="(x + 1)^2" />\n  <Factor expr="x^2 - 1" />\n</Sequence>',
  },
  Figure: {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: true,
    snippet:
      '<Figure fit={[[0, 0], [4, 3]]} margin={1} wholeUnits label="${1:Un vecteur}">\n  <Figure.Grid />\n  <Figure.Axes />\n  <Figure.Arrow from={[0, 0]} to={[4, 3]} label="\\\\vec v" />\n</Figure>',
  },
  'Figure.Grid': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: false,
    snippet: '<Figure.Grid />',
  },
  'Figure.Axes': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: false,
    snippet: '<Figure.Axes />',
  },
  'Figure.Point': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: false,
    snippet: '<Figure.Point at={[${1:1}, ${2:2}]} name="${3:A}" />',
  },
  'Figure.Segment': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: false,
    snippet: '<Figure.Segment from={[0, 0]} to={[${1:3}, ${2:2}]} />',
  },
  'Figure.Arrow': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: false,
    snippet: '<Figure.Arrow from={[0, 0]} to={[${1:3}, ${2:2}]} label="${3:\\\\vec u}" />',
  },
  'Figure.Polygon': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: false,
    snippet: '<Figure.Polygon points={[[0, 0], [4, 0], [4, 3]]} names={["A", "B", "C"]} />',
  },
  'Figure.RightAngle': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: false,
    snippet: '<Figure.RightAngle at={[4, 0]} towards={[[0, 0], [4, 3]]} />',
  },
  'Figure.Angle': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: false,
    snippet: '<Figure.Angle at={[0, 0]} between={[[4, 0], [4, 3]]} label="\\\\alpha" />',
  },
  'Figure.Rectangle': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: false,
    snippet: '<Figure.Rectangle at={[0, 0]} width={${1:2}} height={${2:1}} />',
  },
  'Figure.Length': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: true,
    snippet: '<Figure.Length from={[0, 0]} to={[4, 0]} awayFrom={[4, 3]}>${1:4}</Figure.Length>',
  },
  'Figure.Label': {
    module: '@learning/components',
    export: 'Figure',
    step: false,
    children: true,
    snippet: '<Figure.Label at={[${1:1}, ${2:1}]}>${3:x}</Figure.Label>',
  },
  Geogebra: {
    module: '@learning/components',
    export: 'Geogebra',
    step: false,
    children: false,
    snippet: '<Geogebra id="${1:G2yWterN}" width={800} height={600} />',
  },
  Youtube: {
    module: '@learning/components',
    export: 'Youtube',
    step: false,
    children: false,
    snippet: '<Youtube src="${1:https://www.youtube.com/watch?v=WUvTyaaNkzM}" />',
  },
  Steps: {
    module: '@learning/components',
    export: 'Steps',
    step: false,
    children: true,
    snippet: '',
  },
} satisfies Record<string, Snippet>

export type SnippetName = keyof typeof snippets
