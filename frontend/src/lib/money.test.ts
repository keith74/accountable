import { expect, test } from "vitest";
import { money, plural, shortMoney } from "./money";

test("money in full", () => {
  expect([0, 7, 12500, 12_500_000].map(money)).toEqual([
    "$0",
    "$7",
    "$12,500",
    "$12,500,000",
  ]);
});

test("money in short", () => {
  const cases: [number, string][] = [
    [0, "$0"],
    [950, "$950"],
    [999, "$999"],
    [1000, "$1K"],
    [174_500, "$175K"],
    [999_499, "$999K"],
    [999_600, "$1M"],
    [1_210_000, "$1.2M"],
    [12_500_000, "$12.5M"],
    [999_960_000, "$1B"],
    [4_000_000_000, "$4B"],
  ];
  for (const [dollars, short] of cases) expect(shortMoney(dollars)).toBe(short);
});

test("counts", () => {
  expect([
    plural(1, "deal"),
    plural(0, "deal"),
    plural(1200, "deal"),
    plural(2, "activity", "activities"),
  ]).toEqual(["1 deal", "0 deals", "1,200 deals", "2 activities"]);
});
