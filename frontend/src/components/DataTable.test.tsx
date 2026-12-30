import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { render } from "../test/render";
import { type Column, DataTable } from "./DataTable";

type Row = {
  id: number;
  name: string;
  town: string | null;
  stage: string;
  value: number;
};

const COLUMNS: Column<Row>[] = [
  { name: "Name", value: (row) => row.name },
  { name: "Town", value: (row) => row.town },
  {
    name: "Stage",
    value: (row) => row.stage,
    order: ["New", "Qualified", "Won"],
  },
  { name: "Value", value: (row) => row.value, search: false },
];

const ROWS: Row[] = [
  // The first row has no town, which mustn't stop that column from being searched
  { id: 1, name: "banana", town: null, stage: "Won", value: 900 },
  { id: 2, name: "Apple", town: "York", stage: "Qualified", value: 1000 },
  { id: 3, name: "cherry", town: "", stage: "New", value: 50 },
  { id: 4, name: "Date", town: "aberdeen", stage: "Qualified", value: 7 },
];

const show = (rows = ROWS, more = {}) =>
  render(
    <DataTable
      noun="fruit"
      rows={rows}
      columns={COLUMNS}
      sortedBy="Name"
      onEdit={() => {}}
      onDelete={() => {}}
      {...more}
    />,
  );
const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]!.textContent);
const heading = (name: string) => screen.getByRole("button", { name });
const search = (text: string) =>
  userEvent.type(screen.getByRole("searchbox"), text);

test("starts sorted, ignoring case, and says which column and direction", () => {
  show();
  expect(names()).toEqual(["Apple", "banana", "cherry", "Date"]);
  expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
  expect(
    screen.getByRole("columnheader", { name: "Town" }),
  ).not.toHaveAttribute("aria-sort");
});

test("a heading sorts, then reverses, and never stops sorting", async () => {
  show();
  for (const expected of [
    ["Date", "cherry", "banana", "Apple"],
    ["Apple", "banana", "cherry", "Date"],
    ["Date", "cherry", "banana", "Apple"],
  ]) {
    await userEvent.click(heading("Name"));
    expect(names()).toEqual(expected);
  }
});

test("numbers sort as numbers, starting with the smallest", async () => {
  show();
  await userEvent.click(heading("Value"));
  expect(names()).toEqual(["Date", "cherry", "banana", "Apple"]);
});

test("blanks come last in both directions", async () => {
  show();
  await userEvent.click(heading("Town"));
  expect(names()).toEqual(["Date", "Apple", "banana", "cherry"]);
  await userEvent.click(heading("Town"));
  expect(names()).toEqual(["Apple", "Date", "banana", "cherry"]);
});

test("stages sort in their own order", async () => {
  show();
  await userEvent.click(heading("Stage"));
  expect(names()).toEqual(["cherry", "Apple", "Date", "banana"]);
});

test("search finds any part of any text column, ignoring case", async () => {
  show();
  await search("ERD");
  expect(names()).toEqual(["Date"]);
  await userEvent.clear(screen.getByRole("searchbox"));
  await search("qual");
  expect(names()).toEqual(["Apple", "Date"]);
  expect(screen.getByRole("status")).toHaveTextContent("2 fruits");
  await userEvent.clear(screen.getByRole("searchbox"));
  await search("1000");
  expect(screen.getByText("Nothing matches")).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("0 fruits");
});

test("50 rows a page, and a search or a sort goes back to the first one", async () => {
  const many = Array.from({ length: 120 }, (_, i) => ({
    id: i + 1,
    name: `Row ${i + 1}`,
    town: "Hull",
    stage: "New",
    value: i,
  }));
  show(many);
  expect(names()).toHaveLength(50);
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(names()).toHaveLength(20);
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  await search("Row 11");
  expect(names()).toHaveLength(11);
  await userEvent.clear(screen.getByRole("searchbox"));
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  await userEvent.click(heading("Name"));
  expect(names()[0]).toBe("Row 120");
});

test("edit and delete give the row", async () => {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  show(ROWS, { onEdit, onDelete });
  await userEvent.click(screen.getByRole("button", { name: "Edit cherry" }));
  await userEvent.click(screen.getByRole("button", { name: "Delete Date" }));
  expect(onEdit).toHaveBeenCalledWith(ROWS[2]);
  expect(onDelete).toHaveBeenCalledWith(ROWS[3]);
});
