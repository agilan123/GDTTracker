# Instructions for Claude Code

Read README.md first. If you don't know which owner you work for (Agilan,
Rahul or Carter), ask your human. Then work only on that owner's tasks, and
follow the "Workflow" section and the "Rules for Claude Code agents" section.

## Branches

- Work on `feature/<task ID>` (for example `feature/A2`), created from an
  up-to-date `main`. Never commit to `main` directly.
- If you're on `main` when asked to start a task, create the branch first.

## Feature report: required before every PR

Before you open a PR, and before you push a branch that will become one, write
or update `docs/features/<task ID>.md` from `docs/features/_TEMPLATE.md`, then
commit it with the code. Don't push without it.

Write it for people: a teammate reviewing the PR, or someone reading the repo
a month from now who wasn't in the session. That means:

- **Plain Markdown, and readable on its own.** Explain what the feature does and
  why before you explain how. Define any term a teammate outside your area
  wouldn't know: Carter isn't a software engineer, and Agilan and Rahul aren't
  GD&T specialists.
- **Comprehensive, but honest.** Fill every section of the template:
  - If a section doesn't apply, write "None" and say why.
  - Report the checks you actually ran, with commands and real output.
  - If a check failed or wasn't run, say so.
  - List the known limits and anything left unfinished.
- **Specific.** Name the files, functions, contract fields and sample parts. Show
  a short example of input and output where one exists.
- **Current.** Each time you push more commits to the PR, update the report so it
  matches the code.

Open the PR with the report as its description:

```sh
gh pr create --base main --head feature/<task ID> \
  --title "<task ID>: <short title>" --body-file docs/features/<task ID>.md
```

Each PR needs one approving review before merge, from someone other than the
author. This isn't enforced on GitHub. Don't merge a PR yourself unless your
human tells you to.
