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

## Tests

Run `npm test` before you call any work finished. It runs every unit and end-to-end test, and fails if any of them fails. Fix what fails, and run it again until it passes.

While you work, `npm test -- unit` or `npm test -- e2e pipeline` runs just a part.
