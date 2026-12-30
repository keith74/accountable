import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { type ActivityType, type Entry, useSave } from "../api/queries";
import { ActivityIcon } from "../components/ActivityIcon";
import { Field, FormDialog } from "../components/FormDialog";
import { Input, Textarea } from "../components/ui/input";
import { cn } from "../lib/cn";
import { toTimeField } from "../lib/dates";
import { ACTIVITY_NAMES, ACTIVITY_TYPES } from "../lib/stages";
import { changesFrom, day, requiredText } from "./checks";

const schema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: requiredText("Say what happened.", 10_000),
  happened_at: z
    .string()
    .min(1, "Enter a date and time.")
    .refine((time) => time >= "2000" && time < "2101", "Check the year.")
    .refine(
      (time) => new Date(time) <= new Date(),
      "This can't be in the future.",
    ),
  follow_up_on: z.union([z.literal(""), day]),
});
type Values = z.infer<typeof schema>;

type Props = {
  entry?: Entry;
  about: { contact_id: number } | { deal_id: number };
  onClose: () => void;
};

/** Logs a note, call or email on a contact or deal, or edits one. */
export function ActivityForm({ entry, about, onClose }: Props) {
  const save = useSave<Entry>("activities", entry?.id);
  const before: Values = {
    type: (entry?.type as ActivityType) ?? "note",
    description: entry?.description ?? "",
    happened_at: toTimeField(entry ? new Date(entry.happened_at) : new Date()),
    follow_up_on: entry?.follow_up_on ?? "",
  };
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: before,
  });
  const { errors } = form.formState;

  return (
    <FormDialog
      title={entry ? "Edit activity" : "Log activity"}
      submitLabel={entry ? "Save" : "Log activity"}
      form={form}
      startAt="description"
      onClose={onClose}
      save={(values) => {
        const changed: Partial<Values> = entry
          ? changesFrom(before, values)
          : values;
        const { happened_at, follow_up_on, ...rest } = changed;
        return save.mutateAsync({
          ...rest,
          ...(happened_at !== undefined && {
            happened_at: new Date(happened_at).toISOString(),
          }),
          ...(follow_up_on !== undefined && {
            follow_up_on: follow_up_on || null,
          }),
          ...(!entry && about),
        });
      }}
    >
      <Controller
        control={form.control}
        name="type"
        render={({ field: { value, onChange } }) => (
          <div
            role="group"
            aria-label="Type"
            className="flex gap-1 rounded-xl bg-page p-1"
          >
            {ACTIVITY_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={value === type}
                onClick={() => onChange(type)}
                className={cn(
                  "flex h-9 flex-1 items-center justify-center gap-2 rounded-lg font-medium",
                  value === type
                    ? "bg-new font-semibold"
                    : "text-quiet hover:text-ink",
                )}
              >
                <ActivityIcon type={type} />
                {ACTIVITY_NAMES[type]}
              </button>
            ))}
          </div>
        )}
      />
      <Field label="Description" error={errors.description?.message}>
        {(field) => (
          <Textarea
            {...field}
            {...form.register("description")}
            rows={4}
            placeholder="What happened, and what's the next step?"
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="When it happened" error={errors.happened_at?.message}>
          {(field) => (
            <Input
              {...field}
              {...form.register("happened_at")}
              className="num"
              type="datetime-local"
              max="2100-12-31T23:59"
            />
          )}
        </Field>
        <Field
          label="Follow-up date"
          optional
          error={errors.follow_up_on?.message}
          hint="It shows on the dashboard until it's done."
        >
          {(field) => (
            <Input
              {...field}
              {...form.register("follow_up_on")}
              className="num"
              type="date"
              max="2100-12-31"
            />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}
