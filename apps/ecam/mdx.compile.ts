import { mdx } from '@learning/mdx/vite'

// Run without `--conditions=browser`, under which satteri loads a WebAssembly build that isn't installed:
// `test.setup.ts` gives it MDX files' paths, and reads their compiled code, by path, as JSON.
const transform = mdx().transform as (code: string, id: string) => Promise<{ code: string }>
const compiled: Record<string, string> = {}
for (const path of process.argv.slice(2)) {
  compiled[path] = (await transform(await Bun.file(path).text(), path)).code
}
console.log(JSON.stringify(compiled))
