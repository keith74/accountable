import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import type { Deal } from "../api/queries";
import { STAGES } from "../lib/stages";
import { deal, render, TODAY } from "../test/render";
import { Board } from "./Board";

const DEALS = [
  deal(1, { name: "Shelves" }),
  deal(2, { name: "Counter", position: 1 }),
  deal(3, { name: "Signs", stage: "Qualified", value: 5000 }),
];
const onMove = vi.fn();
const onAdd = vi.fn();
const onOpen = vi.fn();

const COLUMN = 200;
const CARD = 100;

/** Stands in for the layout, which jsdom doesn't have: columns side by side, and the cards in each one under each other. */
function place(this: Element) {
  const box = (x: number, y: number, height: number) =>
    new DOMRect(x, y, COLUMN - 10, height);
  const list = this.closest("ul");
  const stage = STAGES.findIndex(
    (name) => list?.getAttribute("aria-label") === `${name} deals`,
  );
  if (!list || stage < 0) return box(0, 0, 0);
  if (list === this) return box(stage * COLUMN, 0, 600);
  const cards = [...list.querySelectorAll("[data-card]")];
  return box(stage * COLUMN, cards.indexOf(this) * CARD, CARD - 10);
}

beforeEach(() => {
  for (const each of [onMove, onAdd, onOpen]) each.mockReset();
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    place,
  );
});

const show = (deals: Deal[] = DEALS) =>
  render(
    <Board
      deals={deals}
      today={TODAY}
      onMove={onMove}
      onAdd={onAdd}
      onOpen={onOpen}
    />,
  );
const column = (stage: string) =>
  within(screen.getByRole("list", { name: `${stage} deals` }));
const names = (stage: string) =>
  column(stage)
    .queryAllByRole("heading")
    .map((heading) => heading.textContent);
const card = (name: string) =>
  screen
    .getAllByRole("link")
    .find((link) => within(link).queryByRole("heading", { name }))!;
/** Presses each key, and waits for the board to settle as it does between a person's presses. */
async function press(...keys: string[]) {
  for (const key of keys) {
    await userEvent.keyboard(key);
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
}

test("each column has its cards in order, and its figures", () => {
  show();
  expect(names("New")).toEqual(["Shelves", "Counter"]);
  expect(names("Qualified")).toEqual(["Signs"]);
  expect(screen.getByRole("region", { name: "New" })).toHaveTextContent(
    "$2,000Expected $2002 deals",
  );
});

test("deals that closed long ago aren't on the board", () => {
  show([
    deal(1, { name: "Recent", stage: "Won", close_date: "2027-03-01" }),
    deal(2, { name: "Old", stage: "Won", close_date: "2026-03-01" }),
  ]);
  expect(names("Won")).toEqual(["Recent"]);
});

test("a click or Enter opens a deal, and a column's button adds one there", async () => {
  show();
  await userEvent.click(card("Signs"));
  expect(onOpen).toHaveBeenLastCalledWith(3);
  card("Shelves").focus();
  await userEvent.keyboard("{Enter}");
  expect(onOpen).toHaveBeenLastCalledWith(1);
  await userEvent.click(
    screen.getByRole("button", { name: "Add a deal at Proposal" }),
  );
  expect(onAdd).toHaveBeenCalledWith("Proposal");
});

test("the keyboard moves a card down its column", async () => {
  show();
  card("Shelves").focus();
  await press(" ", "{ArrowDown}", " ");
  expect(onMove).toHaveBeenCalledExactlyOnceWith({
    id: 1,
    stage: "New",
    after_id: 2,
  });
});

test("the keyboard moves a card to the next column, and into an empty one", async () => {
  show();
  card("Shelves").focus();
  await press(" ", "{ArrowRight}", "{ArrowRight}");
  await waitFor(() => expect(names("Proposal")).toEqual(["Shelves"]));
  await press(" ");
  expect(onMove).toHaveBeenCalledExactlyOnceWith({
    id: 1,
    stage: "Proposal",
    after_id: null,
  });
});

test("Escape puts the card back, and says so to a screen reader", async () => {
  show();
  card("Shelves").focus();
  await press(" ", "{ArrowRight}");
  await waitFor(() => expect(names("New")).toEqual(["Counter"]));
  await press("{Escape}");
  expect(names("New")).toEqual(["Shelves", "Counter"]);
  expect(onMove).not.toHaveBeenCalled();
  expect(screen.getByText("Canceled. Shelves went back.")).toBeInTheDocument();
});
