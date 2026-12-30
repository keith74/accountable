import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { applyMove, type Move } from "../lib/board";
import { request } from "./client";

export type Stage =
  "New" | "Qualified" | "Proposal" | "Negotiation" | "Won" | "Lost";
export type Status = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";
export type Kind = "organizations" | "contacts" | "deals";
export type Named = { id: number; name: string };

export type Meta = {
  today: string;
  stages: { name: Stage; usual_probability: number; open: boolean }[];
};

export type Organization = Named & {
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
};

export type Contact = Named & {
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: Status;
  organization_id: number | null;
  organization_name: string | null;
};

export type Deal = Named & {
  organization_id: number;
  organization_name: string;
  contact_id: number;
  contact_name: string;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string;
  expected_close_date: string;
  closed_on: string | null;
  late: boolean;
  days_late: number;
  position: number;
};

export type Entry = {
  id: number;
  type: ActivityType | "stage";
  description: string | null;
  happened_at: string;
  follow_up_on: string | null;
  follow_up_done: boolean;
  from_stage: Stage | null;
  to_stage: Stage | null;
  /** The contact it was logged on, or the main contact of the deal it was logged on */
  contact: Named & { organization_name: string | null };
  /** Set only if it was logged on a deal */
  deal: Named | null;
};

export type OrganizationDetails = Organization & {
  contacts: Contact[];
  deals: Deal[];
};
export type ContactDetails = Contact & { deals: Deal[]; timeline: Entry[] };
export type DealDetails = Deal & { timeline: Entry[] };
export type SavedDeal = { deal: Deal; new_customer: Named | null };

export type Deletion = {
  contacts: number;
  deals: number;
  activities: number;
  won_revenue: number;
  blocking_deals: Named[];
};

export type DashboardData = {
  open_value: number;
  expected: number;
  won_revenue: number;
  won_count: number;
  stages: {
    stage: Stage;
    count: number;
    value: number;
    expected: number;
    late_count: number;
  }[];
  months: { month: string; revenue: number; count: number }[];
  funnel: { stage: Stage; value: number }[];
  follow_ups: Entry[];
  late_deals: Deal[];
  recent: Entry[];
};

// Loading. A list and a record share the start of their key, so that one call can refresh both.

const load = <T>(...key: (string | number)[]) => ({
  queryKey: key,
  queryFn: () => request<T>("GET", `/${key.join("/")}`),
});

export const useMeta = () => useQuery(load<Meta>("meta"));
export const useDashboard = () => useQuery(load<DashboardData>("dashboard"));
export const useOrganizations = () =>
  useQuery(load<Organization[]>("organizations"));
export const useContacts = () => useQuery(load<Contact[]>("contacts"));
export const useDeals = () => useQuery(load<Deal[]>("deals"));
export const useOrganization = (id: number) =>
  useQuery(load<OrganizationDetails>("organizations", id));
export const useContact = (id: number) =>
  useQuery(load<ContactDetails>("contacts", id));
export const useDeal = (id: number) => useQuery(load<DealDetails>("deals", id));

/** What deleting a record would affect. Always asked again, so the numbers in the dialog are current. */
export const useDeletion = (kind: Kind, id: number) =>
  useQuery({ ...load<Deletion>(kind, id, "deletion"), gcTime: 0 });

// Saving. Almost every change shows up on several screens, so everything on show is loaded again after one.

const refresh = (client: QueryClient) => client.invalidateQueries();

/** Adds a record, or changes the one with this ID. */
export function useSave<Saved>(kind: Kind | "activities", id?: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: object) =>
      id === undefined
        ? request<Saved>("POST", `/${kind}`, body)
        : request<Saved>("PATCH", `/${kind}/${id}`, body),
    onSuccess: () => refresh(client),
  });
}

/** Deletes a record. `onDeleted` runs first, so that its page can close before everything else is loaded again. */
export function useDelete(
  kind: Kind | "activities",
  id: number,
  onDeleted?: () => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => request<void>("DELETE", `/${kind}/${id}`),
    onSuccess: () => {
      onDeleted?.();
      const isDeleted = (key: readonly unknown[]) =>
        key[0] === kind && key[1] === id;
      return client.invalidateQueries({
        predicate: (query) => !isDeleted(query.queryKey),
      });
    },
  });
}

export function useMarkDone() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      request<Entry>("PATCH", `/activities/${id}`, { follow_up_done: done }),
    onSuccess: () => refresh(client),
  });
}

const MOVES = ["move"];

/**
 * Moves a card on the pipeline. The board changes straight away, and the moves are sent one at a time, in order.
 * If one fails the board goes back to how it was before it, with any moves made since.
 */
export function useMoveDeal(
  onSaved: (saved: SavedDeal) => void,
  onFailed: (error: Error, move: Move) => void,
) {
  const client = useQueryClient();
  const key = ["deals"];
  return useMutation({
    mutationKey: MOVES,
    // Moves that share a scope wait for each other
    scope: { id: "moves" },
    mutationFn: ({ id, ...to }: Move) =>
      request<SavedDeal>("POST", `/deals/${id}/move`, to),
    onMutate: async (move) => {
      // A list that was asked for before this move mustn't overwrite it
      await client.cancelQueries({ queryKey: key, exact: true });
      const before = client.getQueryData<Deal[]>(key);
      const meta = client.getQueryData<Meta>(["meta"]);
      if (before && meta)
        client.setQueryData(key, applyMove(before, move, meta));
      return { before, meta };
    },
    onSuccess: onSaved,
    onError: (error, move, context) => {
      if (context?.before && context.meta) {
        const since = client
          .getMutationCache()
          .findAll({ mutationKey: MOVES, status: "pending" })
          .map((mutation) => mutation.state.variables as Move)
          .filter((other) => other !== move);
        client.setQueryData(
          key,
          since.reduce(
            (deals, other) => applyMove(deals, other, context.meta!),
            context.before,
          ),
        );
      }
      onFailed(error, move);
    },
    onSettled: () => {
      // Load everything again after the last move only, so that the cards don't jump about in between
      if (client.isMutating({ mutationKey: MOVES }) === 1)
        return refresh(client);
    },
  });
}
