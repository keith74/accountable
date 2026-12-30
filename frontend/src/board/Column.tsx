import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { memo } from "react";
import type { Deal, Stage } from "../api/queries";
import { DAYS_SHOWN, totals } from "../lib/board";
import { cn } from "../lib/cn";
import { money, plural } from "../lib/money";
import { isOpen, STAGE_COLORS, STAGES } from "../lib/stages";
import { SortableCard } from "./Card";

type Props = {
  stage: Stage;
  /** The cards in this column, from the top */
  ids: number[];
  deals: Map<number, Deal>;
  /** What the figures are for. While a card is being dragged, that's still where it came from. */
  counted: Deal[];
  onAdd: (stage: Stage) => void;
  onOpen: (id: number) => void;
};

export const Column = memo(function Column({
  stage,
  ids,
  deals,
  counted,
  onAdd,
  onOpen,
}: Props) {
  // The whole height of the column accepts a drop, so an empty one does too
  const { setNodeRef } = useDroppable({ id: stage });
  const { count, value, expected } = totals(counted);
  const place = STAGES.indexOf(stage);

  return (
    <section
      aria-label={stage}
      className={cn("flex min-w-0 flex-col", place < 5 && "pr-2.5")}
    >
      <h2
        data-end={place === 0 ? "first" : place === 5 ? "last" : undefined}
        className={cn(
          "band-shape h-[46px] text-[19px] font-bold",
          STAGE_COLORS[stage].fill,
          STAGE_COLORS[stage].text,
          place < 5 && "-mr-6",
        )}
      >
        {stage}
      </h2>
      <div className="px-1 py-2.5 text-[13px] text-quiet">
        <p className="num text-[19px] leading-[1.3] font-semibold text-ink">
          {money(value)}
        </p>
        <p>
          Expected <span className="num text-ink">{money(expected)}</span>
        </p>
        <p>
          {plural(count, "deal")}
          {!isOpen(stage) && ` in the last ${DAYS_SHOWN} days`}
        </p>
      </div>
      <button
        type="button"
        aria-label={`Add a deal at ${stage}`}
        onClick={() => onAdd(stage)}
        className="mb-2 flex h-[33px] w-full shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-field font-medium transition-colors hover:bg-new"
      >
        <Plus size={15} aria-hidden />
        Add deal
      </button>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul
          ref={setNodeRef}
          className="min-h-[120px] flex-1"
          aria-label={`${stage} deals`}
        >
          {ids.map((id) => {
            const deal = deals.get(id);
            return (
              deal && <SortableCard key={id} deal={deal} onOpen={onOpen} />
            );
          })}
        </ul>
      </SortableContext>
    </section>
  );
});
