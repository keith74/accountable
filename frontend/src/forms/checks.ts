import { z } from "zod";

// Quick feedback while filling in a form. The backend checks everything again, with the same words.

export const requiredText = (message: string, longest = 200) =>
  z
    .string()
    .trim()
    .min(1, message)
    .max(
      longest,
      `Keep this under ${longest.toLocaleString("en-US")} characters.`,
    );

export const optionalText = (longest = 200) =>
  z
    .string()
    .trim()
    .max(
      longest,
      `Keep this under ${longest.toLocaleString("en-US")} characters.`,
    );

/** Digits, with or without the $ and commas that people type */
const digits = (text: string) => text.replace(/[$,\s]/g, "");

export const wholeNumber = (
  lowest: number,
  highest: number,
  missing: string,
  message: string,
) =>
  z
    .string()
    .trim()
    .min(1, missing)
    .refine(
      (text) =>
        /^\d+$/.test(digits(text)) &&
        Number(digits(text)) >= lowest &&
        Number(digits(text)) <= highest,
      message,
    );

export const toNumber = (text: string) => Number(digits(text));

export const choice = (message: string) =>
  z
    .object({ id: z.number().nullable(), name: z.string() })
    .nullable()
    .refine((value) => value !== null, message);

export const day = z
  .string()
  .min(1, "Enter a date.")
  .refine(
    (value) => value >= "2000-01-01" && value <= "2100-12-31",
    "Check the year.",
  );

/** Only the fields that are different from before. */
export function changesFrom<T extends object>(
  before: Partial<T>,
  after: T,
): Partial<T> {
  return Object.fromEntries(
    Object.entries(after).filter(
      ([name, value]) => value !== before[name as keyof T],
    ),
  ) as Partial<T>;
}
