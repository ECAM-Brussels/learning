// Runs the extension in VS Code itself, as teachers use it, on a page of a course (`suite.ts`):
// without a display, as Chromium draws offscreen (`--ozone-platform=headless`), here and in CI.
import {
  downloadAndUnzipVSCode,
  resolveCliPathFromVSCodeExecutablePath,
  runTests,
} from '@vscode/test-electron'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { page } from './page'

const extension = dirname(dirname(fileURLToPath(import.meta.url)))
const workspace = await mkdtemp(join(tmpdir(), 'learning-vscode-'))
const userData = join(workspace, '.user')
const extensions = join(workspace, '.extensions')
await mkdir(join(workspace, 'content', 'demo'), { recursive: true })
await writeFile(join(workspace, 'content', 'demo', 'index.mdx'), page)

try {
  // VSCODE_EXECUTABLE names an installed VS Code, which spares the download.
  const executable = process.env.VSCODE_EXECUTABLE ?? (await downloadAndUnzipVSCode('stable'))
  // MDX's grammar, into which ours inject theirs, in the folder of extensions the tests' VS Code reads.
  const installed = spawnSync(
    resolveCliPathFromVSCodeExecutablePath(executable),
    [
      `--extensions-dir=${extensions}`,
      `--user-data-dir=${userData}`,
      '--install-extension',
      'unifiedjs.vscode-mdx',
    ],
    { stdio: 'inherit' },
  )
  if (installed.status !== 0) throw new Error('MDX extension not installed')
  await runTests({
    vscodeExecutablePath: executable,
    extensionDevelopmentPath: extension,
    extensionTestsPath: join(extension, 'dist', 'suite.js'),
    launchArgs: [
      workspace,
      `--extensions-dir=${extensions}`,
      `--user-data-dir=${userData}`,
      '--ozone-platform=headless',
      '--disable-gpu',
      '--disable-workspace-trust',
      '--skip-welcome',
      '--skip-release-notes',
    ],
  })
} finally {
  await rm(workspace, { recursive: true, force: true })
}
