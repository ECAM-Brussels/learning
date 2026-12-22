import { createTestPython } from '@learning/repl/python/testing'
import { mock } from 'bun:test'

// Python exercises grade with Pyodide, in a Web Worker on the page and in the test's own process here.
// It loads only when a test runs Python.
const repl = await import('@learning/repl')
await mock.module('@learning/repl', () => ({ ...repl, python: createTestPython() }))
