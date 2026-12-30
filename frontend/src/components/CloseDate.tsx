import type { Deal } from "../api/queries";
import { cn } from "../lib/cn";
import { formatDay } from "../lib/dates";
import { LateLabel } from "./LateLabel";

/** A deal's close date, with a Late label if it's still open after it. */
export function CloseDate({
  deal,
  className,
}: {
  deal: Deal;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 whitespace-nowrap",
        className,
      )}
    >
      <span className={cn("num", deal.late && "text-alert-dark")}>
        {formatDay(deal.close_date)}
      </span>
      {deal.late && <LateLabel />}
    </span>
  );
}
