import {
  type Deletion,
  type Kind,
  type Named,
  useDelete,
  useDeletion,
} from "../api/queries";
import { money, plural } from "../lib/money";
import { DealLinks } from "./FormDialog";
import { AlertDialog } from "./ui/alert-dialog";
import { Button } from "./ui/button";

const activities = (count: number) => plural(count, "activity", "activities");

/** What deleting a record will do to the records linked to it. */
export function describeDeletion(
  kind: Kind,
  { contacts, deals, activities: logged, won_revenue }: Deletion,
): string {
  const parts: string[] = [];
  if (kind === "organizations") {
    if (deals)
      parts.push(
        `Its ${plural(deals, "deal")}${logged ? ` and their ${activities(logged)}` : ""} will be deleted.`,
      );
    if (contacts)
      parts.push(
        `Its ${plural(contacts, "contact")} will stay, with no organization.`,
      );
    if (!parts.length) parts.push("It has no contacts or deals.");
  } else if (kind === "contacts") {
    parts.push(
      logged
        ? `The ${activities(logged)} logged on them will be deleted too.`
        : "They have no activities.",
    );
  } else {
    parts.push(
      logged
        ? `Its ${activities(logged)} will be deleted too.`
        : "It has no activities.",
    );
  }
  if (won_revenue)
    parts.push(
      `${money(won_revenue)} of won revenue will disappear from the dashboard.`,
    );
  parts.push("This can't be undone.");
  return parts.join(" ");
}

type Props = {
  kind: Kind;
  record: Named;
  onClose: () => void;
  onDeleted?: () => void;
};

export function DeleteDialog({ kind, record, onClose, onDeleted }: Props) {
  const deletion = useDeletion(kind, record.id);
  const remove = useDelete(kind, record.id, () => {
    onClose();
    onDeleted?.();
  });
  const blocking = deletion.data?.blocking_deals ?? [];

  if (blocking.length) {
    return (
      <AlertDialog
        title={`${record.name} can't be deleted yet`}
        cancel="Close"
        onCancel={onClose}
      >
        <p>
          {record.name} is the main contact on {plural(blocking.length, "deal")}
          . Choose another main contact for{" "}
          {blocking.length === 1 ? "it" : "them"} first.
        </p>
        <DealLinks deals={blocking} />
      </AlertDialog>
    );
  }

  const problem = remove.error ?? deletion.error;
  return (
    <AlertDialog
      title={`Delete ${record.name}?`}
      cancel="Cancel"
      onCancel={onClose}
      action={
        deletion.isError ? (
          <Button onClick={() => deletion.refetch()}>Retry</Button>
        ) : (
          <Button
            variant="danger"
            disabled={!deletion.data || remove.isPending}
            onClick={() => remove.mutate()}
          >
            {remove.isPending ? "Deleting" : "Delete"}
          </Button>
        )
      }
    >
      {deletion.data ? (
        <p>{describeDeletion(kind, deletion.data)}</p>
      ) : (
        !problem && <p>Checking what's linked to it.</p>
      )}
      {problem && (
        <p role="alert" className="mt-2 font-medium text-alert-dark">
          {problem.message}
        </p>
      )}
    </AlertDialog>
  );
}
