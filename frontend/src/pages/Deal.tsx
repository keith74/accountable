import { Link } from "react-router";
import {
  type DealDetails,
  type SavedDeal,
  useDeal,
  useSave,
} from "../api/queries";
import { CloseDate } from "../components/CloseDate";
import { Details, RecordTitle, WithId } from "../components/Record";
import { ScreenState } from "../components/ScreenState";
import { Timeline } from "../components/Timeline";
import { toast } from "../components/ui/messages";
import { Select } from "../components/ui/select";
import {
  EXPECTED_REVENUE,
  Explained,
  PROBABILITY,
} from "../components/ui/tooltip";
import { DealForm, sayNewCustomer } from "../forms/DealForm";
import { expectedRevenue } from "../lib/board";
import { money } from "../lib/money";
import { isOpen, STAGE_COLORS, STAGES } from "../lib/stages";

const link = "text-negotiation-text hover:underline";

export const Deal = () => <WithId>{(id) => <DealPage id={id} />}</WithId>;

function DealPage({ id }: { id: number }) {
  const query = useDeal(id);
  return (
    <ScreenState query={query}>
      {(deal) => (
        <>
          <RecordTitle
            kind="deals"
            record={deal}
            form={(close) => <DealForm deal={deal} onClose={close} />}
          />
          <div className="grid grid-cols-[300px_minmax(0,1fr)] items-start gap-4">
            <section className="panel grid gap-4" aria-label="Details">
              <p className="num text-[32px] leading-none font-semibold tracking-[-0.05em] break-all">
                {money(deal.value)}
              </p>
              <StageControl deal={deal} />
              <Details
                items={[
                  [
                    isOpen(deal.stage) ? "Expected close date" : "Close date",
                    <CloseDate deal={deal} />,
                  ],
                  [
                    "Organization",
                    <Link
                      to={`/organizations/${deal.organization_id}`}
                      className={link}
                    >
                      {deal.organization_name}
                    </Link>,
                  ],
                  [
                    "Main contact",
                    <Link to={`/contacts/${deal.contact_id}`} className={link}>
                      {deal.contact_name}
                    </Link>,
                  ],
                ]}
              />
              <dl className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-[13px] text-quiet">
                    <Explained term="Probability">{PROBABILITY}</Explained>
                  </dt>
                  <dd className="num font-medium">{deal.probability}%</dd>
                </div>
                <div>
                  <dt className="text-[13px] text-quiet">
                    <Explained term="Expected revenue">
                      {EXPECTED_REVENUE}
                    </Explained>
                  </dt>
                  <dd className="num font-medium">
                    {money(expectedRevenue([deal]))}
                  </dd>
                </div>
              </dl>
            </section>
            <Timeline entries={deal.timeline} about={{ deal_id: id }} />
          </div>
        </>
      )}
    </ScreenState>
  );
}

/** Changes the stage straight away, with everything that goes with it. */
function StageControl({ deal }: { deal: DealDetails }) {
  const save = useSave<SavedDeal>("deals", deal.id);
  const colors = STAGE_COLORS[deal.stage];
  return (
    <div className="grid grid-cols-1 gap-1.5">
      <label htmlFor="stage" className="text-[13px] text-quiet">
        Stage
      </label>
      <Select
        id="stage"
        className={`${colors.fill} ${colors.text} font-semibold [&_svg]:text-current`}
        value={deal.stage}
        disabled={save.isPending}
        onChange={(stage) =>
          save.mutate(
            { stage },
            {
              onSuccess: sayNewCustomer,
              onError: (error) => toast.error(error.message),
            },
          )
        }
        options={STAGES.map((stage) => ({ value: stage, label: stage }))}
      />
    </div>
  );
}
