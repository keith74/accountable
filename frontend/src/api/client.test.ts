import { MutationObserver } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { ApiError, createQueryClient, request } from "./client";

const reply = (body: string, status: number) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body, { status })),
  );
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => expect.unreachable(),
    (error: ApiError) => error,
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("a wrong field comes with its message", async () => {
  reply(
    JSON.stringify({
      message: "Check the highlighted fields.",
      fields: { name: "Enter a name." },
      deals: [],
    }),
    422,
  );
  const error = await failure(request("POST", "/deals", {}));
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 422,
    message: "Check the highlighted fields.",
    fields: { name: "Enter a name." },
  });
});

test("a refused change comes with the deals behind it", async () => {
  reply(
    JSON.stringify({
      message: "Dana is on a deal.",
      fields: {},
      deals: [{ id: 4, name: "Taproom refit" }],
    }),
    409,
  );
  expect(await failure(request("DELETE", "/contacts/1"))).toMatchObject({
    status: 409,
    deals: [{ id: 4, name: "Taproom refit" }],
  });
});

test("no reply, and a reply that isn't ours, both say Accountable can't be reached", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))),
  );
  expect((await failure(request("GET", "/meta"))).message).toBe(
    "Can't reach Accountable. Check that it's still running.",
  );
  for (const body of ["", "<html>Bad gateway</html>", "null", "{}"]) {
    reply(body, 500);
    expect((await failure(request("GET", "/meta"))).message).toBe(
      "Can't reach Accountable. Check that it's still running.",
    );
  }
});

test("a deletion has nothing in its reply", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 204 })),
  );
  expect(await request("DELETE", "/deals/1")).toBeUndefined();
});

test("loading and saving still work when the browser says it's offline", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  window.dispatchEvent(new Event("offline"));
  const client = createQueryClient();
  expect(
    await client.fetchQuery({ queryKey: ["a"], queryFn: async () => "loaded" }),
  ).toBe("loaded");
  const save = new MutationObserver(client, {
    mutationFn: async () => "saved",
  });
  expect(await save.mutate()).toBe("saved");
  window.dispatchEvent(new Event("online"));
});
