import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  type Organization,
  type OrganizationDetails,
  useSave,
} from "../api/queries";
import { Field, FormDialog } from "../components/FormDialog";
import { Input, Textarea } from "../components/ui/input";
import { toast } from "../components/ui/messages";
import { changesFrom, optionalText, requiredText } from "./checks";

const schema = z.object({
  name: requiredText("Enter a name."),
  website: optionalText(),
  industry: optionalText(),
  notes: optionalText(10_000),
});
type Values = z.infer<typeof schema>;

const startingValues = (organization?: Organization): Values =>
  organization
    ? {
        name: organization.name,
        website: organization.website ?? "",
        industry: organization.industry ?? "",
        notes: organization.notes ?? "",
      }
    : { name: "", website: "", industry: "", notes: "" };

export function OrganizationForm({
  organization,
  onClose,
}: {
  organization?: Organization;
  onClose: () => void;
}) {
  const save = useSave<OrganizationDetails>("organizations", organization?.id);
  const before = startingValues(organization);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: before,
  });
  const { errors } = form.formState;

  return (
    <FormDialog
      title={organization ? "Edit organization" : "Add organization"}
      submitLabel={organization ? "Save" : "Add organization"}
      form={form}
      onClose={onClose}
      save={async (values) => {
        const saved = await save.mutateAsync(
          organization ? changesFrom(before, values) : values,
        );
        if (!organization) toast.success(`${saved.name} added.`);
      }}
    >
      <Field label="Name" error={errors.name?.message}>
        {(field) => <Input {...field} {...form.register("name")} />}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Website" optional error={errors.website?.message}>
          {(field) => (
            <Input
              {...field}
              {...form.register("website")}
              placeholder="example.com"
            />
          )}
        </Field>
        <Field label="Industry" optional error={errors.industry?.message}>
          {(field) => <Input {...field} {...form.register("industry")} />}
        </Field>
      </div>
      <Field label="Notes" optional error={errors.notes?.message}>
        {(field) => <Textarea {...field} {...form.register("notes")} />}
      </Field>
    </FormDialog>
  );
}
