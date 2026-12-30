This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails, or if the unit tests cover less than 80% of the frontend or the backend
- `npm run check` runs every check and `npm test`, and `npm run check:quick` leaves out the end-to-end tests
- `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.

The checks are:

1. Prettier and ESLint for the TypeScript and JavaScript, with the recommended TypeScript, React Hooks and accessibility rules
2. Ruff for the Python, for both formatting and linting
3. A cyclomatic complexity of at most 15 for each function, in both
4. `tsc` for the frontend's types and ty for the backend's
5. gitleaks for secrets, in git's history and in the files on disk. Only the git-ignored `.env` is allowed to have them

Hooks run some of them by themselves:

1. lefthook, on every commit: `lefthook.yml` formats the staged files, then runs lint, types and gitleaks. Installing the npm packages turns it on
2. Claude Code, set up in `.claude/settings.json`: `scripts/check-turn.mjs` runs `npm run check:quick` at the end of each turn, and `scripts/block-env.mjs` blocks edits to `.env`

GitHub Actions runs `npm run check` on every push to any branch, in `.github/workflows/ci.yml`. It looks for secrets first, and uploads the Playwright report if a check fails.

TypeScript is installed twice. `@typescript/native` is TypeScript 7, which checks the types. `typescript` is version 6, only because typescript-eslint can't use 7 yet. Once it can, go back to one.
