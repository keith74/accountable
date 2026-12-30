import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { answer, deletion, refuse, render } from "../test/render";
import { DeleteDialog, describeDeletion } from "./DeleteDialog";

const DANA = { id: 1, name: "Dana Reyes" };
const gone = () => new Response(null, { status: 204 });

test.each([
  [
    "organizations",
    { deals: 2, activities: 3, contacts: 1 },
    "Its 2 deals and their 3 activities will be deleted. Its 1 contact will stay, with no organization.",
  ],
  ["organizations", { deals: 1 }, "Its 1 deal will be deleted."],
  ["organizations", {}, "It has no contacts or deals."],
  [
    "contacts",
    { activities: 1 },
    "The 1 activity logged on them will be deleted too.",
  ],
  ["contacts", {}, "They have no activities."],
  [
    "deals",
    { activities: 4, won_revenue: 8000 },
    "Its 4 activities will be deleted too. $8,000 of won revenue will disappear from the dashboard.",
  ],
  ["deals", {}, "It has no activities."],
] as const)("deleting from %s with %o linked", (kind, linked, words) => {
  expect(describeDeletion(kind, { ...deletion, ...linked })).toBe(
    `${words} This can't be undone.`,
  );
});

test("a main contact can't be deleted, and the deals are listed", async () => {
  answer({
    "GET /contacts/1/deletion": {
      ...deletion,
      blocking_deals: [{ id: 7, name: "Taproom refit" }],
    },
  });
  render(<DeleteDialog kind="contacts" record={DANA} onClose={() => {}} />);
  await screen.findByRole("alertdialog", {
    name: "Dana Reyes can't be deleted yet",
  });
  expect(screen.getByRole("link", { name: /Taproom refit/ })).toHaveAttribute(
    "href",
    "/deals/7",
  );
  expect(
    screen.queryByRole("button", { name: "Delete" }),
  ).not.toBeInTheDocument();
});

test("deleting stays off until what's linked is known, and can be retried", async () => {
  let works = false;
  answer({
    "GET /contacts/1/deletion": () => (works ? deletion : refuse(500, "No.")),
    "DELETE /contacts/1": gone,
  });
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  render(
    <DeleteDialog
      kind="contacts"
      record={DANA}
      onClose={onClose}
      onDeleted={onDeleted}
    />,
  );
  expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  expect(await screen.findByRole("alert")).toHaveTextContent("No.");
  works = true;
  await userEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByText(/They have no activities/);
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
  expect(onClose).toHaveBeenCalledOnce();
});

test("a deletion that fails says why, and stays open", async () => {
  answer({
    "GET /contacts/1/deletion": deletion,
    "DELETE /contacts/1": () => refuse(500, "Something went wrong."),
  });
  const onClose = vi.fn();
  render(<DeleteDialog kind="contacts" record={DANA} onClose={onClose} />);
  await screen.findByText(/They have no activities/);
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Something went wrong.",
  );
  expect(onClose).not.toHaveBeenCalled();
});
