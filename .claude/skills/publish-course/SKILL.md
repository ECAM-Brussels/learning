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
  - `CODE-content`, from `CODE-core`, holds the course only, and uses the shared code as it is there.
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

## 3. Make the branches

Commit or push nothing on `main`.
When the changes are mixed on one branch, keep that branch untouched as a backup until everything is published,
and build the two others from it:

```sh
git switch -c CODE-core --no-track origin/main
git restore --source=MIXED --staged --worktree -- packages/core/src/expr.ts   # each shared file, deleted ones included
git commit
git switch -c CODE-content
git restore --source=MIXED --staged --worktree -- content/CODE apps/ecam/src/pages.json apps/ecam/file-routes.d.ts
git commit
```

Commit what isn't committed yet on the mixed branch first: `git restore` overwrites files.
If `main` has moved since the mixed branch left it, merge `origin/main` into that branch before,
or restoring its files would undo what others changed.
Then check that `git diff MIXED CODE-content` is empty: nothing was lost.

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
An urgent change that needs none of the shared code, such as a planning, doesn't wait for a stack:
it goes on a branch of its own from `main`, `CODE-planning`.

## 5. Answer a review

A change to shared code is made on `CODE-core`, then brought to the course:

```sh
git switch CODE-core      # change, test, commit, push
git switch CODE-content
git merge CODE-core       # adapt the course to it, test, commit, push
```

Never fix shared code on `CODE-content`, nor open another pull request for it.
Read a remark before following it:
when it seems wrong, or changes what students see, say so to the teacher or on the pull request.

## 6. Once `CODE-core` is merged

GitHub deletes the branch and gives the course's pull request `main` as its base.
Check it, and bring `main` in, which also runs every check again:

```sh
git fetch origin --prune
git switch CODE-content
git merge origin/main
git push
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
