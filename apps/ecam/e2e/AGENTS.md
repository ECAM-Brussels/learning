# End-to-end tests

These rules add to the root `AGENTS.md`, for work in this folder.

`apps/ecam/e2e` drives the site in Chrome with Playwright (`playwright-core`, over the machine's Chrome), and in WebKit,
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
Cut the connection (`setOffline`) only once the page is idle (`waitUntilIdle`): what it was still loading fails too.
An exercise far down a page renders only once the reader nears it: reach it with `scrollToExercise`, again after a reload.
`E2E_LOG=file` keeps the test site's output.

## In Safari

`E2E_BROWSER=webkit` runs the same scenarios in WebKit, Safari's engine, as the CI job "End to end (Safari)" does.
Playwright's WebKit (`bunx playwright-core install --with-deps webkit`) runs on Ubuntu and Debian;
elsewhere, run it in a container of Playwright's version, and give its address:

```sh
docker run --rm --network host --ipc host mcr.microsoft.com/playwright:v1.66.0-noble \
  npx -y playwright@1.66.0 run-server --port 3939 --host 127.0.0.1
E2E_BROWSER=webkit E2E_WEBKIT=ws://127.0.0.1:3939/ bun run test:e2e
```

There, the editors take their shortcuts from a Mac: press `commandKey`, not `ControlOrMeta`.
A figure's point is dragged with `drag`, which holds still before letting go, as a hand does.
Wait for the page with `waitUntilIdle`, not Playwright's `networkidle`, which WebKit may never reach.
What differs otherwise is a bug for whoever uses Safari: fix the site, not the scenario.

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
