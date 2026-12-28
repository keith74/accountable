# Spec: the Accountable MVP

This spec says what the MVP in `docs/intent.md` does and how it's designed. The technology is in `docs/TECH_STACK.md`, and the look follows the brand skill.

## Concerns

None are waiting for a decision.

### Decided

1. **Starting with your own data:** `npm run seed -- --empty` clears everything and leaves the app empty. Like `npm run seed`, it asks you to type `yes` first. (R4)
2. **What a follow-up says:** an activity keeps its one description, and the form suggests including the next step. (R26)
3. **Adding a deal for a new customer:** the deal form can add the organization and the main contact on the spot. (R18)
4. **Won and Lost columns:** they show only deals closed in the last 90 days. Older ones stay in the Deals table. (R23)
5. **A deal's main contact belongs to the deal's organization.** Someone who has changed jobs is moved to their new organization first, and can then be chosen for its deals. They can't be moved while they're the main contact on an open deal at the old one. Closed deals keep them, as a record of who the deal was with. (R18, R33)
6. **A contact's timeline** includes the activities on the deals where they're the main contact. (R28)
7. **Undoing a win:** moving the deal back restores its expected close date. The contact stays a customer until changed by hand. (R20, R21)
8. **Usual probabilities:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. (R19)

### Good to know

- **The first start needs the internet.** Node.js and uv must be installed, and the first `npm run dev` downloads the app's libraries. After that it works offline. This is the hardest part of success criterion 1 for someone non-technical, so `docs/STATUS.md` needs clear steps for it.
- **The sample data ages.** Its dates are set around the day it's created, so a month later most follow-ups are overdue. Resetting refreshes the dates, and erases any changes.
- **The brand has five colors and there are six stages.** The four open stages take the first four brand colors in order. Won is Midnight and Lost is gray. Raspberry is used only for things that are late, overdue or destructive, so it always means "look here". (Section 7)
- **White text on Cerulean and Raspberry is hard to read when small.** The contrast is 4.0:1 and 3.6:1, and the usual minimum for small text is 4.5:1. Small text uses darker shades of both. (Section 7)

## 1. Definitions

These words mean the same thing on every screen and in the code.

| Term | Meaning |
|---|---|
| Open deal | Its stage is New, Qualified, Proposal or Negotiation |
| Closed deal | Its stage is Won or Lost |
| Close date | The expected close date for an open deal, the date it closed for a closed one |
| Late deal | An open deal whose expected close date is before today |
| Expected revenue | Value × probability of close, added up over the deals, then rounded to a whole dollar with halves rounded up |
| Open follow-up | An activity with a follow-up date that isn't marked done |
| Overdue | An open follow-up dated before today. One dated today is "Due today", not overdue |
| Today | The date on the computer running Accountable |

## 2. Requirements: the whole app

- **R1.** `npm run dev` starts everything, including installing what's missing. It prints the address to open. The dashboard is the landing page.
- **R2.** The app works with no internet connection once installed. Fonts and icons are part of the app. Losing Wi-Fi doesn't stop it loading or saving.
- **R3.** Every change is saved as it's made, and survives a refresh and a restart.
- **R4.** A new database is filled with sample data. If that first start is interrupted, the next one does it again from the beginning. `npm run seed` resets to the sample data, and `npm run seed -- --empty` leaves the app empty. Both erase what's there, so they first say how many organizations, contacts, deals and activities will go, and wait for you to type `yes`. Any other answer changes nothing. Adding `--yes` skips the question, for the tests. `docs/STATUS.md` explains this.
- **R5.** The menu shows Dashboard, Organizations, Contacts, Deals and Pipeline, with the current section marked. Each screen and each record has its own web address, and the browser's Back button works.
- **R6.** Every screen handles four states: loading, empty (what goes here, with a button to add the first one), failed (what went wrong, with a way to retry) and normal.
- **R7.** If a save fails, the app says so and keeps what was typed.
- **R8.** With 500 organizations, 1,000 contacts, 500 deals and 5,000 activities, each screen shows its data within 1 second on an ordinary laptop, and typing in a search box doesn't lag.

## 3. Requirements: tables and records

### Tables

