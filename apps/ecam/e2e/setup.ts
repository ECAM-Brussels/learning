import { afterAll } from 'bun:test'
import { writeFileSync } from 'node:fs'
import { closeChrome } from './browser'
import { contractFile } from './symapi'

// A recording replaces the contract with the requests of this run, which each site adds as it stops.
if (Bun.env.SYMAPI_RECORD) writeFileSync(contractFile, '[]\n')

// Once, after every file of the run, which share one Chrome.
afterAll(closeChrome)
