# The playground

`/playground` lets anyone write a page in MDX and see it beside its source,
and a `mdx playground` block puts one in a page of the documentation (`Example.tsx`).
Its pages are a visitor's, written by whoever opens a link:
they run no code, and save nothing on the server.

## Nothing of a page runs

- The server reads the source with the site's pipeline (`parse.remote.ts`), and returns a tree.
  It compiles nothing and runs nothing:
  satteri's build for the browser needs shared memory, which the site's headers don't give.
- The browser builds the page from that tree (`Render.tsx`), and this is where the page is trusted or not:
  tags and attributes from lists, addresses `http`, `https`, `mailto` or relative,
  no `on…`, `ref` or `style`, and components from `components.ts` only.
- An attribute is a value written as it is (`literal.ts`), read with acorn, never evaluated.
  `` tex`…` `` without `${…}` is the only tagged template.
- `check.ts` only says why, in the editor: what it reports, the renderer refuses on its own.

## What a page may use

`components.ts` lists them, each with its module, its props and the snippet the editor inserts.
Leave out whatever runs code in the visitor's origin (Python, JavaScript, Pyodide's worker),
saves on the server (annotations on a deck), or loads another site than those the CSP lists.
A step added there needs its snippet to be read without a mistake: `templates.test.ts` checks it.

## Where answers go

`AnswerStorage` (`@learning/core`) keeps a page's answers in `localStorage`,
under `/playground/<page id>`, even for whoever is signed in;
the documentation's examples keep theirs in memory.
Its exercises are no page's of the site's: `PageRecorder` is hidden from them.

## Tests

`parse.testing.ts` reads a page in a process of its own:
under `--conditions=browser`, the tests would load satteri's build for the browser.
