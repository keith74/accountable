import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { expect, test, vi } from "vitest";
import { ApiError } from "../api/client";
import { render } from "../test/render";
import { Field, FormDialog } from "./FormDialog";
import { Input } from "./ui/input";

const onClose = vi.fn();
const save = vi.fn();

function Example() {
  const form = useForm({ defaultValues: { name: "Before" } });
  return (
    <FormDialog
      title="Edit"
      form={form}
      submitLabel="Save"
      save={save}
      onClose={onClose}
    >
      <Field label="Name" error={form.formState.errors.name?.message}>
        {(field) => <Input {...field} {...form.register("name")} />}
      </Field>
    </FormDialog>
  );
}

function show() {
  onClose.mockReset();
  save.mockReset();
  render(<Example />);
  return screen.getByLabelText("Name");
}

test("closing without changes doesn't ask", async () => {
  show();
  await userEvent.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalledOnce();
});

test.each([
  ["Escape", () => userEvent.keyboard("{Escape}")],
  [
    "Cancel",
    () => userEvent.click(screen.getByRole("button", { name: "Cancel" })),
  ],
  [
    "the X",
    () => userEvent.click(screen.getByRole("button", { name: "Close" })),
  ],
])("closing with changes by %s asks first", async (_, close) => {
  const name = show();
  await userEvent.type(name, " and after");
  await close();
  expect(
    screen.getByRole("alertdialog", { name: "Discard your changes?" }),
  ).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(onClose).not.toHaveBeenCalled();
  expect(name).toHaveValue("Before and after");
  await close();
  await userEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(onClose).toHaveBeenCalledOnce();
});

test("a save closes the form", async () => {
  await userEvent.type(show(), "!");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(save).toHaveBeenCalledWith({ name: "Before!" });
  expect(onClose).toHaveBeenCalledOnce();
});

test("a failed save says why and keeps what was typed", async () => {
  const name = show();
  save.mockRejectedValueOnce(
    new ApiError("Can't reach Accountable. Check that it's still running."),
  );
  await userEvent.type(name, "!");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Can't reach Accountable. Check that it's still running.",
  );
  expect(name).toHaveValue("Before!");
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

test("a wrong field is explained beside it", async () => {
  const name = show();
  save.mockRejectedValueOnce(
    new ApiError("Check the highlighted fields.", 422, {
      name: "That name is no good.",
    }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(name).toHaveAccessibleDescription("That name is no good."),
  );
  expect(name).toBeInvalid();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the deals in the way are listed, with links", async () => {
  show();
  save.mockRejectedValueOnce(
    new ApiError("Dana is on a deal.", 409, {}, [
      { id: 4, name: "Taproom refit" },
    ]),
  );
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(
    await screen.findByRole("link", { name: /Taproom refit/ }),
  ).toHaveAttribute("href", "/deals/4");
});
