import { afterAll } from 'bun:test'
import { closeBrowser } from './browser'

// Once, after every file of the run, which share one browser.
afterAll(closeBrowser)
