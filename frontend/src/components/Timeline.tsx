import { Check, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { type Entry, useDelete, useMarkDone, useMeta } from "../api/queries";
import { ActivityForm } from "../forms/ActivityForm";
import { cn } from "../lib/cn";
import { followUpState, formatDay, formatDue, formatTime } from "../lib/dates";
import { ACTIVITY_NAMES } from "../lib/stages";
import { ActivityDisc, entryText } from "./ActivityIcon";
import { AlertDialog } from "./ui/alert-dialog";
import { Button } from "./ui/button";
import { toast } from "./ui/messages";

type Props = {
  entries: Entry[];
  /** What a new activity is logged on */
  about: { contact_id: number } | { deal_id: number };
  /** Labels entries that belong to a deal, for a contact's timeline */
  showDeals?: boolean;
};

export function Timeline({ entries, about, showDeals }: Props) {
  const today = useMeta().data?.today;
  const [editing, setEditing] = useState<Entry | "new" | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);

  return (
    <section className="panel" aria-label="Timeline">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2>Timeline</h2>
        <Button size="small" onClick={() => setEditing("new")}>
          <Plus size={15} aria-hidden />
          Log activity
        </Button>
      </div>
      {!entries.length && (
        <p className="py-6 text-quiet">
          Nothing has happened yet. Log a note, call or email and it shows here.
        </p>
      )}
      {today && (
        <ol className="grid grid-cols-1 gap-1">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="group flex gap-3 rounded-xl px-2 py-2.5 -mx-2 hover:bg-page/60"
            >
              <ActivityDisc type={entry.type} />
              <div className="min-w-0 flex-1 break-words">
                <p className="text-[13px] text-quiet">
                  {entry.type === "stage"
                    ? "Stage change"
                    : ACTIVITY_NAMES[entry.type]}
                  , {formatTime(entry.happened_at, today)}
                  {showDeals && entry.deal && (
                    <>
                      {" on "}
                      <Link
                        to={`/deals/${entry.deal.id}`}
                        className="font-medium text-negotiation-text hover:underline"
                      >
                        {entry.deal.name}
                      </Link>
                    </>
                  )}
                </p>
                <p className="font-medium break-words whitespace-pre-line">
                  {entryText(entry)}
                </p>
                {entry.follow_up_on && <FollowUp entry={entry} today={today} />}
              </div>
              {entry.type !== "stage" && (
                <div className="flex shrink-0 self-start">
                  <Button
                    variant="quiet"
                    size="icon"
                    className="text-quiet hover:text-ink"
                    aria-label={`Edit ${ACTIVITY_NAMES[entry.type].toLowerCase()}`}
                    title="Edit"
                    onClick={() => setEditing(entry)}
                  >
                    <Pencil size={15} aria-hidden />
                  </Button>
                  <Button
                    variant="quiet"
                    size="icon"
                    className="text-quiet hover:text-alert-dark"
                    aria-label={`Delete ${ACTIVITY_NAMES[entry.type].toLowerCase()}`}
                    title="Delete"
                    onClick={() => setDeleting(entry)}
                  >
                    <Trash2 size={15} aria-hidden />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      {editing && (
        <ActivityForm
          entry={editing === "new" ? undefined : editing}
          about={about}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteActivity entry={deleting} onClose={() => setDeleting(null)} />
      )}
    </section>
  );
}

function FollowUp({ entry, today }: { entry: Entry; today: string }) {
  const markDone = useMarkDone();
  const day = entry.follow_up_on!;
  const state = followUpState(day, entry.follow_up_done, today);
  const words = {
    done: `Follow-up done, was due ${formatDay(day)}`,
    overdue: `Follow-up overdue, ${formatDue(day, today)}`,
    today: "Follow-up due today",
    upcoming: `Follow-up due ${formatDue(day, today) === "Tomorrow" ? "tomorrow" : formatDay(day)}`,
  }[state];
  const colors = {
    done: "bg-new-soft",
    overdue: "bg-alert-soft text-alert-dark",
    today: "bg-qualified-soft",
    upcoming: "bg-negotiation-soft",
  }[state];

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-2">
      <span
        className={cn(
          "inline-flex min-h-6 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-semibold",
          colors,
        )}
      >
        {state === "done" && <Check size={13} aria-hidden />}
        {words}
      </span>
      <button
        type="button"
        disabled={markDone.isPending}
        onClick={() =>
          markDone.mutate(
            { id: entry.id, done: !entry.follow_up_done },
            { onError: (error) => toast.error(error.message) },
          )
        }
        className="inline-flex h-6 items-center gap-1 rounded-full px-2 text-[12.5px] font-semibold text-quiet hover:bg-field hover:text-ink"
      >
        {entry.follow_up_done ? (
          <Undo2 size={13} aria-hidden />
        ) : (
          <Check size={13} aria-hidden />
        )}
        {entry.follow_up_done ? "Mark not done" : "Mark done"}
      </button>
    </div>
  );
}

function DeleteActivity({
  entry,
  onClose,
}: {
  entry: Entry;
  onClose: () => void;
}) {
  const remove = useDelete("activities", entry.id, onClose);
  const open = entry.follow_up_on && !entry.follow_up_done;
  return (
    <AlertDialog
      title={`Delete this ${entry.type}?`}
      cancel="Cancel"
      onCancel={onClose}
      action={
        <Button
          variant="danger"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          {remove.isPending ? "Deleting" : "Delete"}
        </Button>
      }
    >
      <p className="line-clamp-3 break-words">“{entry.description}”</p>
      <p className="mt-2">
        {open ? "Its follow-up goes with it. " : ""}Nothing else is affected.
        This can't be undone.
      </p>
      {remove.error && (
        <p role="alert" className="mt-2 font-medium text-alert-dark">
          {remove.error.message}
        </p>
      )}
    </AlertDialog>
  );
}
