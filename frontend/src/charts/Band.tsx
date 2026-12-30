import { Link } from "react-router";
import type { DashboardData, Stage } from "../api/queries";
import { LateLabel } from "../components/LateLabel";
import { Tooltip } from "../components/ui/tooltip";
import { cn } from "../lib/cn";
import { money, plural, shortMoney } from "../lib/money";
import { STAGE_COLORS } from "../lib/stages";

type Part = {
  stage: Stage;
  value: number;
  count: number;
  late?: number;
  expected?: number;
};

/** The open pipeline as one band, each stage as wide as its value, ending with what was won this month. */
export function Band({ data }: { data: DashboardData }) {
  const parts: Part[] = [
    ...data.stages.map(({ stage, value, count, expected, late_count }) => ({
      stage,
      value,
      count,
      expected,
      late: late_count,
    })),
    { stage: "Won", value: data.won_revenue, count: data.won_count },
  ];
  const isEmpty = parts.every(({ value }) => value === 0);

  return (
    <ul className="flex" aria-label="Pipeline by stage">
      {parts.map(({ stage, value, count, late, expected }, index) => {
        const isFirst = index === 0;
        const isLast = index === parts.length - 1;
        const exact = `${stage}${isLast ? " this month" : ""}: ${money(value)} from ${plural(count, "deal")}`;
        return (
          // Its text sets how narrow a stage can get, and never less than 112 pixels
          <li
            key={stage}
            className="min-w-max"
            style={{ flex: `${isEmpty ? 1 : value} 1 0px` }}
          >
            <div
              className={cn(
                "flex h-6 min-w-28 items-center gap-2 pr-4 font-semibold",
                isFirst ? "pl-1" : "pl-5",
              )}
            >
              {stage}
              {!!late && <LateLabel>{late} late</LateLabel>}
            </div>
            <Tooltip text={exact}>
              <Link
                to="/pipeline"
                aria-label={exact}
                className={cn(
                  "block rounded-[10px]",
                  !isLast && "-mr-[13px]",
                  "relative focus-visible:z-10",
                )}
              >
                <span
                  data-end={isFirst ? "first" : isLast ? "last" : undefined}
                  className={cn(
                    "band-shape num h-[58px] text-[20px] font-bold",
                    STAGE_COLORS[stage].fill,
                    STAGE_COLORS[stage].text,
                  )}
                >
                  {shortMoney(value)}
                </span>
              </Link>
            </Tooltip>
            <div
              className={cn(
                "pt-1.5 text-[12.5px] leading-[1.35] text-quiet",
                isFirst ? "pl-1" : "pl-5",
              )}
            >
              {isLast ? (
                "This month"
              ) : (
                <>
                  Expected
                  <span className="num block text-[13px] text-ink">
                    {money(expected ?? 0)}
                  </span>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
