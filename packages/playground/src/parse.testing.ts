import type { Parsed } from './tree'

/** A page read by the server's parser, in a process of its own, outside the browser's conditions. */
export function parseOnServer(source: string): Parsed {
  const result = Bun.spawnSync(['bun', `${import.meta.dir}/parse.cli.ts`], {
    stdin: new TextEncoder().encode(source),
  })
  if (!result.success) throw new Error(result.stderr.toString())
  return JSON.parse(result.stdout.toString()) as Parsed
}
