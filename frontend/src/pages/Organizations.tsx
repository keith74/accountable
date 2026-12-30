import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { type Organization, useOrganizations } from "../api/queries";
import { type Column, DataTable } from "../components/DataTable";
import { DeleteDialog } from "../components/DeleteDialog";
import { PageTitle } from "../components/PageTitle";
import { Empty, ScreenState } from "../components/ScreenState";
import { Button } from "../components/ui/button";
import { OrganizationForm } from "../forms/OrganizationForm";
import { money } from "../lib/money";
import { showWebsite, Website } from "../components/Website";

const COLUMNS: Column<Organization>[] = [
  {
    name: "Name",
    value: (o) => o.name,
    show: (o) => (
      <Link to={`/organizations/${o.id}`} className="hover:underline">
        {o.name}
      </Link>
    ),
    className: "max-w-[260px] break-words",
  },
  {
    name: "Industry",
    value: (o) => o.industry,
    className: "max-w-[180px] break-words",
  },
  {
    name: "Website",
    value: (o) => showWebsite(o.website),
    show: (o) => <Website address={o.website} />,
    className: "max-w-[230px]",
  },
  {
    name: "Contacts",
    value: (o) => o.contact_count,
    search: false,
    right: true,
    className: "num",
  },
  {
    name: "Open deals",
    value: (o) => o.open_deal_count,
    search: false,
    right: true,
    className: "num",
  },
  {
    name: "Open value",
    value: (o) => o.open_value,
    show: (o) => money(o.open_value),
    search: false,
    right: true,
    className: "num",
  },
];

export function Organizations() {
  const query = useOrganizations();
  const [editing, setEditing] = useState<Organization | "new" | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);
  const add = (
    <Button onClick={() => setEditing("new")}>
      <Plus size={16} aria-hidden />
      Add organization
    </Button>
  );

  return (
    <>
      <PageTitle title="Organizations">{!!query.data?.length && add}</PageTitle>
      <ScreenState query={query}>
        {(organizations) =>
          organizations.length ? (
            <DataTable
              noun="organization"
              rows={organizations}
              columns={COLUMNS}
              sortedBy="Name"
              onEdit={setEditing}
              onDelete={setDeleting}
            />
          ) : (
            <div className="panel">
              <Empty title="No organizations yet" action={add}>
                The companies you do business with go here, each with its
                contacts and deals.
              </Empty>
            </div>
          )
        }
      </ScreenState>
      {editing && (
        <OrganizationForm
          organization={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteDialog
          kind="organizations"
          record={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
