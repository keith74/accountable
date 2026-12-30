import { act, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { answer, deal, meta, refuse, render } from "../test/render";
import type { Move } from "../lib/board";
import { useDeals, useMeta, useMoveDeal } from "./queries";

const onSaved = vi.fn();
const onFailed = vi.fn();
let move: (move: Move) => void;
/** Each move waits here until the test answers it. */
let waiting: ((reply: unknown) => void)[];
let lists: number;
let sent: ReturnType<typeof answer>;

const LIST = [1, 2, 3].map((id, position) => deal(id, { position }));
const saved = { deal: deal(1), new_customer: null };

function Board() {
  useMeta();
  const deals = useDeals().data ?? [];
  const { mutate } = useMoveDeal(onSaved, onFailed);
  useEffect(() => {
    move = mutate;
  }, [mutate]);
  return (
    <p data-testid="board">
      {deals.map(({ id, stage }) => `${id}:${stage}`).join(" ")}
    </p>
  );
}

const board = () => screen.getByTestId("board").textContent;

beforeEach(async () => {
  onSaved.mockReset();
  onFailed.mockReset();
  waiting = [];
  lists = 0;
  const wait = () => new Promise((resolve) => waiting.push(resolve));
  sent = answer({
    "GET /meta": meta,
    "GET /deals": () => {
      lists += 1;
      return LIST;
    },
    "POST /deals/1/move": wait,
    "POST /deals/2/move": wait,
    "POST /deals/3/move": wait,
  });
  render(<Board />);
  await waitFor(() => expect(board()).toBe("1:New 2:New 3:New"));
});

test("a move shows straight away, and one that fails puts the card back", async () => {
  act(() => move({ id: 1, stage: "Won", after_id: null }));
  await waitFor(() => expect(board()).toBe("2:New 3:New 1:Won"));
  await waitFor(() => expect(waiting).toHaveLength(1));
  expect(lists).toBe(1);
  waiting[0]!(
    refuse(500, "Something went wrong and nothing was changed. Try again."),
  );
  await waitFor(() => expect(board()).toBe("1:New 2:New 3:New"));
  expect(onFailed.mock.calls[0]![0].message).toBe(
    "Something went wrong and nothing was changed. Try again.",
  );
  await waitFor(() => expect(lists).toBe(2));
});

test("three quick moves are sent in order, one at a time, and the list is loaded again once", async () => {
  act(() => {
    move({ id: 1, stage: "Proposal", after_id: null });
    move({ id: 2, stage: "Proposal", after_id: null });
    move({ id: 3, stage: "Proposal", after_id: 1 });
  });
  await waitFor(() => expect(board()).toBe("2:Proposal 1:Proposal 3:Proposal"));
  for (const id of [1, 2, 3]) {
    await waitFor(() => expect(sent).toHaveLength(id));
    // The next one mustn't start until this one has its answer
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(sent.map(({ request }) => request)).toEqual(
      [1, 2, 3].slice(0, id).map((each) => `POST /deals/${each}/move`),
    );
    expect(lists).toBe(1);
    waiting[id - 1]!(saved);
  }
  await waitFor(() => expect(lists).toBe(2));
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(lists).toBe(2);
  expect(onSaved).toHaveBeenCalledTimes(3);
});

test("when one of several fails, the moves made since are kept", async () => {
  act(() => {
    move({ id: 1, stage: "Won", after_id: null });
    move({ id: 2, stage: "Proposal", after_id: null });
  });
  await waitFor(() => expect(waiting).toHaveLength(1));
  waiting[0]!(refuse(500, "No."));
  await waitFor(() => expect(board()).toBe("1:New 3:New 2:Proposal"));
  await waitFor(() => expect(waiting).toHaveLength(2));
  waiting[1]!(saved);
  await waitFor(() => expect(lists).toBe(2));
});
