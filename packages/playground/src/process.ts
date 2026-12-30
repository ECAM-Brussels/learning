// ESLint's build for the browser still reads `process.env` (`TIMING`): loaded before it (`pageMonaco.ts`).
;(globalThis as { process?: unknown }).process ??= { env: {} }
