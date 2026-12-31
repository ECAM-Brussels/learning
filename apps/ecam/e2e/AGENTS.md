# End-to-end tests

These rules add to the root `AGENTS.md`, for work in this folder.

`apps/ecam/e2e` drives the site in Chrome with Playwright (`playwright-core`, over the machine's Chrome),
as students and teachers do, from answering an exercise to its regrade:
`bun run test:e2e` in `apps/ecam` runs these scenarios, and CI runs them as a job of their own.
`site.ts` starts the site over an in-memory database, as the hydration test does,
signs users in by writing their session to the database, and gives the test that database to check what was saved.
Locally it serves Vite's dev server; with `E2E_BUILD=1`, as in CI, the site's build (`bun run build` first), faster and steadier.
The hydration test stays on the dev server: only Solid's development build reports mismatches.

The scenarios ask the SymAPI that is running (`SYMAPI_URL`), as the packages' tests do;
the hydration test answers every request to SymAPI with an error instead, as it visits every page.
A scenario finds elements by their role and French name, as a student reads them,
and fails on an error the page throws or logs, or a server error.
Write it with the `test` of `e2e/browser.ts`, never Bun's:
when it fails, it leaves in `e2e/artifacts` a Playwright trace of each page it opened (`bunx playwright-core show-trace <file>`),
and a screenshot and the HTML of those still open, which CI uploads.
Bun's `expect` doesn't wait for the page as Playwright's does: wait with `waitFor` and `eventually`.
An exercise's own verdict is the image « Réussi » or « À revoir »; « Correct » and « Incorrect » mark a choice, a formula or a check inside it.
Cut the connection (`setOffline`) only once the page is idle: what it was still loading fails too.
An exercise far down a page renders only once the reader nears it: reach it with `scrollToExercise`, again after a reload.
`E2E_LOG=file` keeps the test site's output.

## On a phone

`mobile.test.ts` opens every page on a phone 360 pixels wide, as a guest and as an admin, renders its exercises,
and fails on what it shows beyond the screen's edges (text, media, fields, boxes with a background or a border),
unless a box that fits scrolls or clips it, as a long line of code does;
it saves a screenshot of each such page in `e2e/artifacts`.
It also opens the menus that a phone shows in place of a wide screen's.
`MOBILE_ONLY=<part of an address>` checks only some pages.

## The hydration test

`bun run test:hydration` in `apps/ecam` renders every page, as a guest and as an admin, and hydrates it in Chrome,
failing on a hydration mismatch, any error (root `AGENTS.md`, "Server rendering")
or any mistake Solid's diagnostics report, apart from what they only measure, such as waits (`measured`);
CI runs it as a job of its own, apart from `bun run test`, after building the site, which checks the `client-only` and `server-only` markers.
It needs Chrome or Chromium, takes a few minutes and about 6 GB,
and `HYDRATION_ONLY=<part of an address>` checks only some pages.
