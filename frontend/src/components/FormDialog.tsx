import { type FormEvent, type ReactNode, useId, useState } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { Link } from "react-router";
import { ApiError, type LinkedDeal } from "../api/client";
import { AlertDialog } from "./ui/alert-dialog";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";

type Props<Values extends FieldValues> = {
  title: string;
  form: UseFormReturn<Values>;
  submitLabel: string;
  /** Saves the form. If it throws, the form stays open with everything that was typed. */
  save: (values: Values) => Promise<unknown>;
  onClose: () => void;
  /** What the backend calls a field, if it isn't what the form calls it */
  fieldNames?: Record<string, Path<Values>>;
  /** The field to start typing in, if it isn't the first thing in the dialog */
  startAt?: Path<Values>;
  children: ReactNode;
};

/** The dialog every form is in. It asks before losing changes, and shows what went wrong with a save. */
export function FormDialog<Values extends FieldValues>({
  title,
  form,
  submitLabel,
  save,
  onClose,
  fieldNames = {},
  startAt,
  children,
}: Props<Values>) {
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [asking, setAsking] = useState(false);
  const { isDirty, isSubmitting } = form.formState;

  const close = () => {
    if (isSubmitting) return;
    if (isDirty) setAsking(true);
    else onClose();
  };

  const submit = (event: FormEvent) => {
    // A form inside another one, or in a dialog over it, mustn't submit both
    event.stopPropagation();
    setProblem(null);
    void form.handleSubmit(async (values) => {
      try {
        await save(values);
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        const names = Object.keys(error.fields);
        const known = names.filter(
          (name) => (fieldNames[name] ?? name) in form.getValues(),
        );
        known.forEach((name, index) =>
          form.setError(
            (fieldNames[name] ?? name) as Path<Values>,
            { message: error.fields[name] },
            { shouldFocus: index === 0 },
          ),
        );
        // Beside the field is enough, unless there's more to say
        if (!known.length || known.length < names.length || error.deals.length)
          setProblem(error);
        return;
      }
      onClose();
    })(event);
  };

  return (
    <Dialog
      title={title}
      onClose={close}
      onStart={startAt && (() => form.setFocus(startAt))}
    >
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4">
        {children}
        {problem && (
          <div role="alert" className="rounded-xl bg-alert-soft px-4 py-3">
            <p className="font-medium">{problem.message}</p>
            <DealLinks deals={problem.deals} />
          </div>
        )}
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="plain" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving" : submitLabel}
          </Button>
        </div>
      </form>
      {asking && (
        <AlertDialog
          title="Discard your changes?"
          cancel="Keep editing"
          onCancel={() => setAsking(false)}
          action={
            <Button variant="danger" onClick={onClose}>
              Discard
            </Button>
          }
        >
          What you've typed hasn't been saved.
        </AlertDialog>
      )}
    </Dialog>
  );
}

/** The deals that stand in the way. They open in a new tab, so that what's on this screen isn't lost. */
export function DealLinks({ deals }: { deals: LinkedDeal[] }) {
  if (!deals.length) return null;
  return (
    <ul className="mt-2 grid max-h-[180px] gap-1 overflow-y-auto">
      {deals.map((deal) => (
        <li key={deal.id}>
          <Link
            to={`/deals/${deal.id}`}
            target="_blank"
            className="font-semibold text-ink underline underline-offset-3"
          >
            {deal.name}
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A label, a control and the message beside it when something's wrong. */
export function Field({
  label,
  optional,
  hint,
  error,
  children,
}: {
  label: ReactNode;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  const props = {
    id,
    "aria-invalid": !!error,
    "aria-describedby": note ? `${id}-note` : undefined,
  };
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <label htmlFor={id} className="font-medium">
        {label}
        {optional && (
          <span className="font-normal text-quiet"> (optional)</span>
        )}
      </label>
      {children(props)}
      {note && (
        <p
          id={`${id}-note`}
          className={
            error
              ? "text-[13px] font-medium text-alert-dark"
              : "text-[13px] text-quiet"
          }
        >
          {note}
        </p>
      )}
    </div>
  );
}
