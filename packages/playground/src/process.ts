// ESLint's build for the browser still reads `process.env` (`TIMING`): loaded before it (`Editor.tsx`).
;(globalThis as { process?: unknown }).process ??= { env: {} }
