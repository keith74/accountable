import { screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { render } from "../test/render";
import { DealsWonBars } from "./DealsWonBars";
import { ChartTooltip } from "./parts";
import { RevenueLine } from "./RevenueLine";

const MONTHS = [
  { month: "2027-01-01", revenue: 90_000, count: 4 },
  { month: "2027-02-01", revenue: 1000, count: 2 },
  { month: "2027-03-01", revenue: 8000, count: 1 },
];

// The charts draw nothing until they're told their size, which jsdom never does
beforeEach(() => {
  vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(720);
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(200);
});

const labels = () =>
  [...document.querySelectorAll(".recharts-label-list text")].map(
    (label) => label.textContent,
  );

test("the revenue line names only the best month and this one", async () => {
  render(<RevenueLine months={MONTHS} />);
  expect(await screen.findByText("Jan")).toBeInTheDocument();
  expect(labels()).toEqual(["$90K", "$8K"]);
});

test("every bar has its count", async () => {
  render(<DealsWonBars months={MONTHS} />);
  expect(await screen.findByText("Mar")).toBeInTheDocument();
  expect(labels()).toEqual(["4", "2", "1"]);
});

test("pointing at a month shows its exact figure", () => {
  const show = (month: { revenue: number }) => `${month.revenue} exactly`;
  const { rerender } = render(
    <ChartTooltip active payload={[{ payload: MONTHS[0] }]} show={show} />,
  );
  expect(screen.getByText("90000 exactly")).toBeVisible();
  expect(screen.getByText("January 2027")).toBeVisible();
  rerender(<ChartTooltip active={false} payload={[]} show={show} />);
  expect(screen.queryByText("January 2027")).not.toBeInTheDocument();
});
