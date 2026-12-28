// Monaco's own workers start so (`monaco-editor/language/typescript/ts.worker`), which it declares no type for:
// `callback` makes the worker's object from Monaco's context and the data its first message gave.
declare module 'monaco-editor/internal/common/initialize' {
  export function initialize<T>(
    callback: (context: import('monaco-editor').worker.IWorkerContext, createData: T) => unknown,
  ): void
}
