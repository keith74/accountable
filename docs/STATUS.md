# Status

The first change, the MVP, is built. Its intent and plan are in `docs/changes/mvp/`.

- **Plan:** done. The intent is agreed.
- **Design:** done. The look follows mockup B in `docs/mockups/`.
- **Build:** all seven phases of the plan are built, and every test passes.
- **Review:** done against `main`. The one Important finding is fixed: giving a completed follow-up a new date opens it again. Three nits are still open: Add deal shows nothing if the contacts can't load, the revenue chart's axis rounds small amounts to whole thousands, and changing the Contacts status filter doesn't go back to page 1.
- **Left to do:** the owner's own checks, under [By hand](changes/mvp/plan.md#by-hand) in the plan.
- **Docs:** reorganized for future changes. `docs/spec.md` now describes the whole product as it stands today, and each change has its own folder in `docs/changes/`.

- **Checks:** `npm run check` checks the formatting, lint, complexity, types, secrets, tests and unit test coverage. Everything it found is fixed.
- **Hooks:** each commit is formatted and checked first. Claude Code checks its work at the end of each turn, and can't edit `.env`.
- **CI:** GitHub runs `npm run check` on every push to any branch, set up in `.github/workflows/ci.yml`. It hasn't run on GitHub yet.

It has only been tested on Linux with Google Chrome.

## Using Accountable

### Before the first time

You need two free programs. You only install them once.

1. **Node.js**, version 24.15 or newer. Download it from https://nodejs.org and run the installer.
2. **uv**. Follow the one-line instruction for your computer at https://docs.astral.sh/uv/getting-started/installation/

Then close the terminal and open a new one, so that it can find them.

### Start it

1. Open a terminal in Accountable's folder.
2. Type `npm run dev` and press Enter.
3. Wait for "Accountable is running". Then open http://localhost:5173 in your browser.

The first start needs the internet, and takes a few minutes while it downloads what it needs. After that it starts in seconds and works offline.

Leave the terminal open while you use Accountable.

### Stop it

Press Ctrl+C in the terminal. Your changes are already saved, and they're there next time.

### Start with your own data

Accountable starts with made-up sample data, so that you can try everything. When you're ready for your own:

1. Type `npm run seed -- --empty` and press Enter.
2. It says what will be erased, and asks you to type `yes`.
3. Refresh the browser. Everything is empty, ready for your first deal.

**This erases everything in Accountable, including anything you added. It can't be undone.**

### Go back to the sample data

Type `npm run seed` and press Enter, then `yes` when it asks. Refresh the browser.

**This also erases everything in Accountable, including anything you added. It can't be undone.**

### Keep a copy of your data

Everything is in one file, `data/accountable.db`. Stop Accountable, then copy that file somewhere safe. To go back to the copy, stop Accountable and put the file back.

### If something goes wrong

- **"Port 5173 is already in use":** Accountable is probably running already. Try http://localhost:5173 in your browser. If it isn't there, close the other terminal windows and try again.
- **"This didn't load":** check that the terminal is still open and Accountable is still running, then press Retry.

## For developers

- `npm run check` runs every check and every test. Run it before calling work finished. It needs [gitleaks](https://github.com/gitleaks/gitleaks#installing) as well as Google Chrome.
- `npm run check:quick` runs all but the browser tests.
- `npm run format` fixes the formatting.
- `npm test` runs every test: types, backend, frontend, then the browser tests. The browser tests need Google Chrome.
- `npm test -- unit` runs all but the browser tests.
- `npm test -- e2e pipeline` runs one file of browser tests.
- Tests use their own ports and temporary databases, so they never touch `data/accountable.db`. They can run while the app is open.
- `ACCOUNTABLE_DB`, `ACCOUNTABLE_WEB_PORT` and `ACCOUNTABLE_API_PORT` change where the app keeps its data and which ports it uses.
- The backend doesn't reload by itself. Restart `npm run dev` after changing it.
- There's no way yet to change the database's tables without losing data. Add one before the first change to them after real use.
