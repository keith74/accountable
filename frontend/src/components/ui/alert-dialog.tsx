import { AlertDialog as Parts } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { box, overlay } from "./dialog";

type Props = {
  title: string;
  children: ReactNode;
  /** The way out that changes nothing. It's what's selected first. */
  cancel: string;
  onCancel: () => void;
  /** The button that goes ahead, if there's one */
  action?: ReactNode;
};

/** A question that has to be answered before anything else. */
export function AlertDialog({
  title,
  children,
  cancel,
  onCancel,
  action,
}: Props) {
  return (
    <Parts.Root open onOpenChange={(open) => !open && onCancel()}>
      <Parts.Portal>
        <Parts.Overlay className={cn(overlay, "z-50")} />
        <Parts.Content className={cn(box, "max-w-[440px]")}>
          <Parts.Title className="text-[18px] leading-snug font-semibold tracking-[-0.01em] break-words">
            {title}
          </Parts.Title>
          <Parts.Description asChild>
            <div className="mt-2 text-quiet">{children}</div>
          </Parts.Description>
          <div className="mt-6 flex justify-end gap-2">
            <Parts.Cancel asChild>
              <Button variant="plain">{cancel}</Button>
            </Parts.Cancel>
            {action}
          </div>
        </Parts.Content>
      </Parts.Portal>
    </Parts.Root>
  );
}
