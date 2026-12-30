import { Pencil, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Deal, Kind, Named } from "../api/queries";
import { money } from "../lib/money";
import { NotFound } from "../pages/NotFound";
import { CloseDate } from "./CloseDate";
import { DeleteDialog } from "./DeleteDialog";
import { PageTitle } from "./PageTitle";
import { StageLabel } from "./StageLabel";
import { Button } from "./ui/button";

// The pieces that the three records' pages share.

/** Reads the record's ID from the address, or says there's nothing there. */
export function WithId({ children }: { children: (id: number) => ReactNode }) {
  const { id = "" } = useParams();
  // The key starts the page afresh for each record
  return /^\d{1,15}$/.test(id) ? (
    <div key={id}>{children(Number(id))}</div>
  ) : (
    <NotFound />
  );
}

type TitleProps = {
  kind: Kind;
  record: Named;
  form: (onClose: () => void) => ReactNode;
};

/** The record's name, a way back to its list, and Edit and Delete. */
export function RecordTitle({ kind, record, form }: TitleProps) {
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const navigate = useNavigate();
  const close = () => setOpen(null);
  return (
    <>
      <Link
        to={`/${kind}`}
        className="text-[13px] font-medium text-quiet capitalize hover:text-ink hover:underline"
      >
        {kind}
      </Link>
      <PageTitle title={record.name}>
        <Button variant="plain" onClick={() => setOpen("edit")}>
          <Pencil size={15} aria-hidden />
          Edit
        </Button>
        <Button variant="plain" onClick={() => setOpen("delete")}>
          <Trash2 size={15} aria-hidden />
          Delete
        </Button>
      </PageTitle>
      {open === "edit" && form(close)}
      {open === "delete" && (
        <DeleteDialog
          kind={kind}
          record={record}
          onClose={close}
          onDeleted={() => navigate(`/${kind}`, { replace: true })}
        />
      )}
    </>
  );
}

/** A record's details, as names and values. Blank ones say so. */
export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-3.5">
      {items.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-[13px] text-quiet">{name}</dt>
          <dd className="font-medium break-words">
            {value || <span className="font-normal text-quiet">Not set</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Section({
  title,
  count,
  action,
  children,
}: {
  title: string;
  count: number;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel" aria-label={title}>
      <div className="mb-2 flex min-h-8 items-center justify-between gap-4">
        <h2>
          {title}{" "}
          <span className="num ml-1 text-[13px] font-normal text-quiet">
            {count}
          </span>
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Deals in a record's page, each linking to its own. */
export function DealList({
  deals,
  show,
}: {
  deals: Deal[];
  show: "contact" | "organization";
}) {
  return (
    <ul className="grid grid-cols-1 gap-1">
      {[...deals]
        .sort(
          (a, b) =>
            Number(!!a.closed_on) - Number(!!b.closed_on) ||
            a.close_date.localeCompare(b.close_date) * (a.closed_on ? -1 : 1),
        )
        .map((deal) => (
          <li key={deal.id}>
            <Link
              to={`/deals/${deal.id}`}
              className="-mx-2 flex items-center gap-4 rounded-xl px-2 py-2 hover:bg-page"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {deal.name}
                </span>
                <span className="block truncate text-[13px] text-quiet">
                  {show === "contact"
                    ? deal.contact_name
                    : deal.organization_name}
                </span>
              </span>
              <StageLabel stage={deal.stage} />
              <span className="grid justify-items-end text-[13px]">
                <span className="num font-semibold">{money(deal.value)}</span>
                <CloseDate
                  deal={deal}
                  className="flex-row-reverse text-quiet"
                />
              </span>
            </Link>
          </li>
        ))}
    </ul>
  );
}
