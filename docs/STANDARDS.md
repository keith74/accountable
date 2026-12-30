# Coding standards

Accountable is a small project. When there's a choice, pick the simpler option.

## Simplicity

- Write the least code that does the job. Don't build for needs we don't have yet.
- Prefer plain functions to classes, layers and clever tricks.
- Put up with a little repetition. Share code once the same thing is needed in three places.
- Use a well-known library for hard problems, but don't add one for something a few lines can do.
- Delete code that isn't used. Don't comment it out.

## Readable code

- Use clear, full names. The same thing has the same name in the database, the API and the screens.
- Keep each function to one job, and return early to avoid deep nesting.
- Give numbers and text with a special meaning a name.
- Comments explain why, not what. If code needs a comment to say what it does, make the code clearer first.
- Match the style of the code around it. `npm run format` does the formatting.

## Python

- Add type hints to function parameters, and to return values where they aren't obvious.
- Business rules live in the backend, and each rule is in one place.
- Use SQLAlchemy Core for every query, with no raw SQL.

## TypeScript and React

- Don't use `any`, and don't silence a type error without a comment saying why.
- Keep components small. Move calculations into plain functions in `lib/`, where they're easy to test.
- Load and save data through `api/`, never with `fetch` in a component.
- Use the colors and fonts in `theme.css`, not new values.

## Errors and security

- Never hide an error. Handle it, or let it reach the code that does.
- Tell the user what went wrong and what to do next, in plain words.
- Check everything that comes from outside in the backend, even if the form checks it too.
- Never put passwords, keys or real customer data in the code, the tests or git.

## Tests

- Every new behavior has a test, and every bug fix has a test that fails without the fix.
- Test what the code does, not how it does it.
- Never skip, delete or weaken a test just to make it pass.

## Changes

- Keep each change small and about one thing. Leave unrelated code alone.
- Code is finished when `npm run check` passes and the docs match it.
