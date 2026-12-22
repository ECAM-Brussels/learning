---
name: sync-course
description: Pull, commit or publish a teacher's work on their course, or bring its open pull request up to date, with the branch and the pull request it needs. Use whenever a teacher (someone `.github/course-teachers.json` lists for a course, not as a maintainer) asks to pull, get the latest version, commit, publish, save to GitHub, send or put their course online, asks what is left before it is published, or has a review to answer, in English or French ("mets à jour mon cours", "publie mon cours", "mets mes exercices en ligne", "où en est ma pull request ?"), and before changing code outside the course's folder for a teacher.
---

# Keeping a course in sync: pull, commit, publish

This is for teachers: find who is asking with `gh api user --jq .login`,
and look for them in `.github/course-teachers.json`.
A maintainer chooses their own branches: leave this skill, unless they ask for it.
When GitHub doesn't answer, ask them to sign in (`! gh auth login`) rather than guess.

The teacher may know nothing about Git: you choose the branch, write the commits and open the pull request.
Speak of "your course", "the change to the platform" and "the preview", in their language,
and never ask them to choose a branch, resolve a conflict or judge a diff.

A course has one branch, `CODE`, from `main`, and one pull request, which a maintainer always reviews.
It holds the course and whatever shared code it needs (anything outside `content/CODE`):
never split them over several branches or pull requests.
When the course's open pull request has a branch of another name, go on with that one: it is what `CODE` means below.

## 1. Find where things stand

Always start here: the pull request holds the plan, not the conversation, which may be a new one.

```sh
git fetch origin --prune
git status --short --branch
gh api user --jq .login
gh pr list --author @me --json number,title,headRefName,baseRefName,isDraft,reviewDecision,body
```

Read the course's open pull request, its description and its reviews
(`gh pr view NUMBER --comments`, and `gh api repos/{owner}/{repo}/pulls/NUMBER/comments` for remarks on lines),
then go on from the step it has reached.
When the course has several, such as a `CODE-content` stacked on a `CODE-core` from before this rule,
say so and propose how to bring them together in one;
never close one without the teacher's agreement.

### Get the latest version

Do this when the teacher asks to pull or update, and before committing:
it brings what colleagues and maintainers pushed, and what `main` gained.
Leave out what doesn't exist (a branch not pushed yet, a stash when nothing is uncommitted).

```sh
git stash push --include-untracked
git switch CODE
git merge origin/CODE             # merges: never rebase, nor reset to what is on GitHub
git merge origin/main
git stash pop
```

When the course has no branch yet, or its branch was merged, update `main` with `git merge --ff-only origin/main`,
then start `CODE` from it.

Resolve conflicts yourself, keeping both sides' work:
ask the teacher only when two people rewrote the same text or exercise, showing both versions rather than Git's markers.
If `git stash pop` conflicts, Git keeps the stash: drop it only once everything is back.

Then restart the dev server if `bun.lock` or `packages` changed (`bun run dev` installs what is missing),
run `bun run db:migrate` if `packages/db` did,
and tell the teacher in a sentence or two what is new for their course.

### Adapt the course to what came in

Look only at the shared code that the pull brought (`git diff ORIG CODE -- packages`,
where `ORIG` is the commit `CODE` was on before), and at what the course uses of it:

- **It breaks the course** (`bun run typecheck`, the course's tests): fix the course at once, and say so.
- **The course uses something now `@deprecated`**, or **wrote itself what a package now offers**,
  such as a helper whose comment says it waits for one: offer to replace it, and wait for a yes.

Make the offer once, in a sentence without code, saying what changes for students, usually nothing:
"La plateforme sait maintenant écrire les produits scalaires : je peux simplifier votre cours, sans rien changer pour les étudiant·es. Je le fais ?"
Without a yes, change nothing.
Make the replacement a commit of its own, delete the helper it makes useless,
and check that the exercises show and grade the same; what would change saved answers needs a migration (`migrations`).

Don't look for other improvements while pulling: a teacher who asks for the latest version expects their course unchanged.
To review the whole folder, they run `/tidy-course CODE`.

## 2. Sort the changes

List what changed since `main`, committed or not (`git diff --name-only origin/main...HEAD`, `git status --short`),
and tell the course from shared code.

Before keeping a change to shared code, ask whether the course needs it:
first look for what the packages already offer (`content/doc`, the exports of `packages/*`),
and leave out renames, clean-ups and improvements that nobody asked for.
What only this course uses stays in its folder.
Tell the teacher, in a sentence, what will change on the platform.

Another course's folder belongs to its teachers: don't change it here.
If a change to shared code breaks another course, make it compatible instead.
A function that other pages use keeps its name and meaning, or keeps its old name, marked `@deprecated`.
Update `content/doc` when the change affects what teachers write.

## 3. Commit

Asked to commit, whether or not they also ask to publish, commit on `CODE`, never on `main`.
If the checkout is on `main`, or on a branch already merged, `git switch -c CODE` takes along what isn't committed.
Work on two courses goes on a branch for each.

Commit the shared code first and the course next, each in a commit of its own, so that the reviewer can read them apart.
Commits that mix both, made by hand in Visual Studio Code, need no rewriting.

Run the tests of the files changed.
To publish, get the latest version (step 1), push the branch, and never force a push.

## 4. Open the pull request

```sh
gh pr create --head CODE --base main
```

Open it ready for review, or as a draft (`--draft`) while the teacher is still working on it;
`gh pr ready CODE` once they ask to publish.
Its description says what changes in the course and, apart, what changes on the platform and what the course needs it for.
Keep it up to date at each push.

## 5. Answer a review

Make the fixes on `CODE`, test, commit and push: never open another pull request for them.
Read a remark before following it:
when it seems wrong, or changes what students see, say so to the teacher or on the pull request.

A push after an approval cancels it, so once the pull request is approved, push only what must change, such as a conflict with `main`:
the merge queue tests it on the latest `main` anyway.
New work waits for the next pull request, unless the teacher prefers another review.

## 6. Tell the teacher

End with a few plain sentences:

- the address of the preview, `https://pr-NUMBER.preview.nguyen.me.uk`, and the pages to look at there;
- what happens next, and who does it: a maintainer reviews, with nothing for the teacher to do meanwhile,
  then they come back and ask to publish the course;
- once it is approved and its checks are green (`gh pr view CODE --json reviewDecision`, `gh pr checks CODE`), ask whether to publish it.

Merge the pull request (`gh pr merge NUMBER`, which puts it in the merge queue) only when it is approved and they say yes.
Once the course is published, its branch is deleted:
the next work starts a new `CODE` from `origin/main`.
