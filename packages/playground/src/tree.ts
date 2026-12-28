import type { FunctionBody } from './module'

/** Where a node is written in the page's source, from 1, as Monaco counts lines and columns. */
export type Position = { line: number; column: number; endLine: number; endColumn: number }

/** An attribute of a JSX element, `name="text"` or `name={expression}`; `{...spread}` has no name. */
export type Attribute = { name?: string; text?: string; expression?: string }

/**
 * A page's tree as the server parses it with the site's pipeline (`packages/mdx/config.ts`):
 * its Markdown's elements, and its components, those the page writes (`written`)
 * and those the pipeline makes of formulas, code blocks and directives.
 */
export type Node =
  | { type: 'text'; value: string }
  | {
      type: 'element'
      tag: string
      properties: Record<string, unknown>
      children: Node[]
      position?: Position
    }
  | {
      type: 'component'
      name: string
      written: boolean
      attributes: Attribute[]
      children: Node[]
      position?: Position
    }
  /** `{…}` in the text, unless the pipeline made it a formula. */
  | { type: 'expression'; value: string; position?: Position }
  /** An `import` or `export` line. */
  | { type: 'esm'; value: string; position?: Position }

export type Issue = { message: string; position: Position; severity: 'error' | 'warning' }

/** A page as the server reads it: its tree, or none when it can't be read, and what is wrong in it. */
export type Parsed = { nodes: Node[] | null; issues: Issue[] }

/**
 * The TypeScript a `.step` file compiles to, and the pieces of it copied from the file, each at `src` there:
 * the editor asks TypeScript about a name of the file at its place in the code.
 */
export type StepCode = { code: string; segments: { gen: number; length: number; src: number }[] }

/**
 * A page as the server compiles it: also the code that the frame runs, unless it has an error,
 * and, for a `.step` file that compiles, the TypeScript it compiles to.
 */
export type Compiled = Parsed & { page: FunctionBody | null; step?: StepCode }

export const wholeFirstLine: Position = { line: 1, column: 1, endLine: 1, endColumn: 1000 }

/** The longest page the server reads, in characters: the site's longest pages are about 30 000. */
export const MAX_SOURCE_LENGTH = 200_000
