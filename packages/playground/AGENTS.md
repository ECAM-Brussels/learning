# The playground

`/playground` lets anyone write a page in MDX and see it beside its source,
and a `mdx playground` block puts one in a page of the documentation (`Example.tsx`).
Its pages are a visitor's, written by whoever opens a link,
so their code runs, as a course page's does, but never on the site's origin.

## Where a page runs

- The server compiles the source with the site's pipeline (`compile.server.ts`, through `parse.remote.ts`):
  satteri, then Solid's compiler, then `module.ts`, which makes the module the body of a function,
  its imports calls to `__import` and its exports what it returns.
  It runs none of it.
- The browser runs that function in a frame (`Frame.tsx`, at `/playground/frame`)
  that the site serves with `Content-Security-Policy: sandbox allow-scripts allow-forms` (`apps/ecam/csp.ts`),
  and that `Preview.tsx` opens with the same `sandbox`:
  its origin is opaque, so it has no cookie, no `localStorage` and no access to the page around it.
  The middleware treats a request for it as a guest's, and the layout leaves out the navigation bar.
  Static files are served with `Access-Control-Allow-Origin: *`,
  since an opaque origin loads module scripts in CORS mode, and the dev server allows the origin `null`.
- The frame and the page around it talk through a `MessageChannel` (`protocol.ts`):
  the page sends what to run and the answers saved, the frame sends its height, its errors, the answers to save,
  and its calls to server functions, which the page sends without cookies (`credentials: 'omit'`),
  as anyone's.
  The page checks that a message comes from its frame, and saves only under the address it gave it.
- A page has without an import what `globals.ts` exports (`expr`, `tex`, `createStep`…),
  and the components of `components.ts`;
  it may import `@learning/core`, `@learning/components`, `solid-js` and the modules of those components (`check.ts`).
  A component that needs something the frame can't do (a cookie, the site's storage) has no place there.

## What a page may use

`components.ts` lists the components, each with its module, its props and the snippet the editor inserts.
Leave out whatever saves on the server (annotations on a deck) or loads another site than those the CSP lists.
Code blocks are only shown: Pyodide's worker isn't for a visitor's page.
A step added there needs its snippet to be read without a mistake: `templates.test.ts` checks it.

## The editor

- `Editor.tsx` (a page) and `StepEditor.tsx` (a `.step` file) show `Code`, which chooses Monaco or, on a phone, CodeMirror,
  and loads the tools of that one only: `pageMonaco.ts` and `stepServer.ts`, or `codeMirror.ts`.
  Never create an editor here, nor import `monaco-editor` in a module that a phone loads: `e2e/playground.test.ts` checks it.
  What both editors complete is in `complete.ts`, and what `@learning/mdx/language` and `lintProse.ts` say, both show.
  CodeMirror has neither hovers, nor TypeScript and ESLint, megabytes that a phone would load:
  it underlines what the server finds (`inEditor` included), and the components nothing defines (`unknownNames.ts`).
- Monaco checks a page's code with TypeScript, against the platform's own types:
  `types.vite.ts` serves `virtual:playground-types`, the source files that `globals.ts` and `components.ts` reach,
  those of the database, auth and editors stubbed.
  The dev server reads them once: restart it to see a change to a step's types.
- `shadow.ts` copies a page's code (`export` blocks, `{…}` and the opening tags of components) into a TSX file,
  with a map from each place of the shadow to the page;
  `typescript.ts` asks TypeScript about it for errors, completion, hover and signatures.
- `lint.ts` runs ESLint's JavaScript and Solid rules on the shadow,
  and `lintProse.ts` the site's prose rules on the rest (`prose.js`, which `eslint/french-typography.js` and `eslint/inclusive-writing.js` import).
  Change those rules there, so that the playground says what the site's lint says;
  it stays in this package, which the site's image copies, unlike `eslint/`.
  ESLint's build for the browser reads `process` (`process.ts`) and `require`s `esquery` (the alias in `apps/ecam/vite.config.ts`).

## Help from an assistant

- « Demander à une IA » copies what an assistant needs to write a page (`prompt.ts`):
  the guide, the page with its files, and a place for the request. Nothing is sent from the site.
- The guide (`writeGuide` in `guide.ts`) is served at `/llms.txt`, `apps/ecam/public/llms.txt`,
  which `guide.test.ts` writes, and refuses in CI when it is stale: commit it with the change.
  Its keywords and components are read from the code; what it says of the language, and its examples, is written there.
  After a change to the language, give the prompt to a model that knows nothing else, with a few requests,
  compile its answers and play their examples (`listModuleFeedbackTests`): a rule it breaks is one the guide should say.
