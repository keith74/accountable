import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import {
  type Contact,
  type ContactDetails,
  type Named,
  useOrganizations,
  useSave,
} from "../api/queries";
import { Field, FormDialog } from "../components/FormDialog";
import { RecordPicker } from "../components/RecordPicker";
import { Input } from "../components/ui/input";
import { toast } from "../components/ui/messages";
import { Select } from "../components/ui/select";
import { STATUS_NAMES, STATUSES } from "../lib/stages";
import { changesFrom, optionalText, requiredText } from "./checks";

const schema = z.object({
  name: requiredText("Enter a name."),
  status: z.enum(["lead", "qualified", "customer"]),
  job_title: optionalText(),
  email: optionalText().refine(
    (text) => !text || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text),
    "Enter an email address, such as name@example.com.",
  ),
  phone: optionalText(),
  organization: z
    .object({ id: z.number().nullable(), name: z.string() })
    .nullable(),
});
type Values = z.infer<typeof schema>;

const toBody = ({ organization, ...rest }: Values) => ({
  ...rest,
  organization_id: organization?.id ?? null,
});

const startingValues = (contact?: Contact, organization?: Named): Values =>
  contact
    ? {
        name: contact.name,
        status: contact.status,
        job_title: contact.job_title ?? "",
        email: contact.email ?? "",
        phone: contact.phone ?? "",
        organization: contact.organization_id
          ? {
              id: contact.organization_id,
              name: contact.organization_name ?? "",
            }
          : null,
      }
    : {
        name: "",
        status: "lead",
        job_title: "",
        email: "",
        phone: "",
        organization: organization
          ? { id: organization.id, name: organization.name }
          : null,
      };

type Props = { contact?: Contact; organization?: Named; onClose: () => void };

/** `organization` fills in the organization of a new contact. */
export function ContactForm({ contact, organization, onClose }: Props) {
  const organizations = useOrganizations();
  const save = useSave<ContactDetails>("contacts", contact?.id);
  const before = startingValues(contact, organization);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: before,
  });
  const { errors } = form.formState;

  return (
    <FormDialog
      title={contact ? "Edit contact" : "Add contact"}
      submitLabel={contact ? "Save" : "Add contact"}
      form={form}
      fieldNames={{ organization_id: "organization" }}
      onClose={onClose}
      save={async (values) => {
        const saved = await save.mutateAsync(
          contact
            ? changesFrom(toBody(before), toBody(values))
            : toBody(values),
        );
        if (!contact) toast.success(`${saved.name} added.`);
      }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_160px] gap-4">
        <Field label="Name" error={errors.name?.message}>
          {(field) => <Input {...field} {...form.register("name")} />}
        </Field>
        <Field label="Status" error={errors.status?.message}>
          {(field) => (
            <Controller
              control={form.control}
              name="status"
              render={({ field: { value, onChange, ref } }) => (
                <Select
                  {...field}
                  ref={ref}
                  value={value}
                  onChange={onChange}
                  options={STATUSES.map((status) => ({
                    value: status,
                    label: STATUS_NAMES[status],
                  }))}
                />
              )}
            />
          )}
        </Field>
      </div>
      <Field label="Organization" optional error={errors.organization?.message}>
        {(field) => (
          <Controller
            control={form.control}
            name="organization"
            render={({ field: { value, onChange } }) => (
              <RecordPicker
                {...field}
                value={value}
                onChange={onChange}
                options={organizations.data ?? []}
                placeholder="Choose an organization"
                none="No organization"
              />
            )}
          />
        )}
      </Field>
      <Field label="Job title" optional error={errors.job_title?.message}>
        {(field) => <Input {...field} {...form.register("job_title")} />}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Email" optional error={errors.email?.message}>
          {(field) => (
            <Input {...field} {...form.register("email")} type="email" />
          )}
        </Field>
        <Field label="Phone" optional error={errors.phone?.message}>
          {(field) => (
            <Input {...field} {...form.register("phone")} type="tel" />
          )}
        </Field>
      </div>
    </FormDialog>
  );
}
