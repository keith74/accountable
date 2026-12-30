import { QueryClient } from "@tanstack/react-query";

export type LinkedDeal = { id: number; name: string };

/** The one kind of error the app deals with, whatever went wrong. */
export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  deals: LinkedDeal[];

  constructor(
    message: string,
    status = 0,
    fields: Record<string, string> = {},
    deals: LinkedDeal[] = [],
  ) {
    super(message);
    this.status = status;
    this.fields = fields;
    this.deals = deals;
  }
}

const unreachable = () =>
  new ApiError("Can't reach Accountable. Check that it's still running.");

/** Every request goes through here. */
export async function request<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  let reply: Response;
  let data: unknown;
  try {
    reply = await fetch(`/api${path}`, {
      method,
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (reply.status === 204) return undefined as T;
    data = await reply.json();
  } catch {
    // Either no reply at all, or one that isn't ours because the backend has stopped
    throw unreachable();
  }
  if (reply.ok) return data as T;
  const error = data as Partial<ApiError> | null;
  if (typeof error?.message !== "string") throw unreachable();
  throw new ApiError(error.message, reply.status, error.fields, error.deals);
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // The backend is on this computer, so being offline makes no difference, and trying again by itself wouldn't help
      queries: { networkMode: "always", retry: false },
      mutations: { networkMode: "always", retry: false },
    },
  });
}
