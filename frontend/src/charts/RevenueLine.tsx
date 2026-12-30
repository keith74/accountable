import {
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money, shortMoney } from "../lib/money";
import {
  ChartTooltip,
  MARGIN,
  type Month,
  monthAxis,
  strongLabel,
  valueAxis,
} from "./parts";

/** Revenue won each month. It names the best month and this one. Pointing shows the rest. */
export function RevenueLine({ months }: { months: Month[] }) {
  const last = months.length - 1;
  const best = months.reduce(
    (found, month, index) =>
      month.revenue > months[found]!.revenue ? index : found,
    last,
  );

  return (
    <div className="aspect-[720/200]" data-chart="revenue">
      <ResponsiveContainer>
        <ComposedChart
          data={months}
          margin={MARGIN}
          title="Revenue won each month"
        >
          <CartesianGrid vertical={false} stroke="var(--color-hair)" />
          <XAxis {...monthAxis} axisLine={false} />
          <YAxis
            {...valueAxis}
            tickFormatter={shortMoney}
            tickCount={5}
            allowDecimals={false}
            domain={[0, months[best]!.revenue ? "auto" : 1000]}
          />
          <Tooltip
            cursor={{ stroke: "var(--color-lost)", strokeWidth: 1 }}
            content={({ active, payload }) => (
              <ChartTooltip
                active={active}
                payload={payload}
                show={({ revenue }) => money(revenue)}
              />
            )}
          />
          <Line
            dataKey="revenue"
            stroke="var(--color-negotiation)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            isAnimationActive={false}
            dot={({ index, cx, cy }) => (
              <circle
                key={index}
                cx={cx}
                cy={cy}
                r={index === best || index === last ? 5.5 : 4}
                fill="var(--color-negotiation)"
                stroke="var(--color-panel)"
                strokeWidth={2}
              />
            )}
            activeDot={{
              r: 6,
              fill: "var(--color-negotiation)",
              stroke: "var(--color-panel)",
              strokeWidth: 2,
            }}
          >
            <LabelList
              dataKey="revenue"
              content={({ index, x, y, value }) =>
                index === best || index === last ? (
                  <text
                    x={Number(x)}
                    y={Number(y) - 12}
                    textAnchor={
                      index === last
                        ? "middle"
                        : index === last - 1
                          ? "end"
                          : "middle"
                    }
                    style={strongLabel}
                  >
                    {shortMoney(Number(value))}
                  </text>
                ) : null
              }
            />
          </Line>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
