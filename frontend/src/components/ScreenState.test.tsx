import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ApiError } from "../api/client";
import { render } from "../test/render";
import { Empty, ScreenState } from "./ScreenState";

const show = (query: { data?: string; error?: Error }, refetch = vi.fn()) => {
  render(
    <ScreenState
      query={{
        data: undefined,
        error: null,
        isFetching: false,
        refetch,
        ...query,
      }}
    >
      {(data) => <p>Here is {data}</p>}
    </ScreenState>,
  );
  return refetch;
};

test("loading", () => {
  show({});
  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
});

test("normal", () => {
  show({ data: "the list" });
  expect(screen.getByText("Here is the list")).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("failed says what went wrong, and can be tried again", async () => {
  const refetch = show({ error: new ApiError("Can't reach Accountable.") });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Can't reach Accountable.",
  );
  await userEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(refetch).toHaveBeenCalledOnce();
});

test("failing to refresh keeps what's there, and says it may be out of date", () => {
  show({ data: "the list", error: new ApiError("Can't reach Accountable.") });
  expect(screen.getByText("Here is the list")).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Can't reach Accountable. What's below may be out of date.",
  );
});

test("a record that no longer exists has nothing to retry", () => {
  show({
    data: "the old record",
    error: new ApiError(
      "This deal doesn't exist. It may have been deleted.",
      404,
    ),
  });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "This deal doesn't exist. It may have been deleted.",
  );
  expect(screen.queryByText("Here is the old record")).not.toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("empty says what goes here, with a button to add the first one", async () => {
  const add = vi.fn();
  render(
    <Empty
      title="No deals yet"
      action={<button onClick={add}>Add deal</button>}
    >
      Your potential sales go here.
    </Empty>,
  );
  expect(screen.getByText("Your potential sales go here.")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
  expect(add).toHaveBeenCalledOnce();
});
