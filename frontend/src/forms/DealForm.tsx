import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { type Contact, type Deal, type Meta, type Named, type SavedDeal, type Stage, useContacts, useMeta, useOrganizations, useSave } from "../api/queries";
import { Field, FormDialog } from "../components/FormDialog";
import { type Choice, RecordPicker } from "../components/RecordPicker";
import { Input } from "../components/ui/input";
import { toast } from "../components/ui/messages";
import { Select } from "../components/ui/select";
import { Explained, PROBABILITY } from "../components/ui/tooltip";
import { isOpen, STAGES } from "../lib/stages";
import { choice, day, requiredText, toNumber, wholeNumber } from "./checks";

const makeSchema = (today: string) =>
  z
    .object({
      name: requiredText("Enter a name."),
      organization: choice("Choose an organization."),
      contact: choice("Choose a main contact."),
      stage: z.enum(STAGES),
      value: wholeNumber(0, 1_000_000_000, "Enter a value.", "Enter whole dollars, from 0 to 1,000,000,000."),
      probability: wholeNumber(0, 100, "Enter a probability.", "Enter a whole number from 0 to 100."),
      close_date: day,
    })
    .refine(({ stage, close_date }) => isOpen(stage) || close_date <= today, {
      path: ["close_date"],
      message: "A closed deal's close date can't be in the future.",
    });

type Values = {
  name: string;
  organization: Choice | null;
  contact: Choice | null;
  stage: Stage;
  value: string;
  probability: string;
  close_date: string;
};

type Props = {
  deal?: Deal;
  /** Fills in the organization of a new deal */
  organization?: Named;
  /** The stage a new deal starts at */
  stage?: Stage;
  onClose: () => void;
};

/** Waits for today's date and the contacts, which the form can't start without. Both are usually here already. */
export function DealForm(props: Props) {
  const meta = useMeta();
  const contacts = useContacts();
  if (!meta.data || !contacts.data) return null;
  return <LoadedDealForm {...props} meta={meta.data} contacts={contacts.data} />;
}

