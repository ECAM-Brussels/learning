import { clientOnly } from '@solidjs/web'
import { once } from 'es-toolkit'

export * from './src/Annotations'
export * from './src/Attempt'
export * from './src/Board'
export * from './src/Boundary'
export * from './src/Breadcrumbs'
export * from './src/Card'
export * from './src/Carousel'
export * from './src/CheckMark'
export * from './src/classes'
export * from './src/ClientOnly'
export * from './src/Coach'
export * from './src/Code'
export * from './src/Code/FileTabs'
export * from './src/ComplexPlaneInput'
export * from './src/CourseHome'
export * from './src/CourseSkills'
export * from './src/Deck'
export * from './src/Diagrams'
export * from './src/Dot'
export * from './src/Environment'
export * from './src/Fa'
export * from './src/Feedback'
export * from './src/FeedbackContext'
export * from './src/Figure'
export * from './src/Form'
export * from './src/Formula'
export * from './src/Geogebra'
export * from './src/Heading'
export * from './src/Hero'
export * from './src/Highlight'
export { KEYBOARD_OPEN, ROOM_BELOW_FIELD } from './src/keyboardOpen'
export * from './src/LandingPage'
export * from './src/Latex'
export * from './src/LearningSequence'
export * from './src/Markdown'
export * from './src/MathNotation'
export * from './src/Meta'
export * from './src/Modal'
export * from './src/Page'
export * from './src/Pagination'
export * from './src/PointInput'
export * from './src/Progress'
export * from './src/Scope'
export * from './src/SkillMap'
export * from './src/Spinner'
export * from './src/SymbolicRepresentation'
export * from './src/Table'
export * from './src/TestResults'
export * from './src/Video'
export * from './src/Youtube'

export const MathField = clientOnly(() => import('./src/MathField'), { lazy: true })
export const QuantityField = clientOnly(() => import('./src/QuantityField'), { lazy: true })
export const VectorField = clientOnly(() => import('./src/VectorField'), { lazy: true })

/**
 * Starts loading MathLive, which every math field needs, before a field is shown:
 * a step calls it as soon as it is created, so that MathLive downloads while the page hydrates.
 * A `clientOnly` that isn't lazy loads at once, and the server's build leaves its import out.
 */
export const preloadMathLive = once(() => void clientOnly(() => import('./src/MathField')))
export const Python = clientOnly(() => import('./src/Python'), { lazy: true })
export const JavaScript = clientOnly(() => import('./src/JavaScript'), { lazy: true })
