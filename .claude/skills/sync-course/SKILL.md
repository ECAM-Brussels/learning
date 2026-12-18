---
name: sync-course
description: Pull, commit or publish a teacher's work on their course, or bring its open pull requests up to date, with the branches and pull requests it needs. Use whenever a teacher (someone `.github/course-teachers.json` lists for a course, not as a maintainer) asks to pull, get the latest version, commit, publish, save to GitHub, send or put their course online, asks what is left before it is published, or has a review to answer, in English or French ("mets à jour mon cours", "publie mon cours", "mets mes exercices en ligne", "où en est ma pull request ?"), and before changing code outside the course's folder for a teacher.
---

# Keeping a course in sync: pull, commit, publish

This is for teachers: find who is asking with `gh api user --jq .login`,
and look for them in `.github/course-teachers.json`.
A maintainer chooses their own branches: leave this skill, unless they ask for it.
When GitHub doesn't answer, ask them to sign in (`! gh auth login`) rather than guess.

The teacher may know nothing about Git: you choose the branches, write the commits and open the pull requests.
Speak of "your course", "the change to the platform" and "the preview", in their language,
and never ask them to choose a branch, resolve a conflict or judge a diff.

A course is published in one of two ways:

- **The course alone**: one branch from `main`, whose pull request the teacher merges without a review.
- **The course and shared code** (anything outside `content/CODE`, except the generated
  `apps/ecam/src/pages.json` and `apps/ecam/file-routes.d.ts`): two branches, one stacked on the other.
  - `CODE-core`, from `main`, holds the shared code only. A maintainer reviews it.
  - `CODE-content`, stacked on `CODE-core`, holds the course, which uses the shared code at once.
    Its pull request has `CODE-core` as its base, so that it shows the course alone.

Two branches, never more: one `CODE-core` is open at a time for a course, whatever it changes.
Never copy into the course what `CODE-core` offers, to clean it up later.

## 1. Find where things stand

Always start here: the pull requests hold the plan, not the conversation, which may be a new one.

```sh
git fetch origin --prune
git status --short --branch
gh api user --jq .login
gh pr list --author @me --json number,title,headRefName,baseRefName,isDraft,reviewDecision,body
```

Read the open pull requests of the course, their descriptions and their reviews
(`gh pr view NUMBER --comments`, and `gh api repos/{owner}/{repo}/pulls/NUMBER/comments` for remarks on lines),
then go on from the step they have reached.
When there are more of them than two branches allow, say so and propose how to bring them together;
never close one without the teacher's agreement.

### Get the latest version

Do this when the teacher asks to pull or update, and before committing:
it brings what colleagues and maintainers pushed, and what `main` gained.
Start on `CODE-content`, and leave out what doesn't exist (`CODE-core`, a branch not pushed yet, a stash when nothing is uncommitted).

```sh
git stash push --include-untracked
git merge origin/CODE-content
git switch CODE-core              # merges: never rebase, nor reset to what is on GitHub
git merge origin/CODE-core
git merge origin/main
git switch CODE-content
git merge CODE-core               # without CODE-core: git merge origin/main
git stash pop
```

When the course has no branch yet, or its branch was merged, update `main` with `git merge --ff-only origin/main`,
then start `CODE-content` from it.
When only `CODE-core` was merged, go on with step 6.

Resolve conflicts yourself, keeping both sides' work:
ask the teacher only when two people rewrote the same text or exercise, showing both versions rather than Git's markers.
If `git stash pop` conflicts, Git keeps the stash: drop it only once everything is back.

Then restart the dev server if `bun.lock` or `packages` changed (`bun run dev` installs what is missing),
run `bun run db:migrate` if `packages/db` did,
and tell the teacher in a sentence or two what is new for their course.

### Adapt the course to what came in

Look only at the shared code that the pull brought (`git diff ORIG CODE-content -- packages`,
where `ORIG` is the commit `CODE-content` was on before), and at what the course uses of it:

