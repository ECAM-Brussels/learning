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

- Monaco checks a page's code with TypeScript, against the platform's own types:
  `types.vite.ts` serves `virtual:playground-types`, the source files that `globals.ts` and `components.ts` reach,
  those of the database, auth and editors stubbed.
  The dev server reads them once: restart it to see a change to a step's types.
- `shadow.ts` copies a page's code (`export` blocks, `{…}` and the opening tags of components) into a TSX file,
  with a map from each place of the shadow to the page;
  `typescript.ts` asks TypeScript about it for errors, completion, hover and signatures.
- `lint.ts` runs ESLint's JavaScript and Solid rules on the shadow,
  and the site's prose rules on the rest (`prose.js`, which `eslint/french-typography.js` and `eslint/inclusive-writing.js` import).
  Change those rules there, so that the playground says what the site's lint says;
  it stays in this package, which the site's image copies, unlike `eslint/`.
  ESLint's build for the browser reads `process` (`process.ts`) and `require`s `esquery` (the alias in `apps/ecam/vite.config.ts`).

## Where answers go

`createStoreContext` (`@learning/core`) keeps a page's answers in an `AnswerStore`:
the frame's holds them in memory and sends each change to the page around it,
which keeps them in `localStorage` under `/playground/<page id>`, even for whoever is signed in;
the documentation's examples keep theirs in memory.
Its exercises are no page's of the site's: `PageRecorder` is hidden from them.

## The step playground

`/playground/step` (`StepPlayground.tsx`) shows a `.step` file beside the exercise it declares, to answer as a student.
The server compiles it as the site compiles one (`step.server.ts`):
`@learning/step`, TypeScript's types stripped, then Solid's compiler and `module.ts`, as a page is.
What it shows is the file's examples, the JSX below `@example` in its doc comments (`findExamples`),
so a file with none shows nothing but the message that asks for one.
It runs in the same frame, which also has `valibot`, the steps' schemas:
the frame must have every module the compiled code imports (`compiledImports` from `@learning/step`), which `Frame.test.tsx` checks,
with the `.step` files of the repository that import only the platform, each compiled and run as the playground does.
Its editor (`StepEditor.tsx`) runs VS Code's language server of `.step` files in a worker (`step.worker.ts`):
the same Volar plugins (`@learning/step/volar`, `createStepServices`), on TypeScript in the browser,
with the platform's types, which the editor sends as the worker's first message, and TypeScript's lib files, fetched as asked.
So completions, hovers, signatures, definitions and mistakes, the compiler's and TypeScript's, come from one place:
change them in `packages/step`, for both editors.
The editor adds, as VS Code's extension does, a keyword's description and the keywords a line may start with (`@learning/step/keywords`),
and makes a model of a platform file that a definition leads to, which Monaco needs to show it (`openSources`), in the `tsx` language,
which Shiki colours and Monaco's own TypeScript, which checks `typescript` models, leaves alone.
The worker also refuses a file without an example, or with one that isn't JSX (`checkExamples`, which the server reports too).
A file importing another one, as `Derivative.step` imports `./DerivativeRules`, doesn't run there:
it covers the exercises that need only the platform.

## Tests

`parse.testing.ts` compiles a page in a process of its own:
under `--conditions=browser`, the tests would load satteri's build for the browser.
`Frame.test.tsx` runs what it compiles as the frame does.
