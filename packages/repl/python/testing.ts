import { readFileSync } from 'node:fs'
import { loadPyodide, version } from 'pyodide'
import { createPython, type Options, type PythonDone } from '.'
import type { Transport } from '../types'
import { createExecutor } from './execute'

const helper = (name: string) => readFileSync(new URL(`./${name}.py`, import.meta.url), 'utf8')

/** The Python files the page's worker loads with Pyodide. */
export const helpers = {
  dualNumbers: helper('automatic_diff'),
  checks: helper('checks'),
  complete: helper('complete'),
  widgets: helper('widgets'),
}

/**
 * Loads Pyodide in the test's own process, which takes seconds: give the tests that run code a longer timeout.
 * Packages it lacks locally, such as numpy, come from its CDN once, then from a cache in node_modules:
 * Pyodide would otherwise make a folder named after the CDN's address.
 */
export const loadTestPyodide = () =>
  loadPyodide({
    packageBaseUrl: `https://cdn.jsdelivr.net/pyodide/v${version}/full/`,
    packageCacheDir: new URL('../node_modules/.cache/pyodide/', import.meta.url).pathname,
  })

/**
 * The Python API running code here rather than in a worker, as the page does,
 * to replace `python` from `@learning/repl` in tests.
 */
export function createTestPython(execute = createExecutor(loadTestPyodide, helpers)) {
  const transport: Transport<Options, PythonDone> = (input, onOutput) => {
    void execute(input, onOutput)
    return () => undefined
  }
  return createPython(transport)
}
