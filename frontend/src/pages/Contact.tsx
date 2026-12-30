import { Link } from "react-router";
import { useContact } from "../api/queries";
import {
  DealList,
  Details,
  RecordTitle,
  Section,
  WithId,
} from "../components/Record";
import { ScreenState } from "../components/ScreenState";
import { StatusLabel } from "../components/StageLabel";
import { Timeline } from "../components/Timeline";
import { ContactForm } from "../forms/ContactForm";

const link = "text-negotiation-text hover:underline";

export const Contact = () => <WithId>{(id) => <ContactPage id={id} />}</WithId>;

function ContactPage({ id }: { id: number }) {
  const query = useContact(id);
  return (
    <ScreenState query={query}>
      {(contact) => (
        <>
          <RecordTitle
            kind="contacts"
            record={contact}
            form={(close) => <ContactForm contact={contact} onClose={close} />}
          />
          <div className="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-4">
            <section className="panel" aria-label="Details">
              <Details
                items={[
                  ["Status", <StatusLabel status={contact.status} />],
                  [
                    "Organization",
                    contact.organization_id && (
                      <Link
                        to={`/organizations/${contact.organization_id}`}
                        className={link}
                      >
                        {contact.organization_name}
                      </Link>
                    ),
                  ],
                  ["Job title", contact.job_title],
                  [
                    "Email",
                    contact.email && (
                      <a href={`mailto:${contact.email}`} className={link}>
                        {contact.email}
                      </a>
                    ),
                  ],
                  [
                    "Phone",
                    contact.phone && (
                      <a
                        href={`tel:${contact.phone}`}
                        className={`num ${link}`}
                      >
                        {contact.phone}
                      </a>
                    ),
                  ],
                ]}
              />
            </section>
            <div className="grid grid-cols-1 gap-4">
              <Section title="Deals" count={contact.deals.length}>
                {contact.deals.length ? (
                  <DealList deals={contact.deals} show="organization" />
                ) : (
                  <p className="py-3 text-quiet">
                    They aren't the main contact on any deal.
                  </p>
                )}
              </Section>
              <Timeline
                entries={contact.timeline}
                about={{ contact_id: id }}
                showDeals
              />
            </div>
          </div>
        </>
      )}
    </ScreenState>
  );
}
