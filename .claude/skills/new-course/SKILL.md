---
name: new-course
description: Create a new course on the learning platform, a folder under `content` with its layout, home page and banner. Use whenever a request asks for a new course, class or module, in English or French ("crée un cours", "nouveau cours", "ajoute le cours MA2M").
---

# Creating a course

The teacher may know nothing about programming.
Ask before creating anything, in the teacher's language,
and explain each question in a few plain words.
`content/doc/structure.mdx` ("Créer un cours") is what the teacher reads about the same task:
this skill follows it.

## 1. Ask

Ask for whatever the request leaves out, all at once
(with `AskUserQuestion` where available, four questions at a time, offering the defaults below as choices):

1. **The course code**, such as `MA2M`: it names the folder and the address (`/MA2M`).
   Use it exactly as the school writes it, capitals and digits without spaces:
   the site's home page lists the folders named so.
   Check that `content/<code>` does not exist yet.
2. **The language** the course is taught in: French or English.
3. **The course's name**, such as `Analyse 2`.
   The breadcrumbs show it after the code, `MA2M: Analyse 2`;
   the card on the site's home page shows the name alone.
4. **Its teachers**, who may draw on its slides during class and regrade its exercises:
   their email addresses, or nobody for now;
   and, on GitHub, who may publish changes to the course without a review:
   the teacher's own login, found with `gh api user --jq .login` rather than asked, and any colleague's.
5. **The banner** of its card on the site's home page:
   an image the teacher supplies (put it in the course folder), or an SVG that Claude draws on the course's subject.
6. **Its chapters**: whether to create a page for each planned chapter or session now, and if so their titles,
   or to start with a home page that has only the title.

Then the course's preferences, each of which the teacher may skip:

7. **Tu or vous**, for a course in French: how prompts and feedback address students.
8. **The students**: their year, and what they already know.
9. **Notation**: anything students must see written the teacher's way,
   such as a decimal comma, `ln` or `log`, vectors with arrows or in bold; "nothing" is a fine answer.

Ask nothing else about teaching (remediation, kinds of exercise, slides or not):
a teacher new to the platform can't answer yet,
and those preferences are saved later, as they come up ("Course preferences" in `content/AGENTS.md`).

Don't ask about exercise options: decide `allowResubmissions` from the course's subject.
A course heavy in programming, where students run, fix and resubmit code, allows resubmissions (as MN1M and SA4T do);
any other course leaves them out, so that a first answer counts.
Step 4 tells the teacher what was chosen and how to change it.

## 2. Create

With `CODE`, the code, and `Name`, the name:

1. **`content/CODE/_layout.tsx`**: copy `content/SA4T/_layout.tsx` (English) or `content/MN1M/_layout.tsx` (French),
   and change on `Meta`:
   - `href={paths.CODE}` and `title="CODE: Name"`;
   - `teachers="…"`, the emails separated by commas, as a literal string (the server reads it from the file),
     or no attribute when there is nobody yet;
   - for English, keep `lang="en"` on both `Page` and `Meta`, and the English login notice; for French, neither.

   Keep the notice that asks students to log in.
   Keep `<ExerciseOptions allowResubmissions>` around `props.children` for a programming course;
   for any other, remove it and its name from the `@learning/core` import, since resubmissions are off by default.

2. **`content/CODE/index.mdx`**: `# Name`, then, if chapters were asked for, a link to each.
   Each chapter is `content/CODE/NN-name.mdx`, which becomes a folder `NN-name/index.mdx` once it has exercises or figures,
   numbered so that files sort in order (`01-limits.mdx`), named in English, lowercase, with hyphens,
   holding only its title for now:

   ```mdx
   ---
   title: Les limites
   ---

   # Les limites
   ```

   Link them as a list, `- [Les limites](/CODE/01-limits)`,
   or as cards like `content/SA4T/index.mdx` if the teacher wants an image for each:
   a chapter's image is `card.svg` (or `.png`, `.jpg`) in its folder, `01-limits/card.svg`,
   so a chapter with a card is a folder from the start.

3. **The banner**: the teacher's image, or an SVG drawn in the style of `content/SA4T/banner.svg`,
   saved as `content/CODE/banner.svg` (or `.png`, `.jpg`).
4. **The card** on the site's home page appears by itself, from the banner and the layout's title without its code:
   run `bun run test:pages` in `apps/ecam`, which writes that title in `src/pages.json`, and commit the list.

5. **Its teachers on GitHub** ("Pull requests" in the root `AGENTS.md`):
   add `"CODE": ["login", …]` to `courses` in `.github/course-teachers.json`,
   and a line `/content/CODE/` without owners to `.github/CODEOWNERS`, beside the other courses',
   so that they merge the course's later pull requests themselves.
   `bun test scripts/pr-scope.test.ts` checks that the two agree.

6. **The preferences**: write the answers to questions 7 to 9, and any other course-wide preference the teacher gave,
   in `content/CODE/AGENTS.md`, in the teacher's language, under the headings of "Course preferences" in `content/AGENTS.md`.
   Write only what was answered, with no empty heading;
   if every question was skipped, create no file.

Follow `AGENTS.md` in every MDX file: one clause per line, French typography in French prose.

## 3. Check

- The dev server regenerates `apps/ecam/file-routes.d.ts` once the folder exists, which gives `paths.CODE` its type:
  start it with `bun run dev` if it isn't running, and keep the regenerated file in the change.
- `bun run typecheck`, `bun run lint` and `bun test scripts/pr-scope.test.ts`.
- Open `http://localhost:3000/` and `http://localhost:3000/CODE` to see the card, the breadcrumbs and each chapter page.

## 4. Tell the teacher

In a few plain sentences, in their language:

- the address of the course and the files created, and which one to edit to write each page;
- whether students can correct and resubmit their answers, and why (`allowResubmissions`),
  and that this and the other options of `doc/exercises` ("Les options") can be changed in `_layout.tsx`;
- who may draw on the slides and regrade the exercises, and that the list is `teachers` in `_layout.tsx`,
  which a single deck can replace with its own (`doc/slides`, "Écrire sur une présentation");
- the preferences saved in `content/CODE/AGENTS.md`, if any, which they may read and edit,
  and that Claude will ask whether a new preference is for one page or the whole course;
- that a maintainer reviews this first pull request, since it adds the course's teachers to the list,
  and that afterwards they merge the pull requests that change only their course themselves,
  whereas a change to the platform (a package, `doc`, another course) goes in a pull request of its own, which a maintainer reviews;
- that they can ask Claude to update, save or publish their course (`/sync-course`), which handles Git and GitHub for them;
- that a new page is a new `.mdx` file in the folder, linked from `index.mdx` (`doc/structure`, "Créer une page").
