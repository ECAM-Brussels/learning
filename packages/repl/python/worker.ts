/// <reference lib="webworker" />

import 'client-only'
import { loadPyodide, version } from 'pyodide'
import type { Options } from '.'
import type { Input } from '../types'
import dualNumbers from './automatic_diff.py?raw'
import checks from './checks.py?raw'
import complete from './complete.py?raw'
import { createExecutor } from './execute'
import widgets from './widgets.py?raw'

const execute = createExecutor(
  () => loadPyodide({ indexURL: `https://cdn.jsdelivr.net/pyodide/v${version}/full/` }),
  { dualNumbers, checks, complete, widgets },
)

self.onmessage = (event: MessageEvent<Input<Options>>) => {
  void execute(event.data, (output) => self.postMessage(output))
}
