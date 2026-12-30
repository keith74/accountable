import type { ActivityType, Stage, Status } from "../api/queries";

export const STAGES: Stage[] = [
  "New",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
];
export const OPEN_STAGES = STAGES.slice(0, 4);
export const isOpen = (stage: Stage) => OPEN_STAGES.includes(stage);

/** A stage has the same colors on every screen. `text` is what's readable on top of `fill`. */
export const STAGE_COLORS: Record<
  Stage,
  { fill: string; text: string; soft: string; small: string }
> = {
  New: {
    fill: "bg-new",
    text: "text-ink",
    soft: "bg-new-soft",
    small: "text-new-text",
  },
  Qualified: {
    fill: "bg-qualified",
    text: "text-ink",
    soft: "bg-qualified-soft",
    small: "text-qualified-text",
  },
  Proposal: {
    fill: "bg-proposal",
    text: "text-ink",
    soft: "bg-proposal-soft",
    small: "text-proposal-text",
  },
  Negotiation: {
    fill: "bg-negotiation",
    text: "text-white",
    soft: "bg-negotiation-soft",
    small: "text-negotiation-text",
  },
  Won: {
    fill: "bg-won",
    text: "text-white",
    soft: "bg-won-soft",
    small: "text-won-text",
  },
  Lost: {
    fill: "bg-lost",
    text: "text-ink",
    soft: "bg-lost-soft",
    small: "text-lost-text",
  },
};

/** The same color, for SVG. */
export const stageFill = (stage: Stage) =>
  `var(--color-${stage.toLowerCase()})`;

export const STATUSES: Status[] = ["lead", "qualified", "customer"];
export const STATUS_NAMES: Record<Status, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export const ACTIVITY_TYPES: ActivityType[] = ["note", "call", "email"];
export const ACTIVITY_NAMES: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
};