- **R9.** Organizations, Contacts and Deals each have a table with a search box, an Add button, and Edit and Delete on each row. Clicking a record's name opens its page.
- **R10.** Clicking a column heading sorts by it, and clicking again reverses the order. An arrow shows which column and direction. Stage and status sort in their natural order, not alphabetically. Blanks always come last.
- **R11.** Search ignores case, filters as you type, and matches any part of the text columns. The table shows how many records match. Tables show 50 rows a page.

| Table | Columns | Starts sorted by |
|---|---|---|
| Organizations | Name, industry, website, contacts (count), open deals (count), open value | Name |
| Contacts | Name, organization, job title, email, phone, status | Name |
| Deals | Name, organization, main contact, stage, value, probability, close date | Close date, earliest first |

- **R12.** Contacts can be filtered by All, Lead, Qualified or Customer, each with its count. The filter and the search work together.
- **R13.** A late deal's close date has a Late label in the table, on its card and on its page.

### Adding and editing

- **R14.** Adding and editing use the same form, in a dialog over the current screen. Mistakes are explained beside the field. Closing a form with unsaved changes asks first.

| Record | Required | Optional | Checks |
|---|---|---|---|
| Organization | Name | Website, industry, notes | Website is a web address; `https://` is added if missing |
| Contact | Name, status (starts as Lead) | Email, phone, job title, organization | Email looks like an email address |
| Deal | Name, organization, main contact, stage (starts as New), value, probability, close date | None | Value is whole US dollars, 0 or more. Probability is a whole number from 0 to 100. A closed deal's close date isn't in the future |
| Activity | Type, description, date and time (starts as now) | Follow-up date | The date and time aren't in the future |

- **R15.** Two records can have the same name.

### Moving a contact to another organization

- **R33.** A contact's organization can't be changed or removed while they're the main contact on an open deal. The form lists those deals, with a link to each, so they can be given another main contact first. Closed deals don't prevent it, and keep the contact. If one of those deals is reopened, it keeps the contact until it's next edited, when the form asks for one from the deal's organization.

### Deleting

- **R16.** Deleting always asks first, names the record, and gives the number of linked records affected. If won deals would go, it says how much won revenue will disappear from the dashboard.

| Deleting | What happens |
|---|---|
| An organization | Its deals and their activities are deleted. Its contacts stay, with no organization |
| A contact who is the main contact on any deal, open or closed | Not allowed. The dialog lists those deals, with a link to each, so they can be given another main contact |
| Any other contact | The contact and the activities logged on them are deleted |
| A deal | The deal and its activities are deleted |
| An activity | Only that activity is deleted |

### Record pages

- **R17.** Each record has a page with its details, and Edit and Delete buttons.
  - **Organization:** its contacts and its deals, with buttons to add either one, already filled in with this organization.
  - **Contact:** their organization, the deals they're the main contact on, and their timeline.
  - **Deal:** its organization, its main contact and its timeline. The stage can be changed here too.

## 4. Requirements: deals and the pipeline

- **R18.** In the deal form, the organization and main contact are searchable lists. The organization is chosen first, and only its contacts can be the main contact. Changing the organization clears the main contact. If a name isn't there, the form offers to add it. A contact added this way is a Lead at the chosen organization. New names are saved only when the deal is saved. If the name typed matches a contact somewhere else, the form says where they are and that their organization has to be changed first, so that nobody is added twice by accident.
- **R19.** Each stage has a usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. A deal takes it when it enters the stage. An open deal's probability can then be changed by hand, and stays until the stage changes. Won and Lost are fixed at 100% and 0%.
- **R20.** The same things happen however a deal changes stage, whether by dragging, on its page or in the form:
  - Its probability becomes the new stage's usual one.
  - Entering Won or Lost sets its close date to today. The date can be corrected afterwards.
  - Going back to an open stage restores its expected close date.
  - An entry such as "Moved from Proposal to Negotiation" is added to its timeline.
