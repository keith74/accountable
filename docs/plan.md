# Plan: building the Accountable MVP

This plan says how to build `docs/spec.md`: which files, in what order, what could go wrong and how we'll know it works. R1 to R33 are the spec's requirements. If the documents disagree, `docs/intent.md` wins over the spec, and the spec wins over this plan.

It's written for a session that starts with no memory of the earlier ones. Before each phase:

1. Read `docs/intent.md`, `docs/spec.md`, `docs/TECH_STACK.md` and this plan. `docs/STATUS.md` says which phases are done.
2. Use the brand skill for any screen, and the dataviz skill for the charts. The look to match is `docs/mockups/b-flow.html`.
3. Don't commit. The project's owner does that.

## Files that change

Only documents exist today, so everything below is new except `docs/STATUS.md`. `docs/intent.md`, `docs/TECH_STACK.md`, `docs/mockups/` and `README.md` stay as they are. `.gitignore` already covers the database, `node_modules/`, `dist/` and `.venv/`.

### Root

| File | What it holds |
|---|---|
| `package.json`, `package-lock.json` | The commands, the `frontend/` workspace, `concurrently` and `@playwright/test` |
| `pyproject.toml`, `uv.lock` | Python 3.12, the backend's libraries, `package = false`, and pytest's `pythonpath = ["backend"]` |
| `playwright.config.ts` | Installed Chrome, 1440 × 900, and up to 4 workers but never more than half the processor's cores |
| `scripts/setup.mjs` | Checks for Node.js 24.15 or later, which the test tools need, and for uv, and installs what's missing. Uses only what comes with Node.js |
| `scripts/dev.mjs` | `npm run dev`: setup, checks both ports are free, starts both servers, prints the address |
| `scripts/test.mjs` | `npm test`: setup, then the type check, pytest and Vitest at the same time, then builds the frontend and runs Playwright. `npm test -- unit` and `npm test -- e2e <file>` run a part |
| `scripts/seed.mjs` | `npm run seed`, passing on `--empty`, `--yes` and what's typed at the keyboard |
| `shared/expected-revenue.json` | Example deals with their expected revenue, read by both pytest and Vitest |

### Backend

