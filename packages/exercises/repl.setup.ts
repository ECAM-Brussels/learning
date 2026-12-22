import { createTestJavaScript } from '@learning/repl/javascript/testing'
import { createTestPython } from '@learning/repl/python/testing'
import { mock } from 'bun:test'

// Exercises run code in the page, Python with Pyodide in a Web Worker and JavaScript in an iframe;
// here, both run in the test's own process. Pyodide loads only when a test runs Python.
const repl = await import('@learning/repl')
await mock.module('@learning/repl', () => ({
  ...repl,
  python: createTestPython(),
  javascript: createTestJavaScript(),
}))