- **R21.** When a deal enters Won, or is added as Won, its main contact becomes a customer, and a message says so if that's a change. Moving the deal out of Won doesn't undo it.
- **R22.** The pipeline has six columns: New, Qualified, Proposal, Negotiation, Won and Lost. A card shows the deal's name, organization, value, probability and close date, and a Late label if it's late. Clicking it opens the deal.
- **R23.** The Won and Lost columns show deals closed in the last 90 days, and say "Last 90 days". Their totals cover the cards shown.
- **R24.** A card can be dropped anywhere in any column, including an empty one, and stays there after a refresh. It can also be moved with the keyboard: Space picks it up and drops it, the arrow keys move it, and Enter opens the deal. A deal whose stage changes any other way goes to the top of its new column, and so does a new deal.
- **R25.** The top of the board shows the total value and expected revenue of the open deals. Each column shows its number of deals, total value and expected revenue. All of these change as soon as a card is dropped. If the save fails, the card goes back and a message says why. Each column has an Add button that opens the deal form at that stage.

## 5. Requirements: activities and the dashboard

### Activities

- **R26.** A note, call or email can be logged from a contact's or a deal's page. The description box suggests including the next step.
- **R27.** Each timeline entry shows its type, description, date and time, and any follow-up with its state: upcoming, due today, overdue or done. A follow-up can be marked done, or not done again, from the timeline. Notes, calls and emails can be edited and deleted. Stage changes can't, because they're the deal's history.
- **R28.** Timelines are newest first. A deal's shows its own entries. A contact's shows their own, and those on the deals where they're the main contact, each labeled with the deal.

### Dashboard

- **R29.** The dashboard shows:

| Part | What it shows |
|---|---|
| Key figures | Open pipeline value, expected revenue, revenue won this month, deals won this month |
| Follow-ups | Every open follow-up, earliest first, grouped as Overdue, Due today and Upcoming. Each shows its description, its contact or deal and how late or soon it is, and can be marked done |
| Late deals | Every late deal, the most days late first, with its organization, value and days late |
| Revenue won | Line chart by month, for this month and the 11 before it |
| Deals won | Bar chart of the number by month, for the same months |
| Open pipeline | Value and expected revenue for each open stage |
| Sales funnel | The value that reached each stage from New to Won, as described below |
| Recent activity | The 10 latest entries, including stage changes, each linking to its contact or deal |

- **R30.** At 1280 × 720, without scrolling, the owner can see how many follow-ups are overdue, how many deals are late, and at least the first three of each. Each says "Nothing overdue" or "No late deals" when that's so. Longer lists scroll within their panel.
- **R31.** The dashboard's figures are up to date each time it opens, and straight after a follow-up is marked done.
- **R32.** Pointing at a chart shows the exact figures. Months with nothing won show as zero.

**How the funnel counts.** It covers the open deals and the deals closed in the same 12 months as the charts. Each deal counts its value in New and in every stage up to the furthest it reached:

- An open deal has reached the stage it's in now.
- A won deal has reached every stage.
- A lost deal has reached the open stage it was in just before it was lost. If it was lost after being won, that's Negotiation. If it was added as Lost, that's New.

## 6. Design: how it's built

### Structure

- **Frontend:** a React app that gets everything from `/api`. During development Vite passes `/api` requests to the backend, so there's one address to open.
- **Backend:** a FastAPI app that owns every rule in this spec, including the stage rules, the deletions and the dashboard's figures. The frontend checks forms for quick feedback, and the backend checks everything again.
- **The one shared calculation:** the board adds up its own totals, so that they change instantly. The dashboard's come from the backend. Tests check that both give the same answer.
- **Local only:** both servers listen on `127.0.0.1`, so nobody else on the network can open the app.

Libraries, all well established:

| Need | Library |
|---|---|
| Pages and addresses | React Router |
| Loading and saving data | TanStack Query |
| Tables | TanStack Table |
| Drag and drop | dnd-kit |
| Charts | Recharts |
| Forms | React Hook Form, with Zod for the checks |
| Dialogs, menus and searchable lists | shadcn/ui, with Tailwind CSS |
| Dates | date-fns |
| Icons | Lucide |
| Fonts | Fontsource |

The browser loads each whole list, and searches, sorts and pages it there. That's fast enough at this size, and much simpler than doing it in the backend.

### Data

IDs are whole numbers. Dates are stored as plain dates. Times are stored in UTC and shown in the computer's time zone. Each table also has `created_at`.

