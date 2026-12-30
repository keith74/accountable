import {
  type Announcements,
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  KeyboardCode,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Deal, Stage } from "../api/queries";
import { isOnBoard, type Move } from "../lib/board";
import { STAGES } from "../lib/stages";
import { CardFace } from "./Card";
import { Column } from "./Column";

/** The cards in each column, from the top. */
type Order = Record<Stage, number[]>;

type Props = {
  deals: Deal[];
  today: string;
  onMove: (move: Move) => void;
  onAdd: (stage: Stage) => void;
  onOpen: (id: number) => void;
};

const isStage = (id: UniqueIdentifier): id is Stage =>
  STAGES.includes(id as Stage);
const stageOf = (order: Order, id: UniqueIdentifier) =>
  isStage(id) ? id : STAGES.find((stage) => order[stage].includes(Number(id)))!;

export function Board({ deals, today, onMove, onAdd, onOpen }: Props) {
  const shown = useMemo(
    () => deals.filter((deal) => isOnBoard(deal, today)),
    [deals, today],
  );
  const byId = useMemo(
    () => new Map(shown.map((deal) => [deal.id, deal])),
    [shown],
  );
  const columns = useMemo(
    () =>
      Object.fromEntries(
        STAGES.map((stage) => [
          stage,
          shown.filter((deal) => deal.stage === stage),
        ]),
      ) as Record<Stage, Deal[]>,
    [shown],
  );
  const saved = useMemo(
    () =>
      Object.fromEntries(
        STAGES.map((stage) => [stage, columns[stage].map(({ id }) => id)]),
      ) as Order,
    [columns],
  );

  // While dragging, the board keeps its own copy of which card is where. After a drop it stays until the deals change.
  const [held, setHeld] = useState<number | null>(null);
  const [draft, setDraft] = useState<{
    order: Order;
    from: Deal[] | "dragging";
  } | null>(null);
  const order =
    draft && (draft.from === "dragging" || draft.from === deals)
      ? draft.order
      : saved;
  // For what runs after drawing, such as a key press during a drag that began with an earlier order
  const orderNow = useRef(order);
  useLayoutEffect(() => {
    orderNow.current = order;
  }, [order]);

  const sensors = useSensors(
    // A drag starts after 6 pixels, so that a click still opens the deal
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      // Enter opens the deal, so only Space picks up and drops
      keyboardCodes: {
        start: [KeyboardCode.Space],
        end: [KeyboardCode.Space],
        cancel: [KeyboardCode.Esc, KeyboardCode.Tab],
      },
      coordinateGetter: useCallback<KeyboardCoordinateGetter>(
        (event, args) => nextPlace(orderNow.current, event, args),
        [],
      ),
    }),
  );

  /** The column under the pointer, then the nearest card in it. */
  const collisions = useCallback<CollisionDetection>(
    (args) => {
      const only = (wanted: (id: UniqueIdentifier) => boolean) =>
        args.droppableContainers.filter(({ id }) => wanted(id));
      const under = args.pointerCoordinates
        ? pointerWithin({ ...args, droppableContainers: only(isStage) })
        : [];
      const [column] = under.length
        ? under
        : closestColumn(args, only(isStage));
      if (!column) return [];
      const cards = order[column.id as Stage];
      const nearest = closestCenter({
        ...args,
        droppableContainers: only(
          (id) => !isStage(id) && cards.includes(Number(id)),
        ),
      });
      return nearest.length ? nearest : [column];
    },
    [order],
  );

  const over = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    const id = Number(active.id);
    const from = stageOf(order, id);
    const to = stageOf(order, over.id);
    if (from === to) return;
    const target = order[to];
    const box = active.rect.current.translated;
    const isBelow =
      !!box && box.top + box.height / 2 > over.rect.top + over.rect.height / 2;
    const place = isStage(over.id)
      ? target.length
      : target.indexOf(Number(over.id)) + (isBelow ? 1 : 0);
    setDraft({
      from: "dragging",
      order: {
        ...order,
        [from]: order[from].filter((other) => other !== id),
        [to]: [...target.slice(0, place), id, ...target.slice(place)],
      },
    });
  };

  const drop = ({ active, over }: DragEndEvent) => {
    setHeld(null);
    const id = Number(active.id);
    const stage = stageOf(order, id);
    let column = order[stage];
    if (over && !isStage(over.id) && column.includes(Number(over.id)))
      column = arrayMove(
        column,
        column.indexOf(id),
        column.indexOf(Number(over.id)),
      );

    const place = column.indexOf(id);
    const after_id = place === 0 ? null : column[place - 1]!;
    const was = saved[stage].indexOf(id);
    const isBack =
      was >= 0 && (was === 0 ? null : saved[stage][was - 1]) === after_id;
    if (!over || isBack) return setDraft(null);
    setDraft({ order: { ...order, [stage]: column }, from: deals });
    onMove({ id, stage, after_id });
  };

  const card = held === null ? undefined : byId.get(held);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisions}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      accessibility={{
        announcements: useAnnouncements(byId, orderNow),
        screenReaderInstructions: {
          draggable:
            "Press Space to pick up this deal, the arrow keys to move it, and Space again to drop it. Escape cancels. Enter opens the deal.",
        },
      }}
      onDragStart={({ active }) => {
        setHeld(Number(active.id));
        setDraft({ order, from: "dragging" });
      }}
      onDragOver={over}
      onDragEnd={drop}
      onDragCancel={() => {
        setHeld(null);
        setDraft(null);
      }}
    >
      <div
        className="-mx-1.5 -mt-0.5 grid flex-1 grid-cols-[repeat(6,minmax(182px,1fr))] overflow-x-auto px-1.5 pt-0.5 pb-3"
        data-board
      >
        {STAGES.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            ids={order[stage]}
            deals={byId}
            counted={columns[stage]}
            onAdd={onAdd}
            onOpen={onOpen}
          />
        ))}
      </div>
      {/* It mustn't catch the mouse, or a card couldn't be picked up again while it's still settling into place */}
      <DragOverlay
        style={{ pointerEvents: "none" }}
        dropAnimation={
          matchMedia("(prefers-reduced-motion: reduce)").matches
            ? null
            : { duration: 180, easing: "ease-out" }
        }
      >
        {card && <CardFace deal={card} lifted />}
      </DragOverlay>
    </DndContext>
  );
}

