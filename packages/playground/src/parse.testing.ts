import type { Compiled } from './tree'

/** A page compiled by the server's pipeline, in a process of its own, outside the browser's conditions. */
export function compileOnServer(source: string): Compiled {
  const result = Bun.spawnSync(['bun', `${import.meta.dir}/parse.cli.ts`], {
    stdin: new TextEncoder().encode(source),
  })
  if (!result.success) throw new Error(result.stderr.toString())
  return JSON.parse(result.stdout.toString()) as Compiled
}
