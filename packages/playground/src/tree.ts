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

/**
 * Something wrong at a place of the page, or of one of its `.step` files (`file`, as the page imports it).
 * The editor of a `.step` file finds the compiler's mistakes itself (`step.worker.ts`):
 * those the server finds too are `inEditor`, which only the preview lists.
 */
export type Issue = {
  message: string
  position: Position
  severity: 'error' | 'warning'
  file?: string
  inEditor?: boolean
}

/** A page as the server reads it: its tree, or none when it can't be read, and what is wrong in it. */
export type Parsed = { nodes: Node[] | null; issues: Issue[] }

/**
 * A page as the server compiles it: also the code that the frame runs, unless it or a file it imports has an error,
 * with the modules of its `.step` files, by the name the page imports them under (`./Factor.step`),
 * and the TypeScript each compiles to, for the editor's types (`typescript.ts`), even one with a mistake.
 */
export type Compiled = Parsed & {
  page: FunctionBody | null
  modules?: Record<string, FunctionBody>
  declarations?: Record<string, string>
}

/** A `.step` file of a page of the playground, which the page imports as `./<name>`. */
export type StepFile = { name: string; source: string }

/** A file's name: a word, as a step's, then `.step`. */
export const STEP_FILE_NAME = /^[A-Za-z]\w*\.step$/

/** The most `.step` files a page has. */
export const MAX_FILES = 20

export const wholeFirstLine: Position = { line: 1, column: 1, endLine: 1, endColumn: 1000 }

/** The longest page the server reads, in characters, its `.step` files included: the site's longest pages are about 30 000. */
export const MAX_SOURCE_LENGTH = 200_000
