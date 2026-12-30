import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type KeyboardEvent, memo } from "react";
import type { Deal } from "../api/queries";
import { CloseDate } from "../components/CloseDate";
import { cn } from "../lib/cn";
import { money } from "../lib/money";
import { stageFill } from "../lib/stages";

/** A deal on the board. Clicking it or pressing Enter opens it. Dragging it or pressing Space picks it up. */
export function SortableCard({
  deal,
  onOpen,
}: {
  deal: Deal;
  onOpen: (id: number) => void;
}) {
  const {
    setNodeRef,
    listeners,
    attributes,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: deal.id });
  return (
    <li>
      <div
        ref={setNodeRef}
        style={{ transform: CSS.Translate.toString(transform), transition }}
        {...attributes}
        {...listeners}
        role="link"
        tabIndex={0}
        data-card={deal.id}
        onClick={() => onOpen(deal.id)}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key === "Enter" && !isDragging) onOpen(deal.id);
          else listeners?.onKeyDown?.(event);
        }}
        className={cn(
          "mb-2 cursor-grab touch-manipulation rounded-xl",
          isDragging && "opacity-35",
        )}
      >
        <CardFace deal={deal} />
      </div>
    </li>
  );
}

/** What a card shows. It's drawn again only when its own deal changes. */
export const CardFace = memo(function CardFace({
  deal,
  lifted,
}: {
  deal: Deal;
  lifted?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_38px] gap-x-1.5 gap-y-0.5 rounded-xl bg-panel px-3 py-[11px]",
        lifted ? "cursor-grabbing shadow-float" : "hover:shadow-lift",
      )}
    >
      <span className="num text-[17px] font-semibold break-all">
        {money(deal.value)}
      </span>
      <Ring deal={deal} />
      <h3 className="line-clamp-3 leading-[1.3] font-semibold break-words">
        {deal.name}
      </h3>
      <p className="col-span-full line-clamp-2 text-[13px] leading-[1.35] break-words text-quiet">
        {deal.organization_name}
      </p>
      <CloseDate
        deal={deal}
        className={cn(
          "col-span-full mt-[5px] min-h-5 justify-between text-[13px]",
          !deal.late && "text-quiet",
        )}
      />
    </div>
  );
});

function Ring({ deal: { probability, stage } }: { deal: Deal }) {
  return (
    <svg
      className="row-span-2"
      width="38"
      height="38"
      viewBox="0 0 38 38"
      role="img"
      aria-label={`Probability ${probability}%`}
    >
      <circle
        cx="19"
        cy="19"
        r="16"
        fill="none"
        stroke="var(--color-hair)"
        strokeWidth="4"
      />
      {probability > 0 && (
        <circle
          cx="19"
          cy="19"
          r="16"
          fill="none"
          stroke={stageFill(stage)}
          strokeWidth="4"
          pathLength="100"
          strokeDasharray={`${probability} 100`}
          transform="rotate(-90 19 19)"
        />
      )}
      <text
        x="19"
        y="22.5"
        textAnchor="middle"
        className="num fill-ink text-[10px]"
      >
        {probability}%
      </text>
    </svg>
  );
}
