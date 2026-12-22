# Grading reports

These rules add to the root `AGENTS.md`, for work in this folder.

Under every submitted step, `Step` shows a signed-in student "Signaler une erreur de correction"
and the course's teachers (`findTeachers` the page, or admins) a "Recorriger" panel (`packages/core/src/exercise/grading.tsx`).
A report keeps a copy of the answer, since resets and resubmissions delete rows.
A regrade runs the step's current `grade` in the teacher's browser on every saved answer (`createGradeSaved` in `step/submission.ts`)
and saves only `correct`, recording each change in `regrades`:
an exercise written in the page is graded against its data in the source, so that a fix to its data applies,
any other step against the saved data, skipping answers that don't parse with its schema.
In a generated sequence it covers every position, so a bank's questions must stay told apart by their saved data (`kind`).
An answer saved by an earlier version of the step is migrated first (`migrate.ts`),
and one saved under another step's `name` is to another question, left out.
