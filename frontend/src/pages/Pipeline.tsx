import { Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import {
  type Deal,
  type Stage,
  useDeals,
  useMeta,
  useMoveDeal,
} from "../api/queries";
import { Board } from "../board/Board";
import { PageTitle } from "../components/PageTitle";
import { Empty, ScreenState } from "../components/ScreenState";
import { Figure } from "../components/Figure";
import { Button } from "../components/ui/button";
import { toast } from "../components/ui/messages";
import { EXPECTED_REVENUE, Explained } from "../components/ui/tooltip";
import { DealForm, sayNewCustomer } from "../forms/DealForm";
import { totals } from "../lib/board";
import { money } from "../lib/money";
import { isOpen } from "../lib/stages";

export function Pipeline() {
  const query = useDeals();
  const meta = useMeta();
  const navigate = useNavigate();
  const [addingAt, setAddingAt] = useState<Stage | null>(null);
  const move = useMoveDeal(sayNewCustomer, (error, { id }) => {
    const name = query.data?.find((deal) => deal.id === id)?.name ?? "The deal";
    toast.error(`${name} went back to where it was. ${error.message}`);
  });
  const open = useCallback(
    (id: number) => navigate(`/deals/${id}`),
    [navigate],
  );

  return (
    <div className="flex min-h-[calc(100vh-52px)] flex-col">
      <PageTitle title="Pipeline" />
      <ScreenState
        query={{
          ...query,
          data: meta.data && query.data,
          error: query.error ?? meta.error,
          refetch: () => (meta.refetch(), query.refetch()),
        }}
      >
        {(deals) =>
          deals.length ? (
            <>
              <OpenFigures deals={deals} />
              <Board
                deals={deals}
                today={meta.data!.today}
                onMove={move.mutate}
                onAdd={setAddingAt}
                onOpen={open}
              />
            </>
          ) : (
            <div className="panel">
              <Empty
                title="Nothing in the pipeline yet"
                action={
                  <Button onClick={() => setAddingAt("New")}>
                    <Plus size={16} aria-hidden />
                    Add deal
                  </Button>
                }
              >
                Each deal is a card here. Drag it from column to column as the
                sale moves along.
              </Empty>
            </div>
          )
        }
      </ScreenState>
      {addingAt && (
        <DealForm stage={addingAt} onClose={() => setAddingAt(null)} />
      )}
    </div>
  );
}

function OpenFigures({ deals }: { deals: Deal[] }) {
  const { count, value, expected } = totals(
    deals.filter((deal) => isOpen(deal.stage)),
  );
  return (
    <dl className="mb-3.5 flex items-end gap-10" aria-label="Open deals">
      <Figure label="Total value of open deals" main>
        {money(value)}
      </Figure>
      <Figure
        label={
          <Explained term="Expected revenue">{EXPECTED_REVENUE}</Explained>
        }
      >
        {money(expected)}
      </Figure>
      <Figure label="Open deals">{count}</Figure>
    </dl>
  );
}
