import { X } from "lucide-react";
import { Dialog as Parts } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

export const overlay =
  "fixed inset-0 z-40 bg-ink/35 data-[state=open]:animate-[fade_120ms_ease-out]";
export const box =
  "fixed top-1/2 left-1/2 z-50 max-h-[calc(100vh-40px)] w-[calc(100vw-40px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-panel bg-panel p-6 shadow-float data-[state=open]:animate-[rise_140ms_ease-out]";

/** A dialog over the current screen. Escape, the X and a click outside all ask to close it. */
export function Dialog({
  title,
  onClose,
  onStart,
  children,
  className,
}: {
  title: string;
  onClose: () => void;
  /** Chooses what's selected when it opens. Otherwise that's the first control. */
  onStart?: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Parts.Root open onOpenChange={(open) => !open && onClose()}>
      <Parts.Portal>
        <Parts.Overlay className={overlay} />
        <Parts.Content
          className={cn(box, "max-w-[560px]", className)}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            if (!onStart) return;
            event.preventDefault();
            onStart();
          }}
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <Parts.Title className="text-[20px] font-semibold tracking-[-0.01em]">
              {title}
            </Parts.Title>
            <Parts.Close asChild>
              <Button variant="quiet" size="icon" aria-label="Close">
                <X size={18} aria-hidden />
              </Button>
            </Parts.Close>
          </div>
          {children}
        </Parts.Content>
      </Parts.Portal>
    </Parts.Root>
  );
}
