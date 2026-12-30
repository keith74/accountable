import type { DashboardData } from "../api/queries";
import { formatMonth, formatMonthAndYear } from "../lib/dates";

export type Month = DashboardData["months"][number];

// What the two charts of wins share, so that their months line up.
export const MARGIN = { top: 21, right: 25, bottom: 0, left: 0 };
export const AXIS_WIDTH = 42;
const label = {
  fontFamily: "var(--font-mono)",
  fontSize: 11,
  letterSpacing: "-0.02em",
  fill: "var(--color-quiet)",
};
export const strongLabel = {
  ...label,
  fontSize: 12,
  fontWeight: 600,
  fill: "var(--color-ink)",
};

export const monthAxis = {
  dataKey: "month",
  tickFormatter: formatMonth,
  tick: label,
  tickLine: false,
  interval: 0,
  height: 24,
  scale: "point" as const,
};

export const valueAxis = {
  width: AXIS_WIDTH,
  tick: label,
  tickLine: false,
  axisLine: false,
};

/** The exact figure for the month being pointed at. */
export function ChartTooltip({
  active,
  payload,
  show,
}: {
  active?: boolean;
  payload?: readonly { payload?: Month }[];
  show: (month: Month) => string;
}) {
  const month = payload?.[0]?.payload;
  if (!active || !month) return null;
  return (
    <div className="rounded-lg bg-ink px-3 py-2 text-white shadow-float">
      <p className="num font-semibold">{show(month)}</p>
      <p className="text-[12.5px] text-mist">
        {formatMonthAndYear(month.month)}
      </p>
    </div>
  );
}
