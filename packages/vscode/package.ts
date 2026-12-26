// Adds the TypeScript server's plugin for `.step` files (build.ts) to the package that `vsce` writes:
// the server looks for it in the extension's `node_modules`, which `vsce --no-dependencies` always leaves out.
import { Glob } from 'bun'
import { unzipSync, zipSync } from 'fflate'

const vsix = 'dist/learning.vsix'
const plugin = 'node_modules/learning-step-typescript-plugin'
const files = unzipSync(new Uint8Array(await Bun.file(vsix).arrayBuffer()))
const names = await Array.fromAsync(new Glob('**').scan({ cwd: plugin }))
if (!names.includes('index.js')) throw new Error(`${plugin} is missing: run build.ts first`)
for (const name of names)
  files[`extension/${plugin}/${name}`] = new Uint8Array(
    await Bun.file(`${plugin}/${name}`).arrayBuffer(),
  )
await Bun.write(vsix, zipSync(files))
