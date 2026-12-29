import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'

// Run in a process of its own, as `strip.vite.test.ts` does: the tests' DOM and plugins would get in Vite's way.
// Each argument is a file's name and source, as JSON, the name with the query a module asks it with (`page.mdx?step`);
// prints what the browser and the server get of each, as JSON.
// Inside the repository, where Vite loads files from; `.strip-*` is ignored by git.
const folder = mkdtempSync(join(import.meta.dir, '.strip-'))
const server = await createServer({
  configFile: join(import.meta.dir, 'vite.config.ts'),
  // Never the dev server's own cache, which a second Vite would break.
  cacheDir: join(folder, 'vite'),
  server: { middlewareMode: true, hmr: false, ws: false },
  logLevel: 'error',
})
const files = JSON.parse(process.argv[2]!) as Record<string, string>
const result: Record<string, { client: string; server: string }> = {}
for (const [name, source] of Object.entries(files)) {
  const [path = name, query] = name.split('?')
  const file = join(folder, path)
  writeFileSync(file, source)
  const id = `/@fs${file}${query ? `?${query}` : ''}`
  const [client, ssr] = await Promise.all([
    server.environments.client.transformRequest(id),
    server.environments.ssr.transformRequest(id),
  ])
  result[name] = { client: client!.code, server: ssr!.code }
}
await server.close()
rmSync(folder, { recursive: true, force: true })
console.log(JSON.stringify(result))
process.exit(0)
