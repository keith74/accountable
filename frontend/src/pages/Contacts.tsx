import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { type Contact, type Status, useContacts } from "../api/queries";
import { type Column, DataTable } from "../components/DataTable";
import { DeleteDialog } from "../components/DeleteDialog";
import { PageTitle } from "../components/PageTitle";
import { Empty, ScreenState } from "../components/ScreenState";
import { StatusLabel } from "../components/StageLabel";
import { Button } from "../components/ui/button";
import { ContactForm } from "../forms/ContactForm";
import { cn } from "../lib/cn";
import { STATUS_NAMES, STATUSES } from "../lib/stages";

const COLUMNS: Column<Contact>[] = [
  {
    name: "Name",
    value: (c) => c.name,
    show: (c) => (
      <Link to={`/contacts/${c.id}`} className="hover:underline">
        {c.name}
      </Link>
    ),
    className: "max-w-[200px] break-words",
  },
  {
    name: "Organization",
    value: (c) => c.organization_name,
    show: (c) =>
      c.organization_id && (
        <Link
          to={`/organizations/${c.organization_id}`}
          className="hover:underline"
        >
          {c.organization_name}
        </Link>
      ),
    className: "max-w-[190px] break-words",
  },
  {
    name: "Job title",
    value: (c) => c.job_title,
    className: "max-w-[150px] break-words",
  },
  {
    name: "Email",
    value: (c) => c.email,
    show: (c) =>
      c.email && (
        <a
          href={`mailto:${c.email}`}
          className="block truncate text-negotiation-text hover:underline"
        >
          {c.email}
        </a>
      ),
    className: "max-w-[210px]",
  },
  {
    name: "Phone",
    value: (c) => c.phone,
    className: "num max-w-[150px] text-[13px] break-words",
  },
  {
    name: "Status",
    value: (c) => STATUS_NAMES[c.status],
    show: (c) => <StatusLabel status={c.status} />,
    order: STATUSES.map((status) => STATUS_NAMES[status]),
  },
];

export function Contacts() {
  const query = useContacts();
  const [status, setStatus] = useState<Status | "all">("all");
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const rows = useMemo(
    () =>
      (query.data ?? []).filter(
        (contact) => status === "all" || contact.status === status,
      ),
    [query.data, status],
  );
  const add = (
    <Button onClick={() => setEditing("new")}>
      <Plus size={16} aria-hidden />
      Add contact
    </Button>
  );

  return (
    <>
      <PageTitle title="Contacts">{!!query.data?.length && add}</PageTitle>
      <ScreenState query={query}>
        {(contacts) =>
          contacts.length ? (
            <DataTable
              noun="contact"
              rows={rows}
              columns={COLUMNS}
              sortedBy="Name"
              onEdit={setEditing}
              onDelete={setDeleting}
              filters={
                <div
                  role="group"
                  aria-label="Status"
                  className="flex gap-1 rounded-xl bg-page p-1"
                >
                  {(["all", ...STATUSES] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={status === option}
                      onClick={() => setStatus(option)}
                      className={cn(
                        "flex h-8 items-center gap-1.5 rounded-lg px-3 font-medium",
                        status === option
                          ? "bg-panel"
                          : "text-quiet hover:text-ink",
                      )}
                    >
                      {option === "all" ? "All" : STATUS_NAMES[option]}
                      <span className="num text-[12.5px]">
                        {
                          contacts.filter(
                            (contact) =>
                              option === "all" || contact.status === option,
                          ).length
                        }
                      </span>
                    </button>
                  ))}
                </div>
              }
            />
          ) : (
            <div className="panel">
              <Empty title="No contacts yet" action={add}>
                The people you deal with go here, from a first lead to a regular
                customer.
              </Empty>
            </div>
          )
        }
      </ScreenState>
      {editing && (
        <ContactForm
          contact={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteDialog
          kind="contacts"
          record={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
