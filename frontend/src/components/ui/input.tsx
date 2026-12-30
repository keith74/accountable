import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const field =
  "w-full rounded-xl bg-page px-3 text-ink placeholder:text-quiet disabled:text-quiet aria-invalid:bg-alert-soft aria-invalid:outline-2 aria-invalid:outline-alert-dark aria-invalid:focus-visible:outline-3 aria-invalid:focus-visible:outline-negotiation";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      autoComplete="off"
      className={cn(field, "h-10", className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(field, "min-h-[84px] resize-y py-2", className)}
      {...props}
    />
  );
}
