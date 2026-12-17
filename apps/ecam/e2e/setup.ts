import { afterAll } from 'bun:test'
import { closeChrome } from './browser'

// Once, after every file of the run, which share one Chrome.
afterAll(closeChrome)
