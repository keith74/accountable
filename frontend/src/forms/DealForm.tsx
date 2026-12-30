import { zodResolver } from "@hookform/resolvers/zod";
import { useRef } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  type Contact,
  type Deal,
  type Meta,
  type Named,
  type SavedDeal,
  type Stage,
  useContacts,
  useMeta,
  useOrganizations,
  useSave,
} from "../api/queries";
import { Field, FormDialog } from "../components/FormDialog";
import { RecordPicker } from "../components/RecordPicker";
import { Input } from "../components/ui/input";
import { toast } from "../components/ui/messages";
import { Select } from "../components/ui/select";
import { Explained, PROBABILITY } from "../components/ui/tooltip";
import { isOpen, STAGES } from "../lib/stages";
import {
  contactHint,
  expectedDate,
  makeSchema,
  notesFor,
  startingValues,
  toBody,
  usualProbability,
  type Values,
} from "./dealValues";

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
  return (
    <LoadedDealForm {...props} meta={meta.data} contacts={contacts.data} />
  );
}

function LoadedDealForm({
  deal,
  organization,
  stage = "New",
  onClose,
  meta,
  contacts,
}: Props & { meta: Meta; contacts: Contact[] }) {
  const organizations = useOrganizations();
  const save = useSave<SavedDeal>("deals", deal?.id);
  const before = startingValues({ deal, organization, stage, meta, contacts });
  const form = useForm<Values>({
    resolver: zodResolver(makeSchema(meta.today)),
    defaultValues: before,
  });
  const { errors } = form.formState;
  const [chosen, chosenStage] = useWatch({
    control: form.control,
    name: ["organization", "stage"],
  });
  // The expected date to go back to if the stage is changed to Won or Lost and then back again
  const expected = useRef(expectedDate(before, deal));

  /** What the backend sets by itself when a deal enters this stage. */
  const setsByItself = (to: Stage) => {
    if (deal && to === deal.stage)
      return {
        probability: String(deal.probability),
        close_date: deal.close_date,
      };
    return {
      probability: String(usualProbability(meta, to)),
      close_date: isOpen(to) ? expected.current : meta.today,
    };
  };

  const changeStage = (to: Stage) => {
    if (isOpen(chosenStage)) expected.current = form.getValues("close_date");
    const { probability, close_date } = setsByItself(to);
    form.setValue("stage", to, { shouldDirty: true });
    form.setValue("probability", probability, { shouldDirty: true });
    form.setValue(
      "close_date",
      isOpen(chosenStage) && isOpen(to) ? expected.current : close_date,
      { shouldDirty: true },
    );
    form.clearErrors(["stage", "probability", "close_date"]);
  };

  const people = contacts.filter(
    ({ organization_id }) =>
      chosen?.id != null && organization_id === chosen.id,
  );

  return (
    <FormDialog
      title={deal ? "Edit deal" : "Add deal"}
      submitLabel={deal ? "Save" : "Add deal"}
      form={form}
      fieldNames={{
        organization_id: "organization",
        new_organization_name: "organization",
        contact_id: "contact",
        new_contact_name: "contact",
      }}
      onClose={onClose}
      save={async (values) => {
        const saved = await save.mutateAsync(toBody(values, meta, deal));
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
                    if (next?.id !== value?.id || next?.name !== value?.name)
                      form.setValue("contact", null, { shouldDirty: true });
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
          hint={contactHint(chosen, deal, contacts)}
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
                  noteFor={(name) => notesFor(name, contacts, people)}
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
                <Select
                  {...field}
                  ref={ref}
                  value={value}
                  onChange={changeStage}
                  options={STAGES.map((name) => ({ value: name, label: name }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="Value in US dollars" error={errors.value?.message}>
          {(field) => (
            <Input
              {...field}
              {...form.register("value")}
              className="num"
              inputMode="numeric"
              placeholder="12,500"
            />
          )}
        </Field>
        <Field
          label="Probability of close, %"
          error={errors.probability?.message}
          hint={
            isOpen(chosenStage) ? (
              <Explained term="What's this?">{PROBABILITY}</Explained>
            ) : (
              `Always ${usualProbability(meta, chosenStage)}% for a deal that's ${chosenStage.toLowerCase()}.`
            )
          }
        >
          {(field) => (
            <Input
              {...field}
              {...form.register("probability")}
              className="num"
              inputMode="numeric"
              readOnly={!isOpen(chosenStage)}
            />
          )}
        </Field>
        <Field
          label={isOpen(chosenStage) ? "Expected close date" : "Close date"}
          error={errors.close_date?.message}
        >
          {(field) => (
            <Input
              {...field}
              {...form.register("close_date")}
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

/** Winning a deal makes its main contact a customer. */
export function sayNewCustomer({ new_customer }: SavedDeal) {
  if (new_customer) toast.success(`${new_customer.name} is now a customer.`);
}
