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
Both editors help with Python the same way, Jedi's completions (`Code/python.ts`) and Ruff's underlines (`Code/pythonLint.ts`):
these do the work, and each editor only adapts them (`codeMirrorPython.ts` for CodeMirror).