function closestColumn(
  args: Parameters<CollisionDetection>[0],
  columns: Parameters<CollisionDetection>[0]["droppableContainers"],
) {
  const middle = args.collisionRect.left + args.collisionRect.width / 2;
  const distance = (id: UniqueIdentifier) => {
    const rect = args.droppableRects.get(id);
    return rect ? Math.abs(rect.left + rect.width / 2 - middle) : Infinity;
  };
  return [...columns]
    .sort((a, b) => distance(a.id) - distance(b.id))
    .map(({ id }) => ({ id }));
}

/** Where an arrow key takes the card: one place up or down, or to the same height in the next column. */
const nextPlace = (
  order: Order,
  event: KeyboardEvent,
  { context, currentCoordinates }: Parameters<KeyboardCoordinateGetter>[1],
) => {
  const { active, over, droppableRects } = context;
  const steps: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  const step = steps[event.code];
  if (!step || !active) return;
  event.preventDefault();

  const id = Number(active.id);
  const stage = stageOf(order, id);
  const place =
    over && !isStage(over.id)
      ? order[stage].indexOf(Number(over.id))
      : order[stage].indexOf(id);
  const next = STAGES[STAGES.indexOf(stage) + step[0]];
  if (!next) return;

  const column = order[next];
  const target = step[0] ? Math.min(place, column.length) : place + step[1];
  const rect = droppableRects.get(column[target] ?? "");
  if (rect) return { x: rect.left, y: rect.top };
  if (!step[0]) return;
  // Below the last card, or the top of an empty column
  const last = droppableRects.get(column.at(-1) ?? "");
  const whole = droppableRects.get(next);
  return (
    whole && {
      x: whole.left,
      y: last ? last.bottom : whole.top || currentCoordinates.y,
    }
  );
};

/** What a screen reader says while a card is moved. */
function useAnnouncements(
  deals: Map<number, Deal>,
  order: { current: Order },
): Announcements {
  const name = (id: UniqueIdentifier) =>
    deals.get(Number(id))?.name ?? "The deal";
  const where = (id: UniqueIdentifier, over: UniqueIdentifier) => {
    const stage = stageOf(order.current, id);
    const column = order.current[stage];
    const place = isStage(over)
      ? column.indexOf(Number(id))
      : column.indexOf(Number(over));
    return `${stage}, place ${place + 1} of ${column.length}`;
  };
  return {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${name(active.id)} is over ${where(active.id, over.id)}.`
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `Dropped ${name(active.id)} in ${where(active.id, over.id)}.`
        : `${name(active.id)} went back.`,
    onDragCancel: ({ active }) => `Canceled. ${name(active.id)} went back.`,
  };
}
