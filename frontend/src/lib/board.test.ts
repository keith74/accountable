import { describe, expect, test } from "vitest";
import examples from "../../../shared/expected-revenue.json";
import type { Deal, Stage } from "../api/queries";
import { deal, meta, TODAY } from "../test/render";
import { applyMove, expectedRevenue, isOnBoard, totals } from "./board";
import { STAGES } from "./stages";

test.each(examples)("expected revenue: $name", ({ deals, expected }) => {
  expect(expectedRevenue(deals)).toBe(expected);
});

test("a column's totals", () => {
  expect(
    totals([
      deal(1, { value: 1010, probability: 5 }),
      deal(2, { value: 1010, probability: 5 }),
    ]),
  ).toEqual({ count: 2, value: 2020, expected: 101 });
  expect(totals([])).toEqual({ count: 0, value: 0, expected: 0 });
});

test("the board shows deals closed in the last 90 days, and every open one", () => {
  const closed = (close_date: string) =>
    isOnBoard(
      deal(1, { stage: "Won", close_date, closed_on: close_date }),
      TODAY,
    );
  expect([
    closed("2027-03-10"),
    closed("2026-12-10"),
    closed("2026-12-09"),
  ]).toEqual([true, true, false]);
  expect(isOnBoard(deal(1, { close_date: "2020-01-01" }), TODAY)).toBe(true);
});

const column = (deals: Deal[], stage: Stage) =>
  deals.filter((other) => other.stage === stage).map(({ id }) => id);

describe("moving a card gives the same result as the backend", () => {
  const cards = [1, 2, 3, 4].map((id, position) => deal(id, { position }));

  test("within its own column: to the top, middle and end", () => {
    expect(
      column(
        applyMove(cards, { id: 4, stage: "New", after_id: null }, meta),
        "New",
      ),
    ).toEqual([4, 1, 2, 3]);
    expect(
      column(
        applyMove(cards, { id: 4, stage: "New", after_id: 1 }, meta),
        "New",
      ),
    ).toEqual([1, 4, 2, 3]);
    expect(
      column(
        applyMove(cards, { id: 1, stage: "New", after_id: 4 }, meta),
        "New",
      ),
    ).toEqual([2, 3, 4, 1]);
  });

  test("moving within a column changes nothing but places", () => {
    const [moved] = applyMove(
      [deal(1, { probability: 35 }), deal(2, { position: 1 })],
      { id: 1, stage: "New", after_id: 2 },
      meta,
    ).slice(-1);
    expect(moved).toEqual(deal(1, { probability: 35, position: 1 }));
  });

  test("into an empty column, and below hidden older deals", () => {
    const won = [
      deal(10, { stage: "Won", position: 0 }),
      deal(11, { stage: "Won", position: 1, close_date: "2020-01-01" }),
      deal(12, { stage: "Won", position: 2 }),
    ];
    expect(
      column(
        applyMove(cards, { id: 2, stage: "Lost", after_id: null }, meta),
        "Lost",
      ),
    ).toEqual([2]);
    expect(
      column(
        applyMove(
          [...cards, ...won],
          { id: 1, stage: "Won", after_id: 10 },
          meta,
        ),
        "Won",
      ),
    ).toEqual([10, 1, 11, 12]);
  });

  test("places are numbered from 0, and stages stay in order", () => {
    const after = applyMove(
      [...cards, deal(9, { stage: "Lost" })],
      { id: 3, stage: "Proposal", after_id: null },
      meta,
    );
    expect(after.map(({ stage }) => STAGES.indexOf(stage))).toEqual([
      0, 0, 0, 2, 5,
    ]);
    expect(
      applyMove(cards, { id: 3, stage: "New", after_id: null }, meta).map(
        ({ position }) => position,
      ),
    ).toEqual([0, 1, 2, 3]);
  });

  test("cards that don't change stay the same, so they aren't drawn again", () => {
    const after = applyMove(
      cards,
      { id: 4, stage: "Proposal", after_id: null },
      meta,
    );
    expect(
      after.slice(0, 3).every((card, index) => card === cards[index]),
    ).toBe(true);
  });

  test.each(meta.stages.slice(1))(
    "entering $name brings its usual probability",
    ({ name, usual_probability, open }) => {
      const moved = applyMove(
        [deal(1, { probability: 35 })],
        { id: 1, stage: name, after_id: null },
        meta,
      )[0]!;
      expect(moved).toMatchObject({
        stage: name,
        probability: usual_probability,
        expected_close_date: "2027-04-01",
      });
      expect([moved.close_date, moved.closed_on]).toEqual(
        open ? ["2027-04-01", null] : [TODAY, TODAY],
      );
    },
  );

  test("closing a late deal, then reopening it", () => {
    const late = deal(1, {
      expected_close_date: "2027-03-07",
      close_date: "2027-03-07",
      late: true,
      days_late: 3,
    });
    const [won] = applyMove(
      [late],
      { id: 1, stage: "Won", after_id: null },
      meta,
    );
    expect(won).toMatchObject({ late: false, days_late: 0, close_date: TODAY });
    expect(
      applyMove([won!], { id: 1, stage: "Proposal", after_id: null }, meta)[0],
    ).toMatchObject({
      late: true,
      days_late: 3,
      close_date: "2027-03-07",
      closed_on: null,
      probability: 50,
    });
  });

  test("a deal that has gone changes nothing", () => {
    expect(
      applyMove(cards, { id: 99, stage: "Won", after_id: null }, meta),
    ).toBe(cards);
  });
});
