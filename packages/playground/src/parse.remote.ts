import * as v from 'valibot'
import { MAX_SOURCE_LENGTH, type Compiled } from './tree'

/**
 * A page of the playground compiled by the site's pipeline, which only the server runs.
 * It returns code and touches nothing else: no database, and the code runs only in the playground's frame.
 */
export async function compilePage(source: string): Promise<Compiled> {
  'use server'
  const text = v.parse(v.pipe(v.string(), v.maxLength(MAX_SOURCE_LENGTH)), source)
  // Loaded where it runs: satteri's build for the browser needs shared memory, which the site doesn't give.
  const { compilePageSource } = await import('./compile.server')
  return compilePageSource(text)
}

/** A `.step` file of the step playground compiled as the site compiles one, which only the server does: it returns code too. */
export async function compileStepPage(source: string): Promise<Compiled> {
  'use server'
  const text = v.parse(v.pipe(v.string(), v.maxLength(MAX_SOURCE_LENGTH)), source)
  const { compileStepSource } = await import('./step.server')
  return compileStepSource(text)
}
