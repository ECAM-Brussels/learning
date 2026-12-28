import type { Compiled, StepFile } from './tree'

/** A page and its `.step` files compiled by the server's pipeline, in a process of its own, outside the browser's conditions. */
export function compileOnServer(source: string, files: readonly StepFile[] = []): Compiled {
  const result = Bun.spawnSync(['bun', `${import.meta.dir}/parse.cli.ts`], {
    stdin: new TextEncoder().encode(JSON.stringify({ source, files })),
  })
  if (!result.success) throw new Error(result.stderr.toString())
  return JSON.parse(result.stdout.toString()) as Compiled
}
