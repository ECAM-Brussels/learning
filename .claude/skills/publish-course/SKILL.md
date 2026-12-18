---
name: publish-course
description: Publish a teacher's work on their course, or bring its open pull requests up to date, with the branches and pull requests it needs. Use whenever a teacher asks to publish, save to GitHub, send or put their course online, asks what is left before it is published, or has a review to answer, in English or French ("publie mon cours", "mets mes exercices en ligne", "où en est ma pull request ?"), and before changing code outside the course's folder for a teacher.
---

# Publishing a course

The teacher may know nothing about Git: you choose the branches, write the commits and open the pull requests.
Speak of "your course", "the change to the platform" and "the preview", in their language,
and never ask them to choose a branch, resolve a conflict or judge a diff.

A course is published in one of two ways:

- **The course alone**: one branch from `main`, whose pull request the teacher merges without a review.
- **The course and shared code** (anything outside `content/CODE`, except the generated
  `apps/ecam/src/pages.json` and `apps/ecam/file-routes.d.ts`): two branches, one stacked on the other.
  - `CODE-core`, from `main`, holds the shared code only. A maintainer reviews it.
  - `CODE-content`, stacked on `CODE-core`, holds the teacher's commits,
    and the course uses the shared code at once.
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

## 3. Commit, then copy the shared code to its branch

The teacher stays on one branch, `CODE-content`, and every commit of their work goes there,
shared code included, however many conversations it takes.
`CODE-core` only receives copies of the shared files, which you make when publishing, and the fixes of a review.

Before the first commit, leave `main`, or any branch already merged:
`git switch -c CODE-content` takes along what isn't committed.
When the work is already on a branch of another name, go on with that one instead of `CODE-content`.

To publish, commit everything on `CODE-content` and merge `origin/main` into it.
If no shared code changed, push: there is no `CODE-core` to make.
Otherwise copy the shared files, then merge the copy back:

```sh
git switch -c CODE-core --no-track origin/main   # the first time; later, see below
git diff --name-only --no-renames CODE-core CODE-content -- . ':!content/CODE' \
  ':!apps/ecam/src/pages.json' ':!apps/ecam/file-routes.d.ts'   # the shared files: read the list
git restore --source=CODE-content --staged --worktree -- FILES   # deleted ones included
git commit
git switch CODE-content
git merge CODE-core
git diff --name-only CODE-core...CODE-content   # only the course and the generated files
```

When `CODE-core` already exists, merge it into `CODE-content` first, then `git switch CODE-core`:
otherwise copying the files would undo the fixes made there.
Always end on `CODE-content`, so that the teacher's next commit goes to the right place.

`CODE-core` must work without the course's new pages, since it is published first:
the course as it is on `main` still type-checks and passes its tests there.
So a function that pages of `main` use keeps its name and meaning, or keeps its old name, marked `@deprecated`.
Update `content/doc` there when the change affects what teachers write.

Run the tests of the files changed on each branch, push both, and never force a push.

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
