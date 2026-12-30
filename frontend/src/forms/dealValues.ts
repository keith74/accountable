import { z } from "zod";
import type { Contact, Deal, Meta, Named, Stage } from "../api/queries";
import type { Choice } from "../components/RecordPicker";
import { isOpen, STAGES } from "../lib/stages";
import { choice, day, requiredText, toNumber, wholeNumber } from "./checks";

// What the deal form starts with, checks and sends.

export const makeSchema = (today: string) =>
  z
    .object({
      name: requiredText("Enter a name."),
      organization: choice("Choose an organization."),
      contact: choice("Choose a main contact."),
      stage: z.enum(STAGES),
      value: wholeNumber(
        0,
        1_000_000_000,
        "Enter a value.",
        "Enter whole dollars, from 0 to 1,000,000,000.",
      ),
      probability: wholeNumber(
        0,
        100,
        "Enter a probability.",
        "Enter a whole number from 0 to 100.",
      ),
      close_date: day,
    })
    .refine(({ stage, close_date }) => isOpen(stage) || close_date <= today, {
      path: ["close_date"],
      message: "A closed deal's close date can't be in the future.",
    });

export type Values = {
  name: string;
  organization: Choice | null;
  contact: Choice | null;
  stage: Stage;
  value: string;
  probability: string;
  close_date: string;
};

export const usualProbability = (meta: Meta, stage: Stage) =>
  meta.stages.find(({ name }) => name === stage)!.usual_probability;

/** An open deal needs someone from its organization. A reopened one can have someone who has moved since. */
function hasMoved(deal: Deal, contacts: Contact[]) {
  const mainContact = contacts.find(({ id }) => id === deal.contact_id);
  return (
    isOpen(deal.stage) &&
    !!mainContact &&
    mainContact.organization_id !== deal.organization_id
  );
}

type Start = {
  deal?: Deal;
  organization?: Named;
  stage: Stage;
  meta: Meta;
  contacts: Contact[];
};

export function startingValues({
  deal,
  organization,
  stage,
  meta,
  contacts,
}: Start): Values {
  if (!deal)
    return {
      name: "",
      organization: organization
        ? { id: organization.id, name: organization.name }
        : null,
      contact: null,
      stage,
      value: "",
      probability: String(usualProbability(meta, stage)),
      close_date: isOpen(stage) ? "" : meta.today,
    };
  return {
    name: deal.name,
    organization: { id: deal.organization_id, name: deal.organization_name },
    contact: hasMoved(deal, contacts)
      ? null
      : { id: deal.contact_id, name: deal.contact_name },
    stage: deal.stage,
    value: String(deal.value),
    probability: String(deal.probability),
    close_date: deal.close_date,
  };
}

/** The expected close date, which a new deal at Won or Lost doesn't have yet. */
export const expectedDate = (before: Values, deal?: Deal) =>
  deal?.expected_close_date ?? (isOpen(before.stage) ? before.close_date : "");

/** What to know before choosing the main contact. */
export function contactHint(
  chosen: Choice | null,
  deal: Deal | undefined,
  contacts: Contact[],
) {
  if (!chosen) return "Choose the organization first.";
  if (deal && chosen.id === deal.organization_id && hasMoved(deal, contacts))
    return `${deal.contact_name} is no longer at ${deal.organization_name}. Choose someone who is.`;
}

/** Says where people with this name are, so that nobody is added twice by accident. */
export const notesFor = (
  name: string,
  contacts: Contact[],
  people: Contact[],
) =>
  contacts
    .filter(
      (contact) =>
        !people.includes(contact) &&
        name.length > 1 &&
        contact.name.toLowerCase().startsWith(name.toLowerCase()),
    )
    .slice(0, 2)
    .map((contact) =>
      contact.organization_name
        ? `${contact.name} is at ${contact.organization_name}. To choose them, change their organization first.`
        : `${contact.name} has no organization. To choose them, set their organization first.`,
    );

/** The probability and close date that a deal has once it's at this stage, if nobody changes them. */
function broughtBy(stage: Stage, deal: Deal, meta: Meta) {
  if (stage === deal.stage) return deal;
  return {
    probability: usualProbability(meta, stage),
    close_date: isOpen(stage) ? deal.expected_close_date : meta.today,
  };
}

/** What to send: everything for a new deal, and only what changed for one that exists. */
export function toBody(values: Values, meta: Meta, deal?: Deal) {
  const body: Record<string, unknown> = {};
  const add = (name: string, value: unknown, old: unknown) => {
    if (!deal || value !== old) body[name] = value;
  };
  add("name", values.name, deal?.name);
  if (values.organization!.id === null)
    body.new_organization_name = values.organization!.name;
  else add("organization_id", values.organization!.id, deal?.organization_id);
  if (values.contact!.id === null) body.new_contact_name = values.contact!.name;
  else add("contact_id", values.contact!.id, deal?.contact_id);
  add("stage", values.stage, deal?.stage);
  add("value", toNumber(values.value), deal?.value);
  // These two are sent only if they aren't what the stage brings by itself
  const own = deal && broughtBy(values.stage, deal, meta);
  if (isOpen(values.stage))
    add("probability", toNumber(values.probability), own?.probability);
  add("close_date", values.close_date, own?.close_date);
  return body;
}
