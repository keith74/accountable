import { QueryClientProvider } from "@tanstack/react-query";
import { render as plainRender } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { createQueryClient } from "../api/client";
import type { Contact, Deal, Meta } from "../api/queries";

export const TODAY = "2027-03-10";

/** Renders with everything the app's own starting point provides. */
export function render(children: ReactNode) {
  const client = createQueryClient();
  return {
    client,
    ...plainRender(
      <QueryClientProvider client={client}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

type Reply = unknown | ((body: unknown) => unknown);

/** Answers requests such as "GET /deals". Returns the changes that were sent. */
export function answer(replies: Record<string, Reply>) {
  const sent: { request: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (address: string, { method = "GET", body }: RequestInit = {}) => {
      const request = `${method} ${address.replace("/api", "")}`;
      const parsed = body ? JSON.parse(String(body)) : undefined;
      if (method !== "GET") sent.push({ request, body: parsed });
      const reply = replies[request];
      if (reply === undefined) throw new Error(`Nothing answers ${request}`);
      const data = await (typeof reply === "function" ? reply(parsed) : reply);
      return data instanceof Response ? data : new Response(JSON.stringify(data), { status: 200 });
    }),
  );
  return sent;
}

export const refuse = (status: number, message: string, fields = {}, deals: unknown[] = []) =>
  new Response(JSON.stringify({ message, fields, deals }), { status });

export const meta: Meta = {
  today: TODAY,
  stages: [
    { name: "New", usual_probability: 10, open: true },
    { name: "Qualified", usual_probability: 25, open: true },
    { name: "Proposal", usual_probability: 50, open: true },
    { name: "Negotiation", usual_probability: 75, open: true },
    { name: "Won", usual_probability: 100, open: false },
    { name: "Lost", usual_probability: 0, open: false },
  ],
};

export const contact = (id: number, name: string, organization: [number, string] | null, more: Partial<Contact> = {}): Contact => ({
  id,
  name,
  organization_id: organization?.[0] ?? null,
  organization_name: organization?.[1] ?? null,
  status: "lead",
  email: null,
  phone: null,
  job_title: null,
  ...more,
});

export const deal = (id: number, more: Partial<Deal> = {}): Deal => ({
  id,
  name: `Deal ${id}`,
  organization_id: 1,
  organization_name: "Coastline Outfitters",
  contact_id: 1,
  contact_name: "Dana Reyes",
  stage: "New",
  value: 1000,
  probability: 10,
  close_date: "2027-04-01",
  expected_close_date: "2027-04-01",
  closed_on: null,
  late: false,
  days_late: 0,
  position: 0,
  ...more,
});