- **It breaks the course** (`bun run typecheck`, the course's tests): fix the course at once, and say so.
- **The course uses something now `@deprecated`**, or **wrote itself what a package now offers**,
  such as a helper whose comment says it waits for one: offer to replace it, and wait for a yes.

Make the offer once, in a sentence without code, saying what changes for students, usually nothing:
"La plateforme sait maintenant écrire les produits scalaires : je peux simplifier votre cours, sans rien changer pour les étudiant·es. Je le fais ?"
Without a yes, change nothing.
Make the replacement a commit of its own on `CODE-content`, delete the helper it makes useless,
and check that the exercises show and grade the same; what would change saved answers waits for `next`.

Don't look for other improvements while pulling: a teacher who asks for the latest version expects their course unchanged.
To review the whole folder, they run `/tidy-course CODE`.

## 2. Sort the changes

List what changed since `main`, committed or not (`git diff --name-only origin/main...HEAD`, `git status --short`),
and put each file in the course or in shared code.

Before keeping a change to shared code, ask whether the course needs it:
first look for what the packages already offer (`content/doc`, the exports of `packages/*`),
and leave out renames, clean-ups and improvements that nobody asked for.
What only this course uses stays in its folder.
Tell the teacher, in a sentence, what will change on the platform and that a maintainer reviews it.

Another course's folder belongs to its teachers: never change it here.
If a change to shared code breaks another course, make it compatible instead.

## 3. Commit

Asked to commit, whether or not they also ask to publish, put each change on its branch at once:
the course on `CODE-content`, always, and the shared code it needs on `CODE-core`, first.
The teacher works on `CODE-content`: start and end there.
Work on two courses makes a commit for each, on its own branch.

If the checkout is on `main`, or on a branch already merged, `git switch -c CODE-content` takes along what isn't committed.
When the course's open pull request has a branch of another name, go on with that one instead of `CODE-content`.

**Only the course changed**: commit it on `CODE-content`.

**Shared code changed too**: set the course aside, commit the shared code on `CODE-core`, merge it, and take the course back.

```sh
# Skip the stash, and the pop below, when nothing in the course changed.
git stash push --include-untracked -- content/CODE apps/ecam/src/pages.json apps/ecam/file-routes.d.ts
git status --short                # only the shared code is left
git switch CODE-core              # the first time: git switch -c CODE-core --no-track $(git merge-base origin/main CODE-content)
git add FILES && git commit
git switch CODE-content
git merge CODE-core
git stash pop
git add FILES && git commit       # the course
```

Git carries the shared code from one branch to the other because both have the same shared files.
Keep it so: once `CODE-core` exists, bring `main` into it, and then `CODE-core` into `CODE-content`, never `main` into `CODE-content` directly.
If `git switch` still refuses, never force it: `git stash pop`, then merge `CODE-core` into `CODE-content` before starting again.

**Commits that mix both**, made by hand in Visual Studio Code, need no rewriting:
merge `CODE-core` into `CODE-content` if it exists, then copy the shared files over and merge them back.

```sh
git switch CODE-core              # or create it, as above
git diff --name-only --no-renames CODE-core CODE-content -- . ':!content/CODE' \
  ':!apps/ecam/src/pages.json' ':!apps/ecam/file-routes.d.ts'   # the shared files: read the list
git restore --source=CODE-content --staged --worktree -- FILES   # deleted ones included
git commit
git switch CODE-content
git merge CODE-core
```

Either way, `git diff --name-only CODE-core...CODE-content` then lists only the course and the generated files.

`CODE-core` must work without the course's new pages, since it is published first:
the course as it is on `main` still type-checks and passes its tests there.
So a function that pages of `main` use keeps its name and meaning, or keeps its old name, marked `@deprecated`.
Update `content/doc` there when the change affects what teachers write.

Run the tests of the files changed.
To publish, get the latest version (step 1), push both branches, and never force a push.

## 4. Open the pull requests

```sh
gh pr create --head CODE-core --base main
gh pr create --head CODE-content --base CODE-core --draft
```

**The course's pull request stays a draft until `CODE-core` is merged**:
merging it earlier would put the course into `CODE-core`, not online.

Its description holds the plan, kept up to date at each step, for whoever goes on with it:

```md
Stacked on #CORE: merge that one first.

- [ ] #CORE reviewed and merged (a maintainer)
- [ ] `main` merged here, checks green (Claude)
- [ ] Published (the teacher)

What the course uses from #CORE: …
```

The description of `CODE-core` says what the course needs each change for, and links the course's pull request,
whose preview shows the change in use.

For a course alone, open its pull request on `main`, ready, not a draft.
If it needs shared code later, stack it then:
`gh pr edit CODE-content --base CODE-core`, and `gh pr ready CODE-content --undo` to make it a draft.
An urgent change that needs none of the shared code, such as a planning, doesn't wait for a stack:
it goes on a branch of its own from `main`, `CODE-planning`.

## 5. Answer a review

A fix to shared code is made on `CODE-core`, then brought to the course:

```sh
git switch CODE-core      # change, test, commit, push
git switch CODE-content
git merge CODE-core       # adapt the course to it, test, commit, push
```

Never open another pull request for it.
Read a remark before following it:
when it seems wrong, or changes what students see, say so to the teacher or on the pull request.

## 6. Once `CODE-core` is merged

GitHub deletes the branch and gives the course's pull request `main` as its base.
Check it, and bring `main` in, which also runs every check again:

```sh
git fetch origin --prune
git switch CODE-content
git merge origin/main
git push   # CODE-core is gone: if the teacher needs shared code again, start a new one
gh pr view CODE-content --json baseRefName   # if it isn't main: gh pr edit CODE-content --base main
```

Once the base is `main` and the checks are green (`gh pr checks CODE-content`), run `gh pr ready CODE-content`.

## 7. Tell the teacher

End with a few plain sentences:

- the address of the preview, `https://pr-NUMBER.preview.nguyen.me.uk`, and the pages to look at there;
- what happens next, and who does it: nothing for them to do while a maintainer reviews,
  then come back and ask to publish the course;
- once it is ready, ask whether to publish it.

Merge the course's pull request (`gh pr merge NUMBER`, which puts it in the merge queue) only when they say yes,
and only if its base is `main`.
Never merge `CODE-core`: a maintainer does.
Once the course is published, its branch is deleted:
the next work starts a new `CODE-content` from `origin/main`.