| Table | Fields |
|---|---|
| `organizations` | `id`, `name`, `website`, `industry`, `notes` |
| `contacts` | `id`, `name`, `email`, `phone`, `job_title`, `organization_id` (optional), `status` |
| `deals` | `id`, `name`, `organization_id`, `contact_id`, `stage`, `value`, `probability`, `expected_close_date`, `closed_on`, `lost_from`, `position` |
| `activities` | `id`, `type`, `contact_id` or `deal_id`, `description`, `happened_at`, `follow_up_on`, `follow_up_done`, `from_stage`, `to_stage` |

- **`closed_on`** is empty while a deal is open. Keeping it apart from `expected_close_date` is what lets a reopened deal get its expected date back. Screens show one close date. A deal added as Won or Lost uses the same date for both.
- **`lost_from`** is the open stage a lost deal counts as having reached, for the funnel. It's empty for other deals.
- **`contact_id`** has to be a contact at `organization_id` when a deal is added, when either of them changes, and when an open deal is edited. The backend checks this, not the database, because closed deals can keep someone who has since moved.
- **`position`** is the deal's place in its column. Moving a card renumbers its column.
- **`activities`** link to exactly one contact or deal, and the database enforces it. A stage change is an activity of type `stage`, with `from_stage` and `to_stage`.
- SQLite checks links between tables only when told to, so the backend turns that on for every connection.
- The database is `data/accountable.db`, which git ignores. An environment variable can point to another file, which the tests use.
- The code uses nothing specific to SQLite in its tables or queries, because Supabase replaces it later.

### API

| Address | Methods | Notes |
|---|---|---|
| `/api/meta` | GET | Today's date, and the stages with their usual probabilities |
| `/api/organizations`, `/api/contacts`, `/api/deals` | GET, POST | GET returns the whole list, with the names and counts the tables show |
| `/api/organizations/{id}`, `/api/contacts/{id}`, `/api/deals/{id}` | GET, PATCH, DELETE | GET includes the linked records and the timeline |
| `/api/organizations/{id}/deletion`, and the same for contacts and deals | GET | What deleting would affect, for the dialog |
| `/api/deals/{id}/move` | POST | `stage` and `after_id`, the card directly above, or empty for the top |
| `/api/activities` | POST | |
| `/api/activities/{id}` | PATCH, DELETE | PATCH also marks a follow-up done |
| `/api/dashboard` | GET | Everything on the dashboard |

- Changes are made one at a time, so two quick moves can't overwrite each other. Each request succeeds completely or changes nothing. This matters most for a move, which touches the deal, its column, its timeline and its contact.
- Adding or editing a deal accepts a new organization's name and a new contact's name in place of their IDs.
- Errors: 404 if the record doesn't exist, 422 if a field is wrong (naming the field), and 409 for deleting a contact who is still a main contact, or moving one who is the main contact on an open deal (listing the deals).

### Today's date

The backend gets today's date from one function, which the tests can fix to a chosen day. It uses the computer's own time zone. That's right while the app runs on the owner's computer, and has to be looked at again when it's deployed to Render, whose servers use UTC.

### Sample data

About 25 organizations in 8 industries, 60 contacts, 45 deals and 150 activities. The records are the same every time, with dates counted from the day they're created, so that there are always:

- wins in at least 10 of the 12 months shown, including the current one, with amounts that make a believable line
- several lost deals, lost from different stages
- open deals at every stage closing over the next 3 months, 4 of them late
- 5 overdue follow-ups, 2 due today and 8 in the next two weeks

Companies and people are invented. Emails and websites use `example.com`, and phone numbers use the 555-01xx range, so none of them is real.

## 7. Design: look and feel

### Colors

| Use | Color |
|---|---|
| Page background | `#F0F4F5` |
| Panels and cards | White, rounded, no outline |
| Text | Midnight `#073B4C` |
| Quieter text | `#4A6B78` |
| Main button | Sea Green `#06D6A0` with Midnight text |

| Meaning | Fill | Small text on white |
|---|---|---|
| New | Sea Green `#06D6A0` | `#04795B` |
| Qualified | Marigold `#FFC145` | `#855600` |
| Proposal | Coral `#F78C6B` | `#A8432A` |
| Negotiation | Cerulean `#118AB2` | `#0D6E8F` |
| Won | Midnight `#073B4C` | `#073B4C` |
| Lost | Gray `#8FA3AB` | `#4A6B78` |
| Late, overdue, delete | Raspberry `#EF476F` | `#C4244D` |

