import type { Deal, Meta, Stage } from "../api/queries";
import { daysFrom } from "./dates";
import { isOpen, STAGES } from "./stages";

// What the pipeline works out by itself, so that its figures change the moment a card is dropped.
// The backend has the same rules in rules.py, and both are tested with the same examples.

/** Value x probability, added up in whole numbers and rounded once, with halves up. */
export const expectedRevenue = (deals: Pick<Deal, "value" | "probability">[]) =>
  Math.floor(
    (deals.reduce(
      (sum, { value, probability }) => sum + value * probability,
      0,
    ) +
      50) /
      100,
  );

export const totals = (deals: Deal[]) => ({
  count: deals.length,
  value: deals.reduce((sum, deal) => sum + deal.value, 0),
  expected: expectedRevenue(deals),
});

export const DAYS_SHOWN = 90;

/** Won and Lost show only deals closed in the last 90 days. */
export const isOnBoard = (deal: Deal, today: string) =>
  isOpen(deal.stage) || daysFrom(deal.close_date, today) >= -DAYS_SHOWN;

export type Move = { id: number; stage: Stage; after_id: number | null };

/** The deals as they'll be once the backend has saved this move. `after_id` is the card directly above. */
export function applyMove(
  deals: Deal[],
  { id, stage, after_id }: Move,
  meta: Meta,
): Deal[] {
  const deal = deals.find((other) => other.id === id);
  if (!deal) return deals;
  const moved = stage === deal.stage ? deal : enterStage(deal, stage, meta);

  const column = deals.filter(
    (other) => other.stage === stage && other.id !== id,
  );
  const place =
    after_id === null
      ? 0
      : column.findIndex((other) => other.id === after_id) + 1;
  column.splice(place, 0, moved);
  // Cards that haven't changed stay the same object, so that they aren't drawn again
  const numbered = column.map((other, position) =>
    other.position === position ? other : { ...other, position },
  );

  return STAGES.flatMap((name) =>
    name === stage
      ? numbered
      : deals.filter((other) => other.stage === name && other.id !== id),
  );
}

function enterStage(deal: Deal, stage: Stage, meta: Meta): Deal {
  const closed_on = isOpen(stage) ? null : meta.today;
  const days_late = isOpen(stage)
    ? Math.max(0, -daysFrom(deal.expected_close_date, meta.today))
    : 0;
  return {
    ...deal,
    stage,
    probability: meta.stages.find(({ name }) => name === stage)!
      .usual_probability,
    closed_on,
    close_date: closed_on ?? deal.expected_close_date,
    late: days_late > 0,
    days_late,
  };
}
