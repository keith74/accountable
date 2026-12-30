import type { DashboardData } from "../api/queries";
import { Tooltip } from "../components/ui/tooltip";
import { money, shortMoney } from "../lib/money";
import { stageFill } from "../lib/stages";

const WIDTH = 520;
const HEIGHT = 372;
const TOP = 56;
const TALL = 252;
const MIDDLE = TOP + TALL / 2;

/** The value that reached each stage. Each one is as tall as its value, and narrows into the next. */
export function Funnel({ steps }: { steps: DashboardData["funnel"] }) {
  const whole = steps[0]?.value ?? 0;
  if (!whole)
    return (
      <p className="py-10 text-quiet">
        Nothing here yet. It fills in as your deals move along the pipeline.
      </p>
    );

  const wide = WIDTH / steps.length;
  // Never so thin that it can't be seen
  const half = (value: number) =>
    value ? Math.max(1.5, ((value / whole) * TALL) / 2) : 0.5;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width="100%"
      aria-label="Value that reached each stage"
      role="group"
      data-chart="funnel"
    >
      {steps.map(({ stage, value }, index) => {
        const share = Math.round((value / whole) * 100);
        const here = half(value);
        const next = half((steps[index + 1] ?? steps[index]!).value);
        const left = index * wide;
        const right = left + wide - 3;
        const bend = left + wide * 0.55;
        const exact = `${stage}: ${money(value)}${index ? `, ${share}% of the value that came in` : ""}`;
        return (
          <Tooltip key={stage} text={exact}>
            <g tabIndex={0} role="img" aria-label={exact}>
              {/* The whole strip can be pointed at, however thin its shape is */}
              <rect
                x={left}
                y={0}
                width={wide}
                height={HEIGHT}
                fill="transparent"
              />
              <path
                fill={stageFill(stage)}
                d={`M${left} ${MIDDLE - here}H${bend}C${bend + 22} ${MIDDLE - here} ${right - 14} ${MIDDLE - next} ${right} ${MIDDLE - next}V${MIDDLE + next}C${right - 14} ${MIDDLE + next} ${bend + 22} ${MIDDLE + here} ${bend} ${MIDDLE + here}H${left}Z`}
              />
              <text
                x={left + 2}
                y={38}
                className="fill-ink text-[13px] font-semibold"
              >
                {stage}
              </text>
              <text
                x={left + 2}
                y={TOP + TALL + 26}
                className="num fill-ink text-[15px] font-semibold"
              >
                {shortMoney(value)}
              </text>
              {index > 0 && (
                <text
                  x={left + 2}
                  y={TOP + TALL + 44}
                  className="num fill-quiet text-[11px]"
                >
                  {share}%
                </text>
              )}
            </g>
          </Tooltip>
        );
      })}
    </svg>
  );
}