function LoadedDealForm({ deal, organization, stage = "New", onClose, meta, contacts }: Props & { meta: Meta; contacts: Contact[] }) {
  const organizations = useOrganizations();
  const save = useSave<SavedDeal>("deals", deal?.id);
  const usual = (at: Stage) => meta.stages.find(({ name }) => name === at)!.usual_probability;

  // An open deal needs someone from its organization. A reopened one can have someone who has moved since.
  const mainContact = deal && contacts.find(({ id }) => id === deal.contact_id);
  const hasMoved = !!deal && isOpen(deal.stage) && !!mainContact && mainContact.organization_id !== deal.organization_id;

  const before: Values = {
    name: deal?.name ?? "",
    organization: deal ? { id: deal.organization_id, name: deal.organization_name } : organization ? { id: organization.id, name: organization.name } : null,
    contact: deal && !hasMoved ? { id: deal.contact_id, name: deal.contact_name } : null,
    stage: deal?.stage ?? stage,
    value: deal ? String(deal.value) : "",
    probability: String(deal?.probability ?? usual(stage)),
    close_date: deal?.close_date ?? (isOpen(stage) ? "" : meta.today),
  };
  const form = useForm<Values>({ resolver: zodResolver(makeSchema(meta.today)), defaultValues: before });
  const { errors } = form.formState;
  const chosen = form.watch("organization");
  const chosenStage = form.watch("stage");
  // The expected date to go back to if the stage is changed to Won or Lost and then back again
  const expected = useRef(deal?.expected_close_date ?? (isOpen(stage) ? before.close_date : ""));

  /** What the backend sets by itself when a deal enters this stage. */
  const setsByItself = (to: Stage) => {
    if (deal && to === deal.stage) return { probability: String(deal.probability), close_date: deal.close_date };
    return { probability: String(usual(to)), close_date: isOpen(to) ? expected.current : meta.today };
  };

  const changeStage = (to: Stage) => {
    if (isOpen(chosenStage)) expected.current = form.getValues("close_date");
    const { probability, close_date } = setsByItself(to);
    form.setValue("stage", to, { shouldDirty: true });
    form.setValue("probability", probability, { shouldDirty: true });
    form.setValue("close_date", isOpen(chosenStage) && isOpen(to) ? expected.current : close_date, { shouldDirty: true });
    form.clearErrors(["stage", "probability", "close_date"]);
  };

  const people = contacts.filter(({ organization_id }) => chosen?.id != null && organization_id === chosen.id);

  /** Says where people with this name are, so that nobody is added twice by accident. */
  const noteFor = (name: string) =>
    contacts
      .filter((contact) => !people.includes(contact) && name.length > 1 && contact.name.toLowerCase().startsWith(name.toLowerCase()))
      .slice(0, 2)
      .map((contact) =>
        contact.organization_name
          ? `${contact.name} is at ${contact.organization_name}. To choose them, change their organization first.`
          : `${contact.name} has no organization. To choose them, set their organization first.`,
      );

  const toBody = (values: Values) => {
    const body: Record<string, unknown> = {};
    const add = (name: string, value: unknown, old: unknown) => {
      if (!deal || value !== old) body[name] = value;
    };
    add("name", values.name, deal?.name);
    if (values.organization!.id === null) body.new_organization_name = values.organization!.name;
    else add("organization_id", values.organization!.id, deal?.organization_id);
    if (values.contact!.id === null) body.new_contact_name = values.contact!.name;
    else add("contact_id", values.contact!.id, deal?.contact_id);
    add("stage", values.stage, deal?.stage);
    add("value", toNumber(values.value), deal?.value);
    // These two are sent only if they aren't what the stage brings by itself
    const own = deal && {
      probability: values.stage === deal.stage ? deal.probability : usual(values.stage),
      close_date: values.stage === deal.stage ? deal.close_date : isOpen(values.stage) ? deal.expected_close_date : meta.today,
    };
    if (isOpen(values.stage)) add("probability", toNumber(values.probability), own?.probability);
    add("close_date", values.close_date, own?.close_date);
    return body;
  };

  return (
    <FormDialog
      title={deal ? "Edit deal" : "Add deal"}
      submitLabel={deal ? "Save" : "Add deal"}
      form={form}
      fieldNames={{ organization_id: "organization", new_organization_name: "organization", contact_id: "contact", new_contact_name: "contact" }}
      onClose={onClose}
      save={async (values) => {
        const saved = await save.mutateAsync(toBody(values));
        if (!deal) toast.success(`${saved.deal.name} added.`);
        sayNewCustomer(saved);
      }}
    >
      <Field label="Name" error={errors.name?.message}>
        {(field) => <Input {...field} {...form.register("name")} />}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Organization" error={errors.organization?.message}>
          {(field) => (
            <Controller
              control={form.control}
              name="organization"
              render={({ field: { value, onChange } }) => (
                <RecordPicker
                  {...field}
                  canAdd
                  value={value}
                  options={organizations.data ?? []}
                  placeholder="Choose an organization"
                  onChange={(next) => {
                    onChange(next);
                    if (next?.id !== value?.id || next?.name !== value?.name) form.setValue("contact", null, { shouldDirty: true });
                    form.clearErrors("organization");
                  }}
                />
              )}
            />
          )}
        </Field>
        <Field
          label="Main contact"
          error={errors.contact?.message}
          hint={
            !chosen
              ? "Choose the organization first."
              : hasMoved && chosen.id === deal.organization_id
                ? `${deal.contact_name} is no longer at ${deal.organization_name}. Choose someone who is.`
                : undefined
          }
        >
          {(field) => (
            <Controller
              control={form.control}
              name="contact"
              render={({ field: { value, onChange } }) => (
                <RecordPicker
                  {...field}
                  canAdd
                  value={value}
                  options={people}
                  placeholder="Choose a contact"
                  noteFor={noteFor}
                  disabled={!chosen}
                  onChange={(next) => {
                    onChange(next);
                    form.clearErrors("contact");
                  }}
                />
              )}
            />
          )}
        </Field>
        <Field label="Stage" error={errors.stage?.message}>
          {(field) => (
            <Controller
              control={form.control}
              name="stage"
              render={({ field: { value, ref } }) => (
                <Select {...field} ref={ref} value={value} onChange={changeStage} options={STAGES.map((name) => ({ value: name, label: name }))} />
              )}
            />
          )}
        </Field>
        <Field label="Value in US dollars" error={errors.value?.message}>
          {(field) => <Input {...field} {...form.register("value")} className="num" inputMode="numeric" placeholder="12,500" />}
        </Field>
        <Field
          label="Probability of close, %"
          error={errors.probability?.message}
          hint={isOpen(chosenStage) ? <Explained term="What's this?">{PROBABILITY}</Explained> : `Always ${usual(chosenStage)}% for a deal that's ${chosenStage.toLowerCase()}.`}
        >
          {(field) => <Input {...field} {...form.register("probability")} className="num" inputMode="numeric" readOnly={!isOpen(chosenStage)} />}
        </Field>
        <Field label={isOpen(chosenStage) ? "Expected close date" : "Close date"} error={errors.close_date?.message}>
          {(field) => <Input {...field} {...form.register("close_date")} className="num" type="date" max="2100-12-31" />}
        </Field>
      </div>
    </FormDialog>
  );
}

/** Winning a deal makes its main contact a customer. */
export function sayNewCustomer({ new_customer }: SavedDeal) {
  if (new_customer) toast.success(`${new_customer.name} is now a customer.`);
}
