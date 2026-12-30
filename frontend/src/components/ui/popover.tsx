import { Popover as Parts } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const PopoverTrigger = Parts.Trigger;

/** Modal, so that its list can be scrolled when it opens over a dialog, and Escape closes it before the dialog. */
export const Popover = (props: ComponentProps<typeof Parts.Root>) => (
  <Parts.Root modal {...props} />
);

export function PopoverContent({
  className,
  ...props
}: ComponentProps<typeof Parts.Content>) {
  return (
    <Parts.Portal>
      <Parts.Content
        align="start"
        sideOffset={6}
        collisionPadding={12}
        className={cn(
          "z-60 w-(--radix-popover-trigger-width) rounded-xl bg-panel p-1.5 shadow-float",
          className,
        )}
        {...props}
      />
    </Parts.Portal>
  );
}
