import { ArrowRight, Mail, Phone, StickyNote } from "lucide-react";
import type { Entry } from "../api/queries";

const ICONS = { note: StickyNote, call: Phone, email: Mail, stage: ArrowRight };

export function ActivityIcon({ type }: { type: Entry["type"] }) {
  const Icon = ICONS[type];
  return <Icon size={16} strokeWidth={1.8} className="shrink-0" aria-hidden />;
}

/** The icon in a pale circle, at the start of an entry. */
export const ActivityDisc = ({ type }: { type: Entry["type"] }) => (
  <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-page">
    <ActivityIcon type={type} />
  </span>
);

/** What an entry says. A stage change has no description of its own. */
export const entryText = (entry: Entry) =>
  entry.description ?? `Moved from ${entry.from_stage} to ${entry.to_stage}`;
