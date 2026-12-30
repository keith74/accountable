import { Tooltip as Parts } from "radix-ui";
import type { ReactNode } from "react";

/** Shows a short text on pointing at something, or on reaching it with the keyboard. The child has to be focusable. */
export function Tooltip({
  text,
  children,
}: {
  text: ReactNode;
  children: ReactNode;
}) {
  return (
    <Parts.Provider delayDuration={250}>
      <Parts.Root>
        <Parts.Trigger asChild>{children}</Parts.Trigger>
        <Parts.Portal>
          <Parts.Content
            sideOffset={6}
            collisionPadding={12}
            className="z-60 max-w-[300px] rounded-lg bg-ink px-3 py-2 text-[13px] text-white shadow-float"
          >
            {text}
          </Parts.Content>
        </Parts.Portal>
      </Parts.Root>
    </Parts.Provider>
  );
}

/** A term with a dotted underline that explains itself. */
export function Explained({
  term,
  children,
}: {
  term: string;
  children: ReactNode;
}) {
  return (
    <Tooltip text={children}>
      <button
        type="button"
        className="cursor-help underline decoration-dotted decoration-lost underline-offset-3"
      >
        {term}
      </button>
    </Tooltip>
  );
}

export const EXPECTED_REVENUE =
  "Each deal's value times its probability, added up. It's a fair guess at what the open deals will bring in.";
export const PROBABILITY =
  "How likely you are to win the deal. Each stage has a usual figure, and you can change it for a deal.";
