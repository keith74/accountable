import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { answer, entry, render } from "../test/render";
import { ActivityForm } from "./ActivityForm";

const onClose = vi.fn();
let sent: ReturnType<typeof answer>;

beforeEach(() => {
  onClose.mockReset();
  sent = answer({
    "POST /activities": entry(1),
    "PATCH /activities/1": entry(1),
  });
});

const fill = async (label: RegExp, text: string) => {
  await userEvent.clear(screen.getByLabelText(label));
  await userEvent.type(screen.getByLabelText(label), text);
};
const submit = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

test("typing starts in the description", async () => {
  render(<ActivityForm about={{ contact_id: 1 }} onClose={onClose} />);
  await waitFor(() =>
    expect(screen.getByLabelText("Description")).toHaveFocus(),
  );
});

test("a new activity is sent with what it's about", async () => {
  render(<ActivityForm about={{ deal_id: 7 }} onClose={onClose} />);
  await userEvent.click(screen.getByRole("button", { name: "Call" }));
  await fill(/^Description/, "Agreed the price");
  await fill(/^When/, "2026-01-05T09:30");
  await submit("Log activity");
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent).toEqual([
    {
      request: "POST /activities",
      body: {
        type: "call",
        description: "Agreed the price",
        happened_at: new Date("2026-01-05T09:30").toISOString(),
        follow_up_on: null,
        deal_id: 7,
      },
    },
  ]);
});

test("only what changed is sent for one that exists", async () => {
  render(
    <ActivityForm
      entry={entry(1, { happened_at: "2026-01-05T17:05:00Z" })}
      about={{ contact_id: 1 }}
      onClose={onClose}
    />,
  );
  await fill(/^Follow-up/, "2027-05-01");
  await submit("Save");
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent).toEqual([
    { request: "PATCH /activities/1", body: { follow_up_on: "2027-05-01" } },
  ]);
});

test("nothing is sent without a description, or with a time in the future", async () => {
  render(<ActivityForm about={{ contact_id: 1 }} onClose={onClose} />);
  await fill(/^When/, "2099-01-05T09:30");
  await submit("Log activity");
  await waitFor(() =>
    expect(screen.getByLabelText("Description")).toHaveAccessibleDescription(
      "Say what happened.",
    ),
  );
  expect(screen.getByLabelText(/^When/)).toHaveAccessibleDescription(
    "This can't be in the future.",
  );
  expect(sent).toEqual([]);
});
