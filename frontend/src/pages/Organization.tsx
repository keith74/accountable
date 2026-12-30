import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useOrganization } from "../api/queries";
import {
  DealList,
  Details,
  RecordTitle,
  Section,
  WithId,
} from "../components/Record";
import { ScreenState } from "../components/ScreenState";
import { StatusLabel } from "../components/StageLabel";
import { Button } from "../components/ui/button";
import { Website } from "../components/Website";
import { ContactForm } from "../forms/ContactForm";
import { DealForm } from "../forms/DealForm";
import { OrganizationForm } from "../forms/OrganizationForm";
import { money } from "../lib/money";

export const Organization = () => (
  <WithId>{(id) => <OrganizationPage id={id} />}</WithId>
);

function OrganizationPage({ id }: { id: number }) {
  const query = useOrganization(id);
  const [adding, setAdding] = useState<"contact" | "deal" | null>(null);
  const add = (what: "contact" | "deal") => (
    <Button variant="plain" size="small" onClick={() => setAdding(what)}>
      <Plus size={15} aria-hidden />
      Add {what}
    </Button>
  );

  return (
    <ScreenState query={query}>
      {(organization) => (
        <>
          <RecordTitle
            kind="organizations"
            record={organization}
            form={(close) => (
              <OrganizationForm organization={organization} onClose={close} />
            )}
          />
          <div className="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-4">
            <section className="panel" aria-label="Details">
              <Details
                items={[
                  [
                    "Open value",
                    <span className="num text-[24px] font-semibold">
                      {money(organization.open_value)}
                    </span>,
                  ],
                  ["Industry", organization.industry],
                  [
                    "Website",
                    organization.website && (
                      <Website address={organization.website} />
                    ),
                  ],
                  [
                    "Notes",
                    organization.notes && (
                      <span className="font-normal whitespace-pre-line">
                        {organization.notes}
                      </span>
                    ),
                  ],
                ]}
              />
            </section>
            <div className="grid grid-cols-1 gap-4">
              <Section
                title="Deals"
                count={organization.deals.length}
                action={add("deal")}
              >
                {organization.deals.length ? (
                  <DealList deals={organization.deals} show="contact" />
                ) : (
                  <p className="py-3 text-quiet">No deals with them yet.</p>
                )}
              </Section>
              <Section
                title="Contacts"
                count={organization.contacts.length}
                action={add("contact")}
              >
                {organization.contacts.length ? (
                  <ul className="grid grid-cols-1 gap-1">
                    {organization.contacts.map((contact) => (
                      <li key={contact.id}>
                        <Link
                          to={`/contacts/${contact.id}`}
                          className="-mx-2 flex items-center gap-4 rounded-xl px-2 py-2 hover:bg-page"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">
                              {contact.name}
                            </span>
                            <span className="block truncate text-[13px] text-quiet">
                              {contact.job_title}
                            </span>
                          </span>
                          <StatusLabel status={contact.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="py-3 text-quiet">Nobody here yet.</p>
                )}
              </Section>
            </div>
          </div>
          {adding === "contact" && (
            <ContactForm
              organization={organization}
              onClose={() => setAdding(null)}
            />
          )}
          {adding === "deal" && (
            <DealForm
              organization={organization}
              onClose={() => setAdding(null)}
            />
          )}
        </>
      )}
    </ScreenState>
  );
}
