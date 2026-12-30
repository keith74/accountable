import {
  Bar,
  ComposedChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { plural } from "../lib/money";
import {
  ChartTooltip,
  MARGIN,
  type Month,
  monthAxis,
  strongLabel,
  valueAxis,
} from "./parts";

/** The number of deals won each month. Every bar has its count, so it needs no axis. */
export function DealsWonBars({ months }: { months: Month[] }) {
  return (
    <div className="relative aspect-[720/120]" data-chart="deals">
      {/* The line under the bars, which reaches past the first and last month */}
      <div className="absolute right-0 bottom-6 left-3.5 h-px bg-mist" />
      <ResponsiveContainer>
        <ComposedChart
          data={months}
          margin={MARGIN}
          title="Deals won each month"
        >
          <XAxis {...monthAxis} axisLine={false} />
          {/* Takes the same room as the axis above, so that the months line up */}
          <YAxis
            {...valueAxis}
            tick={false}
            domain={[0, (most: number) => Math.max(most, 3)]}
          />
          <Tooltip
            cursor={{ fill: "var(--color-page)" }}
            content={({ active, payload }) => (
              <ChartTooltip
                active={active}
                payload={payload}
                show={({ count }) => `${plural(count, "deal")} won`}
              />
            )}
          />
          <Bar
            dataKey="count"
            fill="var(--color-new)"
            barSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          >
            <LabelList dataKey="count" position="top" style={strongLabel} />
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
