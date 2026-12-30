import { format } from "date-fns";
import { Check, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import {
  type DashboardData,
  type Entry,
  useDashboard,
  useMarkDone,
  useMeta,
} from "../api/queries";
import { Band } from "../charts/Band";
import { DealsWonBars } from "../charts/DealsWonBars";
import { Funnel } from "../charts/Funnel";
import { RevenueLine } from "../charts/RevenueLine";
import { ActivityDisc, entryText } from "../components/ActivityIcon";
import { Figure } from "../components/Figure";
import { LateLabel } from "../components/LateLabel";
import { PageTitle } from "../components/PageTitle";
import { ScreenState } from "../components/ScreenState";
import { Button } from "../components/ui/button";
import { toast } from "../components/ui/messages";
import { EXPECTED_REVENUE, Explained, Tooltip } from "../components/ui/tooltip";
import { DealForm } from "../forms/DealForm";
import { cn } from "../lib/cn";
import {
  daysLate,
  followUpState,
  formatDue,
  formatMonthAndYear,
  formatTime,
  parseDay,
} from "../lib/dates";
import { money, plural } from "../lib/money";

export function Dashboard() {
  const query = useDashboard();
  const meta = useMeta();
  const today = meta.data?.today;
  return (
    <>
      <PageTitle title="Dashboard">
        {today && (
          <span className="relative top-[3px] font-serif text-[21px] leading-none text-quiet">
            {format(parseDay(today), "EEEE, MMMM d")}
          </span>
        )}
      </PageTitle>
      <ScreenState
        query={{
          ...query,
          data: meta.data && query.data,
          error: query.error ?? meta.error,
          refetch: () => (meta.refetch(), query.refetch()),
        }}
      >
        {(data) => <Loaded data={data} today={today!} />}
      </ScreenState>
    </>
  );
}

function Loaded({ data, today }: { data: DashboardData; today: string }) {
  const hasDeals =
    data.stages.some(({ count }) => count) ||
    data.months.some(({ count }) => count) ||
    data.funnel[0]!.value > 0;
  const hasWins = data.months.some(({ count }) => count);
  const overdue = data.follow_ups.filter(
    (entry) => followUpState(entry.follow_up_on!, false, today) === "overdue",
  );

  return (
    <div className="grid grid-cols-1 gap-4">
      {!hasDeals && <FirstDeal />}

      <section className="panel" aria-label="Open pipeline">
        <dl className="mb-3.5 flex items-end gap-10">
          <Figure label="Open pipeline" main>
            {money(data.open_value)}
          </Figure>
          <Figure
            label={
              <Explained term="Expected revenue">{EXPECTED_REVENUE}</Explained>
            }
          >
            {money(data.expected)}
          </Figure>
          <Figure label="Deals won this month" className="ml-auto text-right">
            {data.won_count}
          </Figure>
          <Figure label="Revenue won this month" className="text-right">
            {money(data.won_revenue)}
          </Figure>
        </dl>
        <Band data={data} />
      </section>

      <div className="grid grid-cols-[1.3fr_1fr_1fr] gap-4">
        <Panel
          title="Follow-ups"
          flag={overdue.length ? `${overdue.length} overdue` : null}
          clear="Nothing overdue"
        >
          <FollowUps entries={data.follow_ups} today={today} />
        </Panel>

        <Panel
          title="Late deals"
          flag={
            data.late_deals.length ? `${data.late_deals.length} late` : null
          }
          clear="No late deals"
        >
          {data.late_deals.length ? (
            <ul>
              {data.late_deals.map((deal) => (
                <li key={deal.id}>
                  <Link
                    to={`/deals/${deal.id}`}
                    className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-[7px] hover:bg-page"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {deal.name}
                      </span>
                      <span className="block truncate text-[13px] text-quiet">
                        {deal.organization_name}
                      </span>
                    </span>
                    <span className="num text-right text-[12.5px] whitespace-nowrap">
                      {money(deal.value)}
                      <span className="block text-alert-dark">
                        {daysLate(deal.days_late)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-2 text-quiet">
              A deal shows here when it's still open after its expected close
              date.
            </p>
          )}
        </Panel>

        <Panel title="Recent activity">
          {data.recent.length ? (
            <ul>
              {data.recent.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 py-[7px]">
                  <ActivityDisc type={entry.type} />
                  <EntryText entry={entry}>
                    {entry.deal?.name ?? entry.contact.name},{" "}
                    {formatTime(entry.happened_at, today)}
                  </EntryText>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-2 text-quiet">
              Notes, calls, emails and stage changes show here as they happen.
            </p>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-[1.35fr_1fr] gap-4">
        <section className="panel" aria-label="Won by month">
          <h2>Won by month</h2>
          {hasWins ? (
            <>
              <p className="mt-3.5 mb-0.5 font-medium text-quiet">Revenue</p>
              <RevenueLine months={data.months} />
              <p className="mt-3.5 mb-0.5 font-medium text-quiet">Deals</p>
              <DealsWonBars months={data.months} />
              <MonthsTable months={data.months} />
            </>
          ) : (
            <p className="py-10 text-quiet">
              Nothing won in the past 12 months yet. Your first win starts the
              charts.
            </p>
          )}
        </section>
        <section className="panel" aria-label="Sales funnel">
          <h2>Sales funnel</h2>
          <p className="text-quiet">
            Value that reached each stage, past 12 months
          </p>
          <Funnel steps={data.funnel} />
        </section>
      </div>
    </div>
  );
}

function FirstDeal() {
  const [adding, setAdding] = useState(false);
  return (
    <section
      className="panel flex items-center justify-between gap-6 py-6"
      aria-label="Start here"
    >
      <div>
        <p className="font-serif text-[28px] leading-tight">
          Start with your first deal
        </p>
        <p className="mt-1 text-quiet">
          You can add its organization and main contact as you go. The dashboard
          fills in from there.
        </p>
      </div>
      <Button onClick={() => setAdding(true)}>
        <Plus size={16} aria-hidden />
        Add deal
      </Button>
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </section>
  );
}

/** A list that scrolls inside its own panel. Its count of what needs attention is always in view. */
function Panel({
  title,
  flag,
  clear,
  children,
}: {
  title: string;
  flag?: string | null;
  clear?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel" aria-label={title}>
      <div className="mb-2 flex items-center gap-2.5">
        <h2>{title}</h2>
        {flag ? (
          <LateLabel>{flag}</LateLabel>
        ) : (
          clear && <span className="text-[13px] text-quiet">{clear}</span>
        )}
      </div>
      <div
        className="-mx-2.5 h-[284px] overflow-y-auto px-2.5"
        role="group"
        aria-label={`${title} list`}
      >
        {children}
      </div>
    </section>
  );
}

/** What an entry says, linking to its deal or contact. Pointing at it, or reaching it with the keyboard, shows all of it. */
function EntryText({ entry, children }: { entry: Entry; children: ReactNode }) {
  return (
    <div className="min-w-0 flex-1">
      <Tooltip
        text={
          <span className="line-clamp-6 break-words">{entryText(entry)}</span>
        }
      >
        <Link
          to={
            entry.deal
              ? `/deals/${entry.deal.id}`
              : `/contacts/${entry.contact.id}`
          }
          className="block truncate rounded font-medium hover:underline focus-visible:-outline-offset-2"
        >
          {entryText(entry)}
        </Link>
      </Tooltip>
      <p className="truncate text-[13px] text-quiet">{children}</p>
    </div>
  );
}

const GROUPS = [
  { state: "overdue", name: "Overdue" },
  { state: "today", name: "Due today" },
  { state: "upcoming", name: "Upcoming" },
] as const;

function FollowUps({ entries, today }: { entries: Entry[]; today: string }) {
  const markDone = useMarkDone();
  if (!entries.length)
    return (
      <p className="py-2 text-quiet">
        Give a note, call or email a follow-up date and it shows here until it's
        done.
      </p>
    );

  return GROUPS.map(({ state, name }) => {
    const group = entries.filter(
      (entry) => followUpState(entry.follow_up_on!, false, today) === state,
    );
    if (!group.length) return null;
    return (
      <section key={state} aria-label={name} className="mb-2.5">
        <h3
          className={cn(
            "mb-0.5 text-[13px] font-semibold",
            state === "overdue" && "text-alert-dark",
          )}
        >
          {name}
        </h3>
        <ul>
          {group.map((entry) => (
            <li key={entry.id} className="flex items-center gap-3 py-[7px]">
              <button
                type="button"
                title="Mark done"
                aria-label={`Mark done: ${entry.description}`}
                disabled={
                  markDone.isPending && markDone.variables.id === entry.id
                }
                onClick={() =>
                  markDone.mutate(
                    { id: entry.id, done: true },
                    { onError: (error) => toast.error(error.message) },
                  )
                }
                className="grid size-[22px] shrink-0 place-items-center rounded-[7px] bg-page text-lost transition-colors hover:bg-new hover:text-ink"
              >
                <Check size={14} aria-hidden />
              </button>
              <EntryText entry={entry}>
                {[
                  entry.contact.name,
                  entry.deal?.name ?? entry.contact.organization_name,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </EntryText>
              <span
                className={cn(
                  "num text-[12.5px] whitespace-nowrap",
                  state === "overdue" ? "text-alert-dark" : "text-quiet",
                )}
              >
                {formatDue(entry.follow_up_on!, today)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

/** The charts' figures for a screen reader. */
function MonthsTable({ months }: { months: DashboardData["months"] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>Won by month</caption>
        <tbody>
          {months.map(({ month, revenue, count }) => (
            <tr key={month}>
              <th scope="row">{formatMonthAndYear(month)}</th>
              <td>{money(revenue)}</td>
              <td>{plural(count, "deal")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
