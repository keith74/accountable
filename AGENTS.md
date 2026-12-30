# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/changes/<branch name>/`: a folder for each change, with its `intent.md` (what to change and why) and `plan.md` (how to build it). Read only the current change's folder, the one named after your branch. The others are history
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Read it before you write or change code
- `docs/STATUS.md`: what's done so far

When a change alters what the product does or how it's designed, update `docs/spec.md` as part of that change, so that it always describes the whole product

Update `docs/STATUS.md` when you finish a piece of work

## Checks

Run `npm run check` before you call any work finished. It checks the formatting, lint, complexity, types and secrets, runs every unit and end-to-end test, and fails if any of them fails or the unit tests cover less than 80% of the code. Fix what fails, and run it again until it passes. Don't weaken a rule or a test to make it pass. If a rule doesn't suit the project, ask first.

While you work:

- `npm run check:quick` runs everything but the end-to-end tests
- `npm run format` fixes the formatting
- `npm test -- unit` or `npm test -- e2e pipeline` runs just a part of the tests

Hooks help with this:

- Every commit formats the staged files, then runs lint, types and gitleaks. Fix what it finds, and don't skip it with `--no-verify`
- Claude Code runs `npm run check:quick` when it finishes a turn, and gets one chance to fix a failure. This doesn't replace `npm run check`
- Claude Code can't edit `.env`. Tell the user what to change instead