- « Copier les erreurs pour l'IA » gathers the server's errors, those the editors find themselves (`editorErrors.ts`),
  and what the page says when it fails as it runs: TypeScript alone knows that a component doesn't exist.
- A space that French wants unbreakable, which no assistant writes, and a masculine alone are warnings here,
  not errors as in a course (`rewrite` of `StepError`): the page still shows.

## Where answers go

`createStoreContext` (`@learning/core`) keeps a page's answers in an `AnswerStore`:
the frame's holds them in memory and sends each change to the page around it,
which keeps them in `localStorage` under `/playground/<page id>`, even for whoever is signed in;
the documentation's examples keep theirs in memory.
Its exercises are no page's of the site's: `PageRecorder` is hidden from them.

## Files of a page

A page may have `.step` files, each in a tab beside it (`FileTabs` from `@learning/components`, `Code/FileTabs.tsx`),
which it imports as a course's page does, `import { Factor } from './Factor.step'`, and which may import each other.
`/playground/step`, where the step playground was, opens the file of an old link as a page that shows its examples (`createStepPage`),
and the file this browser kept there becomes a page too (`adoptStepPlayground`).

- The server compiles a page with its files (`compileProject` in `project.server.ts`):
  each file as the site compiles one (`step.server.ts`), `@learning/step`, TypeScript's types stripped, then Solid's compiler and `module.ts`.
  A file with a mistake keeps the page from running only if the page uses it, through any chain of imports.
  The frame runs a file when it is first imported, once (`runPage`), and refuses a file that imports itself through others.
- The frame must have every module the compiled code imports (`compiledImports` from `@learning/step`), which `Frame.test.tsx` checks,
  with the `.step` files of the repository that import only the platform, each compiled and run as the playground does.
  What a file imports that the frame lacks is checked in the browser (`checkStepFile`), as a page's imports are (`checkPage`):
  `components.ts` loads the platform, which the server's compiler doesn't.
- Each file has its editor (`StepEditor.tsx`), which runs VS Code's language server of `.step` files in a worker (`step.worker.ts`):
  the same Volar plugins (`@learning/step/volar`, `createStepServices`), on TypeScript in the browser,
  with the platform's types, which the editor sends as the worker's first message, and TypeScript's lib files, fetched as asked.
  A file's model is at `/playground/<page>/<name>`: the worker's file system answers for the open models,
  and tells TypeScript of each opened or closed, so that a file finds the others it imports.
  So completions, hovers, signatures, definitions and mistakes, the compiler's and TypeScript's, come from one place:
  change them in `packages/step`, for both editors.
  The worker imports no value from `@volar/monaco/worker` that comes from a CommonJS module, such as `FileType`:
  Vite's prebundle leaves it out, and the worker then fails as it loads, on the dev server only.
- The editor adds, as VS Code's extension does, a keyword's description and the keywords a line may start with (`@learning/step/keywords`),
  and makes a model of a platform file that a definition leads to, which Monaco needs to show it (`openSources`), in the `tsx` language,
  which Shiki colours and Monaco's own TypeScript, which checks `typescript` models, leaves alone.
- The page's editor knows its files' steps: the server sends the TypeScript each compiles to (`declarations`),
  which `typescript.ts` puts beside the page's shadow as `<name>.tsx`, as `bun run steps` writes a `.step.tsx` beside each file of the repository.
- The server's mistakes in a file that its editor finds too are `inEditor`: the preview lists them, with the file's name, and its editor doesn't mark them twice.
- A page's ` ```step Name ` blocks are exercises, as on the site:
  the server compiles them as the `.step` file they make, every other character blank (`readPageSteps`),
  the module `./index.mdx?step`, which the page imports them from (`PAGE_STEPS`), and their mistakes are the page's, at their line.
  The page's model is at `/playground/<page>/index.mdx`, beside its files, which the page and so its blocks may import:
  once it has a block, its editor starts the same worker (`stepServer.ts`), which reads the page as its blocks (`createPageStepsLanguagePlugin`).
  Inside a block, the page's editor helps as a `.step` tab does, as VS Code does (`stepServer.ts`):
  keywords on hover and in completion, without the page's own completions, and Enter indents after a clause that opens a block,
  by the rules both editors take from `@learning/step/language`.

## Tests

`parse.testing.ts` compiles a page in a process of its own:
under `--conditions=browser`, the tests would load satteri's build for the browser.
`Frame.test.tsx` runs what it compiles as the frame does.
`examples.test.ts` type-checks the `step` blocks of the documentation's `mdx playground` examples as the editor's worker does,
which `bun run typecheck` doesn't see: the editor must underline nothing there.