| File in `backend/app/` | What it holds |
|---|---|
| `main.py` | The app, its routes, allowed host names, and turning errors into the shape under [Errors](#errors) |
| `db.py` | The four tables, the connection settings, the database's location, and building a new database. Everything specific to SQLite stays here |
| `rules.py` | Stages, usual probabilities, `today()` and `now()`, late, expected revenue and rounding, and `change_stage()` |
| `schemas.py` | What each request and reply contains, and the field checks |
| `queries.py` | What more than one route needs: deals with their names, timelines, and what a deletion affects |
| `dashboard.py` | The dashboard's figures and the funnel |
| `seed.py` | The sample data, and the command that resets or empties the database after asking |
| `routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Each record's addresses |

`backend/tests/` holds the files listed under [Proof](#proof), `conftest.py`, and `limits.py`, which fills a database to the sizes in R8.

### Frontend

| File in `frontend/` | What it holds |
|---|---|
| `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json` | Build settings. Vite listens on `127.0.0.1` only, never picks another port by itself, and passes `/api` to the backend, both in development and when serving the built app |
| `src/main.tsx`, `src/App.tsx` | Starting point, addresses, menu and messages |
| `src/theme.css` | Brand colors, fonts and sizes as Tailwind settings, from the spec's section 7 and `docs/mockups/shared/base.css` |
| `src/api/client.ts` | One function for every request, and one error type |
| `src/api/queries.ts` | Types, and the hooks that load and save |
| `src/lib/money.ts`, `src/lib/dates.ts` | Wording for money and dates |
| `src/lib/board.ts` | Expected revenue, late, column totals, the 90-day limit, and `applyMove()` |
| `src/components/ui/` | shadcn/ui's parts: button, dialog, alert dialog, popover, command, select, input, textarea, tooltip, messages |
| `src/components/` | `Menu`, `DataTable`, `FormDialog`, `DeleteDialog`, `RecordPicker`, `Timeline`, `StageLabel`, `LateLabel`, `ScreenState` (loading, empty and failed) |
| `src/forms/` | `OrganizationForm`, `ContactForm`, `DealForm`, `ActivityForm` |
| `src/pages/` | `Dashboard`, `Organizations`, `Organization`, `Contacts`, `Contact`, `Deals`, `Deal`, `Pipeline`, `NotFound` |
| `src/board/` | `Board`, `Column`, `Card` |
| `src/charts/` | `Band`, `RevenueLine`, `DealsWonBars`, `Funnel` |

Vitest files sit beside the code they test.

### End-to-end tests and documents

| File | What it holds |
|---|---|
| `e2e/fixtures.ts` | Gives each worker its own copy of the app, and fails a test on an unexpected console error or outside request |
| `e2e/*.spec.ts` | The files listed under [Proof](#proof) |
| `docs/STATUS.md` | Updated after each phase. Phase 7 adds the instructions for someone non-technical |

### What we decided against

- **Database migrations** (a way to change the tables without losing data). There's no real data yet. The first change to the tables after real use needs them.
- **Searching, sorting and paging in the backend.** The lists are small enough to do it in the browser.
- **A state library** beside TanStack Query, and extra layers between the backend's routes and the database.
- **`@dnd-kit/react`.** It's still at version 0.5. We use `@dnd-kit/core` with `@dnd-kit/sortable`.
- **A date picker library.** The browser's own date fields do the job.

## Order of work

There are seven phases. Each one ends with `npm test` passing, the app running and `docs/STATUS.md` updated. Write each phase's tests in that phase, and run the ones you're working on as you go.

First, the agreements that several phases depend on.

### Versions

These were installed together, type-checked and rendered in Chrome without errors while writing this plan: React 19.3, Vite 8.4, TypeScript 7.1, Vitest 5.1, React Router 8.5, TanStack Query 5.109, TanStack Table 9.3, dnd-kit core 6.3 and sortable 10.0, Recharts 3.11, React Hook Form 7.94, Zod 4.6, `@hookform/resolvers` 7.0, `radix-ui` 1.10, `cmdk` 1.1 and Lucide 1.96. Tailwind CSS 4.3, Playwright 1.66, FastAPI 0.170, SQLAlchemy 2.1, Pydantic 2.14 and pytest 9.2 installed cleanly too. Also use `sonner` for messages and `date-fns` for dates.

### Ports and database files

| | Web page | Backend | Database |
|---|---|---|---|
| `npm run dev` | 5173 | 8000 | `data/accountable.db` |
| Tests, worker *n* from 0 | 5273 + *n* | 8100 + *n* | A new temporary folder |
| `start.spec.ts` | 5290 | 8190 | A new temporary folder |

`ACCOUNTABLE_DB`, `ACCOUNTABLE_WEB_PORT` and `ACCOUNTABLE_API_PORT` change these, and `npm run dev`, both servers and `npm run seed` all follow them. That's how `start.spec.ts` runs the real command without touching a copy you have open. The default database is found from the code's location, not the current folder.

### What the API sends

Names are in `snake_case` on both sides. Dates are `2027-01-20`. Times are UTC and end in `Z`.

| Address | Reply |
|---|---|
| GET `/api/meta` | `today`, and `stages` in order, each with `name`, `usual_probability` and `open` |
| GET `/api/organizations` | A list of: `id`, `name`, `website`, `industry`, `notes`, `contact_count`, `open_deal_count`, `open_value` |
| GET `/api/contacts` | A list of: `id`, `name`, `email`, `phone`, `job_title`, `status`, `organization_id`, `organization_name` |
| GET `/api/deals` | A list of **deals**, ordered by stage and position: `id`, `name`, `organization_id`, `organization_name`, `contact_id`, `contact_name`, `stage`, `value`, `probability`, `close_date`, `expected_close_date`, `closed_on`, `late`, `days_late`, `position` |
| GET one organization | Its own fields, `contacts` and `deals` |
| GET one contact | Their own fields, `deals` and `timeline` |
| GET one deal | A deal, and `timeline` |
| POST or PATCH a deal, POST `/move` | `deal`, and `new_customer` (`id` and `name`) if a contact has just become a customer, otherwise empty |
| GET `…/{id}/deletion` | `contacts`, `deals`, `activities` (counts), `won_revenue`, and `blocking_deals` (`id` and `name`) |
| GET `/api/dashboard` | `open_value`, `expected`, `won_revenue`, `won_count`, `stages` (`stage`, `count`, `value`, `expected`, `late_count`), `months` (12 of `month`, `revenue`, `count`), `funnel` (5 of `stage`, `value`), `follow_ups`, `late_deals`, `recent` |

- **A timeline entry:** `id`, `type` (`note`, `call`, `email` or `stage`), `description`, `happened_at`, `follow_up_on`, `follow_up_done`, `from_stage`, `to_stage`, `contact` and `deal` (each `id` and `name`, or empty). The dashboard's `follow_ups` and `recent` use the same shape.
- **`close_date`** is the one date screens show. In a request, it sets `closed_on` if the deal ends up closed and `expected_close_date` if it ends up open.
- **`won_revenue` for a deletion** counts only deals won in the 12 months the dashboard shows, because that's what will disappear from it.
- **PATCH** sends only the fields that changed.
- **A new organization or contact in the deal form** is sent as `new_organization_name` or `new_contact_name`, in place of the ID. This works for adding and editing.

### Errors

Every error has the same shape: `message`, `fields` (a message for each wrong field) and `deals` (for the 409s). `client.ts` turns it into one error type. No reply, or a reply that isn't ours because the backend has stopped, becomes "Can't reach Accountable. Check that it's still running."

### Changing a deal's stage

`change_stage(connection, deal, new_stage, today, now)` is the only code that changes a stage. PATCH and move both call it. In one transaction it:

1. Does nothing at all if the stage is the same.
2. Sets the probability to the new stage's usual one.
3. Entering Won or Lost: sets `closed_on` to today. Going back to an open stage: clears it, so `expected_close_date` shows again.
4. Sets `lost_from` on entering Lost: the open stage it left, or Negotiation if it was Won. Clears it on leaving Lost.
5. Entering Won: makes the main contact a customer, and reports it if that's a change.
6. Adds the `stage` entry to the timeline.
7. Puts the deal at the top of its new column. A move then places it exactly.

If a PATCH also has a `probability` or a `close_date`, those are applied afterwards, so what the form showed is what's saved. Probability is ignored for Won and Lost.

A deal **added** as Won or Lost gets both dates set to the close date, `lost_from` New if it's Lost, and no timeline entry. If it's Won, step 5 still applies.

### Moving a card

1. **While dragging,** the board keeps its own copy of which card is where. Nothing is saved.
2. **On dropping,** the browser sends `stage` and `after_id`, the card directly above, or empty for the top.
3. **Straight away,** `applyMove()` works out the new list with the same rules as the backend, and the board shows it. Any deals list still loading is canceled first, so that an old reply can't overwrite it.
4. **The backend** puts the deal directly below `after_id` and renumbers that stage from 0. This includes deals hidden by the 90-day limit, which keep their order. If `after_id` isn't in that stage, or is the deal itself, it answers 422 and nothing changes.
5. **When it's saved,** the list, the dashboard and that deal are loaded again. The backend's answer always replaces the browser's.
6. **If it fails,** the board goes back to how it was, a message says why, and the list is loaded again.
7. **Several quick moves** are sent one at a time, in order. The list is only loaded again after the last one.

### Phase 1: Skeleton

1. Write `scripts/setup.mjs`. It runs `npm ci` if `node_modules` is missing or was installed from a different `package-lock.json`, which it knows from a fingerprint it saves after each install. It runs `uv sync --frozen` every time.
2. Write `scripts/dev.mjs` and `scripts/test.mjs`.
3. Build the backend with `/api/meta`, allowed hosts and the error shape.
4. Build the frontend: theme, fonts, slim menu, five empty sections, `NotFound`, and `client.ts`. Set TanStack Query to work whether or not the browser thinks it's online (risk 3).
5. Set up pytest, Vitest and Playwright with one real test each, and write `e2e/fixtures.ts`.

Covers R1, R2, R5.

**Done when** `npm run dev` prints the address, the menu matches the mockup, `npm test` runs all three kinds of test, and an error added to the console on purpose makes an end-to-end test fail.

### Phase 2: Data and rules

1. Write `db.py`, including the write lock (risk 2) and the safe first start (risk 5).
2. Write `rules.py` and `shared/expected-revenue.json`.
3. Write `schemas.py` and the four routes, with organizations first, then contacts, deals and activities.
4. Write the move.
5. Write `dashboard.py`.
6. Write `seed.py`. Take each sample deal through `change_stage()` with past dates, so that its history can't contradict the rules. Reset and empty say what will be lost and need `yes`, unless they're given `--yes`. With nobody at the keyboard and no `--yes`, they change nothing. Each happens in one transaction, so they're safe while the app is running.
7. Write `limits.py`, and time the lists and the dashboard at those sizes.

Covers R3, R4, R15, and the backend's side of R14, R16, R18 to R21, R23, R24, R27 to R29 and R33.

**Done when** every address in the spec has tests, a new database fills itself, `--empty` stays empty after a restart, and each list and the dashboard answer in under 200 ms at the sizes in R8.

### Phase 3: Tables and forms

1. Write `money.ts`, `dates.ts` and `queries.ts`.
2. Build `DataTable`, `FormDialog`, `DeleteDialog` and `ScreenState` on Organizations, and finish that section completely.
3. Build Contacts, adding the status filter and the message for a contact who can't be moved.
4. Build `RecordPicker` and Deals. Changing the stage in the form shows the new probability and close date before saving.

`RecordPicker` always offers to add a name that isn't listed. If a contact with that name is somewhere else, it says so first: "Dana Reyes is at Coastline Outfitters. To choose them, change their organization first." It can still be added, because two people can share a name (R15).

Covers R6, R7, R9 to R16, R18, R19, R33.

**Done when** all three tables can add, find, sort, edit and delete, each change is still there after a refresh, and every message in the spec has been seen in Chrome.

### Phase 4: Record pages and activities

1. Build the organization, contact and deal pages, with their linked records and Edit and Delete.
2. Build `Timeline` and `ActivityForm`, with follow-ups marked done and not done.
3. Add the stage control to the deal page.

Covers R13, R17, R20, R21, R26 to R28.

**Done when** a call logged on a deal shows on the deal's page and its main contact's page, and a stage changed on the deal's page adds its entry and new close date.

### Phase 5: Pipeline

1. Build a plain board with working drag and drop, on a database filled by `limits.py`, before any styling. Check that it's smooth.
2. Add the instant update, the undo and the one-at-a-time saving.
3. Add moving by keyboard: Space picks up and drops, arrow keys move within and between columns, Escape cancels, Enter opens the deal.
4. Add the figures, the 90-day limit and Add deal.
5. Style it to the mockup.

Covers R13, R19 to R25.

**Done when** a card dropped anywhere is still there after a refresh, the figures change as it lands, and everything the mouse can do works from the keyboard.

### Phase 6: Dashboard

1. Build the band and key figures. Each stage is as wide as its share of the value, but at least 112 pixels. With no open deals, all are the same width.
2. Build Follow-ups, Late deals and Recent activity.
3. Build the line and bar charts, with their months lined up, then the funnel as a small drawing of our own, as in the mockup.
4. Build every empty state.

Covers R29 to R32.

**Done when** it matches the mockup at 1440 × 900, R30 holds at 1280 × 720, and it looks right with sample data, no data and a full-size database.

### Phase 7: Finish

1. Finish the start, offline and speed tests.
2. Go through every screen at 1280 and 1440, with sample data, no data and a full-size database, and fix what's wrong.
3. Write `docs/STATUS.md`: installing Node.js and uv, starting, stopping, resetting, starting with your own data and running the tests. Say plainly that both seed commands erase everything once you type `yes`.
4. Copy the project's files into a new temporary folder, without `node_modules`, `.venv` or `data`, and follow those instructions exactly. Start it a second time with the network blocked.

Covers R1, R2, R8, R30 and every success criterion.

**Done when** the fresh copy starts and `npm test` passes in it, and each line under [By hand](#by-hand) has been checked.

## Risks

The most damaging come first. "Checked" means it was tried out while writing this plan.

1. **Tests erase real data.** Playwright reads its settings again in every worker (checked: 3 processes for 2 workers), so a path chosen there could differ between the app and the reset. Each worker's fixture makes its own temporary folder and gives that path to both. Test code never reads `ACCOUNTABLE_DB`, and `conftest.py` sets its own. *Phase 1.*
2. **Two quick moves overwrite each other.** With SQLite's usual settings, two moves at the same moment lost 60 of 120 (checked). When each transaction starts with `BEGIN IMMEDIATE`, none were lost (checked). `db.py` does this for every transaction, and the browser also sends moves one at a time. *Phases 2 and 5.*
3. **Losing Wi-Fi stops the app saving.** TanStack Query pauses when the browser says it's offline, though our backend is on the same computer (checked: `networkMode` is `online` by default). Set it to `always` for loading and saving. *Phase 1.*
4. **Dragging is slow or awkward.** It's the hardest screen, so phase 5 proves it before any styling. Each column accepts drops over its full height, including when it's empty. Cards only redraw when their own deal changes. If 500 open deals still aren't smooth, stop and show the owner the measurements.
5. **An interrupted first start leaves an empty app for good.** Later starts would find a database and not fill it. A new one is built as `accountable.db.new` and renamed when complete. Any leftover `.new` file is deleted first. *Phase 2.*
6. **The board and the dashboard differ by a dollar.** $1,010 at 5% rounds to $50 in Python and $51 in JavaScript (checked). Both add up value × probability in whole numbers, then divide by 100 once and round halves up. Both test suites read the same examples. *Phases 2 and 5.*
7. **Enter picks up a card instead of opening it.** dnd-kit uses both Space and Enter by default (checked). Set it to Space only. A mouse drag starts after 6 pixels, so that a click still opens the deal. *Phase 5.*
8. **Tests that expect a failure trip the console check.** Chrome logs every failed request as an error (checked). A test that causes one on purpose names it, and anything else still fails. *Phase 1.*
9. **Dates move by a day.** SQLite doesn't store a time zone, so the backend adds the `Z` itself. The browser reads plain dates as local ones, never as UTC. "Today" always comes from `/api/meta`, which is loaded again when the window is returned to, so that a page left open overnight catches up. *Phases 2 and 3.*
10. **The libraries are newer than what a coding agent remembers.** TanStack Table 9 is very different from version 8: for example `useTable`, `tableFeatures` and `createSortedRowModel`. Read `node_modules/@tanstack/react-table/skills/` first, and keep the library inside `DataTable`. Its third click on a heading clears the sort by default, so set `enableSortingRemoval` to false. Its blanks-last setting only sees `undefined` (both checked), so turn empty values into that. *Phase 3.*
11. **The first start fails for someone non-technical.** Setup says exactly what's missing and where to get it. With nothing to install, `uv sync --frozen` needs no network (checked). Windows can't start `npm` directly from a script, so setup runs it through Node.js, using the path npm provides. Only Linux can be tested here, and `docs/STATUS.md` says so. *Phases 1 and 7.*
12. **Escape closes too much.** The searchable list opens inside the form's dialog. Escape has to close the list first and the form second, and the form still asks about unsaved changes. *Phase 3.*
13. **Sample data goes wrong on some days.** On the 1st of a month, a win "this month" can only be today. Tests create it on Jan 1, Feb 29, Mar 1, the 31st and an ordinary day. *Phase 2.*
14. **Real figures break the layout.** The mockup was tuned to its own. Try a $12,500,000 deal, a very long name, a stage with no deals and an empty list. *Phases 5 to 7.*
15. **`npm run seed` erases real customers.** It names the file, gives the number of records that will go and needs `yes` typed in full. Only the tests use `--yes`, and `docs/STATUS.md` doesn't mention it. *Phase 2.*

## Proof

`npm test` runs everything here except [By hand](#by-hand), and fails if anything fails.

### Backend unit tests

In `backend/tests/`. Each test has its own temporary database and a fixed today.

| File | What it proves | Requirements |
|---|---|---|
| `test_rules.py` | Usual probabilities. Late means before today, so due today isn't late, and closed deals never are. The shared expected revenue examples, including halves | R13, R19 |
| `test_stages.py` | Every step of [Changing a deal's stage](#changing-a-deals-stage). A probability set by hand stays until the stage changes. Won and Lost stay at 100 and 0. Reopening restores the expected date and leaves the contact a customer. Adding at Won and at Lost. PATCH and move give the same result. A failure partway changes nothing | R19, R20, R21 |
| `test_move.py` | To the top, middle and end, into an empty column and within its own. Hidden older deals keep their order. A wrong `after_id` changes nothing. A new deal and a form stage change go to the top. Two moves at once are both kept | R24 |
| `test_records.py` | Add, edit and read each kind. Every check in R14, with a message for the right field. `https://` added, and `javascript:` addresses refused. Two records with one name. Counts and open value. 404 for a missing record | R3, R14, R15, R17 |
| `test_deal_links.py` | The contact has to belong to the organization when adding, when changing either and when editing an open deal. A closed deal can be edited after its contact has moved. New names are saved with the deal, or not at all if it fails. A new contact is a Lead there | R18 |
| `test_contact_moves.py` | Changing or removing the organization is refused with an open deal, and lists the deals. It's allowed with only closed ones, which keep the contact. A reopened deal keeps them until it's edited | R33 |
| `test_deleting.py` | Each row of R16's table. The numbers given beforehand match what's removed. A contact on any deal, even a closed one, can't be deleted | R16 |
| `test_activities.py` | Linked to exactly one contact or deal. No future times. Done and not done. Stage entries can't be edited or deleted. Newest first. A contact's timeline includes their deals' entries, and follows a change of main contact | R26, R27, R28 |
| `test_dashboard.py` | Every figure for a small set of deals with known answers. Month edges, a corrected close date, a month with nothing. Follow-ups and late deals in the right order. The 10 latest entries. No data at all | R29, R31, R32 |
| `test_funnel.py` | Open, won, lost from each stage, lost after being won, added as Lost, and closed more than 12 months ago | R29 |
| `test_seed.py` | Every line of the spec's Sample data, on the five days in risk 13. The same records each time. Only `example.com` and 555-01xx. Reset and `--empty`, also while the app is running. Both show the right counts and need `yes`: any other answer, or nobody at the keyboard, changes nothing. `--yes` skips the question | R4 |
| `test_db.py` | A new database fills itself, and an emptied one stays empty. An interrupted first start is repaired by the next. Links between tables are checked. Changes survive a restart | R3, R4 |
| `test_local_only.py` | Other host names are refused, and so is a request that isn't JSON | Spec section 6 |
| `test_speed.py` | Lists and dashboard under 200 ms at the sizes in R8 | R8 |

### Frontend unit tests

| File | What it proves | Requirements |
|---|---|---|
| `lib/money.test.ts` | `$12,500`, `$175K`, `$1.2M`, `$0` | Spec section 7 |
| `lib/dates.test.ts` | `Mar 14, 2027`, Today, Tomorrow, "1 day late", "3 days late". No shift in time zones either side of UTC | R13, R29 |
| `lib/board.test.ts` | The shared expected revenue examples. Column and board totals. The 90-day edge. `applyMove()` gives the same result as `test_stages.py` for each kind of move | R19, R20, R23, R25 |
| `api/client.test.ts` | Each error shape, and no reply. Loading and saving still work when the browser says it's offline | R2, R7 |
| `api/queries.test.tsx` | A failed move puts the card back. Three quick moves are sent in order, and the list is loaded again once | R25 |
| `components/DataTable.test.tsx` | Any part of any text column, ignoring case. Two-way sorting with no third state. Blanks last both ways. Stage and status in their own order. 50 a page, and the number of matches | R10, R11 |
| `components/FormDialog.test.tsx` | Closing with changes asks first, and without them doesn't. A failed save keeps what was typed | R7, R14 |
| `components/ScreenState.test.tsx` | Loading, empty with its button, failed with its retry | R6 |
| `forms/DealForm.test.tsx` | Only the organization's contacts are listed. Changing the organization clears the contact. The message for a name found elsewhere. A new stage shows its probability and date. Escape closes the list before the form | R14, R18, R19 |
| `components/Timeline.test.tsx` | Each entry's parts and follow-up state. No Edit or Delete on a stage entry | R27, R28 |
| `scripts/setup.test.mjs` | Missing or old Node.js, missing uv, when it installs and when it doesn't | R1 |

### End-to-end tests

Each worker has its own database, backend and built copy of the frontend, so the files can run side by side. The database is reset before each file, with `--yes`. Every test fails on an unexpected console error or a request that leaves the computer.

**`start.spec.ts`**, which runs the real `npm run dev`
- It prints the address, and all five sections show sample data (R1, R4)
- A taken port stops it with a clear message (R1)
- Changes, including a card's place, are still there after a restart (R3)
- Each section and record opens from its own address, and Back works (R5)
- A deleted record's address says it no longer exists (R5)
- Stopping the backend shows the failed state, and Retry works once it's back (R6)

**`records.spec.ts`**
- For organizations, contacts and deals: add, find, sort, edit and delete, and see each change after a refresh (R3, R9 to R11)
- Contacts filter by status, with the right counts, together with search (R12)
- A late deal has its label in the table and on its page (R13)
- Wrong entries are explained beside the field (R14)
- Each delete message matches what happens, and says how much won revenue goes (R16)
- A main contact can't be deleted until their deal has another one (R16)
- Each record's page shows its linked records, and adding from an organization fills it in (R17)
- Add a deal with a new organization and a new contact, then find both in their tables (R18)
- Dana wins a deal, moves to another organization, and the old deal still shows Dana (R33)
- A contact on an open deal can't be moved until it has another main contact (R33)

**`pipeline.spec.ts`**
- Six columns, with every part of a card and the Late label (R13, R22)
- Drag to another column, and the deals list shows the new stage and probability (R20, R24)
- Drop at the top, middle and end, within a column and into an empty one, then refresh (R24)
- Totals change before a deliberately slow save finishes (R25)
- A failed save puts the card back and says why (R25)
- Drag to Won: the close date is today, the contact is a customer and a message says so. Drag back: the expected date returns (R20, R21)
- Deals closed over 90 days ago aren't on the board, but are in the table (R23)
- Add a deal in a column, and it's at the top at that stage (R24, R25)
- Move a card by keyboard within and between columns, and open one with Enter (R24)
- Move a card and mark a follow-up done with the browser offline (R2)

**`activities.spec.ts`**
- Log a note, call and email on a contact and a deal, newest first (R26, R28)
- Edit and delete one. A stage entry has neither (R27)
- Mark a follow-up done, and not done again (R27)
- A deal's entries show on its main contact's page, with the deal's name (R28)
- Change the stage on the deal's page, and see the entry (R17, R20)

**`dashboard.spec.ts`**
- The figures match the pipeline's totals and the deals table (R29)
- Win a deal, and this month's figures, the charts and the funnel change (R29, R31)
- Log a follow-up and it's listed. Mark it done and it goes at once (R29, R31)
- At 1280 × 720 without scrolling: both counts, and three of each list (R30)
- Pointing at a chart shows exact figures (R32)
- With no data, every section invites the first record, and the dashboard says "Nothing overdue" and "No late deals" (R6, R30)

**`quality.spec.ts`**
- No screen scrolls sideways at 1280 or 1440, except the board itself (spec section 7)
- Every control can be reached with Tab, and shows that it's selected (spec section 7)
- Nothing moves when the computer is set to reduce motion (spec section 7)
- At the sizes in R8, each screen shows its data within 1 second, and search keeps up with typing. Runs alone, and takes the middle of 5 readings (R8)

### By hand

- Every screen beside the mockup, at 1280 and 1440 (criterion 7).
- The owner opens the dashboard and says, within 10 seconds, what's overdue and which deals are late (criterion 8).
- The agent uses every section and every action in Chrome, as a salesperson would, and fixes what it finds. Then the owner does the same (criterion 9).
- The owner starts it from the instructions in `docs/STATUS.md` alone (criterion 1).
