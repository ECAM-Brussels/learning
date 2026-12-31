// Runs the extension in VS Code itself, as teachers use it, on a page of a course (`suite.ts`):
// without a display, as Chromium draws offscreen (`--ozone-platform=headless`), here and in CI.
// It installs the package that teachers install (`bun run package`), not the extension's folder,
// which holds what the package may leave out, as it once left out the TypeScript server's plugin.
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
// VS Code runs the tests in a development extension, which would replace the installed one: this one is empty.
const harness = join(workspace, '.harness')
await mkdir(join(userData, 'User'), { recursive: true })
await writeFile(
  join(userData, 'User', 'settings.json'),
  JSON.stringify({ 'typescript.experimental.useTsgo': true }),
)
await mkdir(harness)
await writeFile(
  join(harness, 'package.json'),
  JSON.stringify({
    name: 'learning-vscode-tests',
    publisher: 'tests',
    version: '0.0.0',
    engines: { vscode: '*' },
  }),
)
await mkdir(join(workspace, 'content', 'demo'), { recursive: true })
await writeFile(join(workspace, 'content', 'demo', 'index.mdx'), page)
// A text that a step's mistake says, which the extension shows on hover.
await writeFile(
  join(workspace, 'content', 'demo', '_texts.step'),
  'step Half\n  feedback\n    if [m] attempt == 0\n      say Encore.\n      mistake\n        tip #halve\n    else\n      go back\n\ntext halve\n  Divise par deux.\n',
)
// A step and what the compiler writes from it, which the extension opens the step in place of.
await writeFile(
  join(workspace, 'content', 'demo', '_steps.step'),
  'step Square\n  name demo/Square\n',
)
await writeFile(
  join(workspace, 'content', 'demo', '_steps.step.tsx'),
  '// Compiled from _steps.step\nexport const Square = $createStep({\n})\n',
)

try {
  // VSCODE_EXECUTABLE names an installed VS Code, which spares the download.
  const executable = process.env.VSCODE_EXECUTABLE ?? (await downloadAndUnzipVSCode('stable'))
  // MDX's grammar, into which ours inject theirs, TypeScript's native server, which the repository's editor uses
  // (`.vscode/settings.json`) and which loads no plugin, and the package, in the folder of extensions the tests' VS Code reads.
  const extensionsToInstall = [
    'unifiedjs.vscode-mdx',
    'typescriptteam.native-preview',
    join(extension, 'dist', 'learning.vsix'),
  ]
  for (const installing of extensionsToInstall) {
    const installed = spawnSync(
      resolveCliPathFromVSCodeExecutablePath(executable),
      [
        `--extensions-dir=${extensions}`,
        `--user-data-dir=${userData}`,
        '--install-extension',
        installing,
      ],
      { stdio: 'inherit' },
    )
    if (installed.status !== 0) throw new Error(`${installing} not installed`)
  }
  await runTests({
    vscodeExecutablePath: executable,
    extensionDevelopmentPath: harness,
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
