# Code

These rules add to the root `AGENTS.md`, for work in this folder.

Code shows as Shiki highlights it (`Highlight.tsx`), and an editor (Monaco, or CodeMirror on phones)
starts only when a student clicks in it or reaches it with the keyboard (`Code/index.tsx`), in its place.
The server renders the highlighted code and serializes its tokens, so that the browser hydrates it without loading Shiki;
the editors and what the code prints render in the browser only.
All three look alike, as one theme, GitHub Light:
Monaco takes Shiki's grammars and colours (`Code/highlighter.ts`), CodeMirror the same colours (`Code/githubLight.ts`),
and all take their box, font, padding and line numbers from `Code/frame.ts`.
Change how code looks there, for all three, and compare them in Chrome.
What the site's MDX adds to MDX's grammar (formulas, directives) and LaTeX in `` tex`…` `` are injected grammars (`Code/grammars.ts`),
which the VS Code extension takes too (`packages/vscode`, built by its `build.ts`):
change them there, for both.
So is the grammar of `.step` files (`stepLanguage`), regular expressions written apart from the compiler:
`packages/vscode/src/grammar.test.ts` checks that every keyword the compiler reads in the repository's `.step` files is coloured as one.
A line that another grammar misreads may leave the rest of the file uncoloured,
as Python's grammar read `#{a}` as a comment, and never closed the call around it (an injection now reads it first).
Both editors help with Python the same way, Jedi's completions (`Code/python.ts`) and Ruff's underlines (`Code/pythonLint.ts`):
these do the work, and each editor only adapts them (`codeMirrorPython.ts` for CodeMirror).
Monaco opens its boxes above the line, over the question on the first lines:
a name's help opens below it (`hover.above`), and a call's signature shows in a bar above the code (`Code/index.tsx`),
whose height stays when it is empty, rather than in Monaco's box; CodeMirror shows it there too (`followSignature`).
`patches/monaco-editor@*.patch` fixes how Monaco measures the room below a line on a scrolled page, for hovers and completions,
which it always found too small: carry it over, or drop it once fixed upstream, when Monaco is upgraded.
`Code` is the site's only way to an editor, a page of the playground included:
it chooses Monaco or, on a phone or a tablet, CodeMirror, and nothing else creates one, or a phone would get Monaco, which it can't use.
Code that is part of a larger box is a `pane`, without a frame, as tall as its text (`grow`) or as its box (`fill`).
What helps with a language that only its caller knows goes in its `tools` (`tools.ts`), one for each editor, loaded once `Code` has chosen:
only a module that `tools.monaco` loads may import `monaco-editor` outside this folder.
Whatever the page around an editor asks of it (`onHandle`, `issues`, `onTopLine`) works in both.
CodeMirror has no grammar for MDX nor `.step` files: Shiki colours them there too (`codeMirrorColours.ts`).
An editor of several files shows them in tabs (`FileTabs.tsx`), which know neither the language nor the editor:
the playground's page and its `.step` files use it, and exercises of several files will.
