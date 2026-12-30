import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { type Deal, useDeals } from "../api/queries";
import { CloseDate } from "../components/CloseDate";
import { type Column, DataTable } from "../components/DataTable";
import { DeleteDialog } from "../components/DeleteDialog";
import { PageTitle } from "../components/PageTitle";
import { Empty, ScreenState } from "../components/ScreenState";
import { StageLabel } from "../components/StageLabel";
import { Button } from "../components/ui/button";
import { DealForm } from "../forms/DealForm";
import { money } from "../lib/money";
import { STAGES } from "../lib/stages";

const COLUMNS: Column<Deal>[] = [
  {
    name: "Name",
    value: (d) => d.name,
    show: (d) => (
      <Link to={`/deals/${d.id}`} className="hover:underline">
        {d.name}
      </Link>
    ),
    className: "max-w-[185px] break-words",
  },
  {
    name: "Organization",
    value: (d) => d.organization_name,
    show: (d) => (
      <Link
        to={`/organizations/${d.organization_id}`}
        className="hover:underline"
      >
        {d.organization_name}
      </Link>
    ),
    className: "max-w-[165px] break-words",
  },
  {
    name: "Main contact",
    value: (d) => d.contact_name,
    show: (d) => (
      <Link to={`/contacts/${d.contact_id}`} className="hover:underline">
        {d.contact_name}
      </Link>
    ),
    className: "max-w-[150px] break-words",
  },
  {
    name: "Stage",
    value: (d) => d.stage,
    show: (d) => <StageLabel stage={d.stage} />,
    order: STAGES,
  },
  {
    name: "Value",
    value: (d) => d.value,
    show: (d) => money(d.value),
    search: false,
    right: true,
    className: "num",
  },
  {
    name: "Probability",
    value: (d) => d.probability,
    show: (d) => `${d.probability}%`,
    search: false,
    right: true,
    className: "num",
  },
  {
    name: "Close date",
    value: (d) => d.close_date,
    show: (d) => <CloseDate deal={d} />,
    search: false,
  },
];

export function Deals() {
  const query = useDeals();
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const add = (
    <Button onClick={() => setEditing("new")}>
      <Plus size={16} aria-hidden />
      Add deal
    </Button>
  );

  return (
    <>
      <PageTitle title="Deals">{!!query.data?.length && add}</PageTitle>
      <ScreenState query={query}>
        {(deals) =>
          deals.length ? (
            <DataTable
              noun="deal"
              rows={deals}
              columns={COLUMNS}
              sortedBy="Close date"
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          ) : (
            <div className="panel">
              <Empty title="No deals yet" action={add}>
                Your potential sales go here, each with its value, its stage and
                the date you expect to close it.
              </Empty>
            </div>
          )
        }
      </ScreenState>
      {editing && (
        <DealForm
          deal={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteDialog
          kind="deals"
          record={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
