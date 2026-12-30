import type { Stage, Status } from "../api/queries";
import { cn } from "../lib/cn";
import { STAGE_COLORS, STATUS_NAMES } from "../lib/stages";

const pill =
  "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold whitespace-nowrap";

export function StageLabel({ stage }: { stage: Stage }) {
  const { fill, soft } = STAGE_COLORS[stage];
  return (
    <span className={cn(pill, soft)}>
      <span className={cn("size-2 rounded-full", fill)} aria-hidden />
      {stage}
    </span>
  );
}

const STATUS_COLORS: Record<Status, string> = {
  lead: "bg-lost-soft",
  qualified: "bg-qualified-soft",
  customer: "bg-new-soft",
};

export function StatusLabel({ status }: { status: Status }) {
  return (
    <span className={cn(pill, STATUS_COLORS[status])}>
      {STATUS_NAMES[status]}
    </span>
  );
}