- All the small text shades have a contrast of at least 4.8:1 on white and on the page background. They're also the background for small white text, such as on a Delete button.
- Color never carries the meaning alone. Stages, statuses and late items always have a word with them.
- Chart series follow the brand's order, starting with Sea Green. Bright colors are faint against white, so charts label their values or have a Midnight outline or point where it helps.
- A stage has the same color on every screen.

### Type

| Use | Font |
|---|---|
| Headings and body | Instrument Sans, 14px body, 28px page titles |
| Money, counts, dates and percentages | JetBrains Mono, so that figures line up |
| An occasional accent, such as an empty screen's message | Instrument Serif |

### Layout

- Designed for 1280 to 1920 pixels wide, light mode only. All six pipeline columns fit at 1440, and the board scrolls sideways when narrower.
- The menu is on the left. It's set apart by its background color, not by a line.
- There's no logo yet, so the menu shows the name "Accountable" in Instrument Sans.
- No borders on one edge of a panel, no line across the top of the page, and very little use of gradients.
- Movement is brief and has a purpose, such as a card settling into place. It's turned off if the computer is set to reduce motion.
- Everything can be reached with the keyboard, and it's clear which item is selected.

### Chosen mockup: B, Flow

The app follows `docs/mockups/b-flow.html`, with its screenshots `b-flow-dashboard.png` and `b-flow-pipeline.png`. Keith chose it over A (Daybook) and C (Color blocks) as the clearest and most visually appealing of the three.

What to keep from it:

- **The band.** The open stages lead the dashboard as one band, each as wide as its value, ending with what was won this month. Above each stage is its name and number of late deals, and below it is its expected revenue. The key figures sit in the same panel. This is the dashboard's Open pipeline part.
- **The same band as the board's headings,** with six equal widths, then each column's figures and its Add deal button.
- **Dashboard order:** the band, then follow-ups, late deals and recent activity side by side, then the charts and the funnel.
- **Won by month:** the line chart of revenue sits above the bar chart of deals, with their months lined up.
- **Cards** lead with the value, and show the probability as a ring.
- **The menu** is a slim white column, with each icon above its name.

What the mockup leaves for the build:

- A stage with little or no value still needs room in the band for its name and figures, so it has a minimum width.
- At 1280 wide, longer follow-up descriptions are cut off. Pointing at one, or reaching it with the keyboard, shows the full text.
- The mockup's names and figures are only examples. The real ones come from the sample data in section 6.

Where the mockup and the requirements differ, the requirements win.

### Words

- Plain and short: "Add deal", "Log activity", "Mark done". No jargon and no exclamation marks.
- Money always has its currency: `$12,500`, or `$1.2M` where space is tight, with the exact figure on pointing.
- Dates read `Mar 14, 2027`. Near dates also say "Today", "Tomorrow" or "3 days late".
- "Expected revenue" and "Probability" have a short explanation on pointing, because the owner isn't a CRM expert.
- A message says what happened and what to do next: "Dana Reyes is the main contact on 2 deals. Choose another main contact for them first."

## 8. How the success criteria are covered

| Criterion in `docs/intent.md` | Requirements |
|---|---|
| 1. Starts with one command, sample data everywhere | R1, R2, R4 |
| 2. Add, find, sort, edit, delete, kept after a restart | R3, R4, R9 to R11, R14 to R16 |
| 3. Filter contacts, linked records | R12, R17, R33 |
| 4. Pipeline | R13, R18 to R25 |
| 5. Timelines and follow-ups | R20, R26 to R29 |
| 6. Dashboard figures match the data | R20, R21, R29, R31 |
| 7. Looks professional, follows the brand | R29, R32, section 7 |
| 8. Overdue and late clear within 10 seconds | R13, R29, R30 |
| 9. Used end to end in a real browser | Done in the Test stage, against every requirement here |

## 9. Not in the MVP

Everything the intent leaves out: sign-in and several users, dark mode, phone layouts, AI, email or calendar connections, other currencies, more reports, tags and custom fields, changing the stages, and importing or exporting.
