import * as v from 'valibot'
import { MAX_SOURCE_LENGTH, type Parsed } from './tree'

/**
 * A page of the playground read by the site's pipeline, which only the server runs.
 * It returns a tree and touches nothing else: no database, and the page's code is never run.
 */
export async function parsePage(source: string): Promise<Parsed> {
  'use server'
  const text = v.parse(v.pipe(v.string(), v.maxLength(MAX_SOURCE_LENGTH)), source)
  // Loaded where it runs: satteri's build for the browser needs shared memory, which the site doesn't give.
  const { parsePageSource } = await import('./parse.server')
  return parsePageSource(text)
}
