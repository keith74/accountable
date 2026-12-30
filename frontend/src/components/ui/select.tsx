import { Check, ChevronDown } from "lucide-react";
import { Select as Parts } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { field } from "./input";

type Props<T extends string> = Omit<
  ComponentProps<"button">,
  "value" | "onChange"
> & {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode }[];
};

export function Select<T extends string>({
  value,
  onChange,
  options,
  className,
  ...props
}: Props<T>) {
  return (
    <Parts.Root
      value={value}
      onValueChange={(next) => next && onChange(next as T)}
    >
      <Parts.Trigger
        className={cn(
          field,
          "flex h-10 cursor-pointer items-center justify-between gap-2 text-left",
          className,
        )}
        {...props}
      >
        <Parts.Value />
        <ChevronDown size={16} className="shrink-0 text-quiet" aria-hidden />
      </Parts.Trigger>
      <Parts.Portal>
        <Parts.Content
          position="popper"
          sideOffset={6}
          className="z-60 min-w-(--radix-select-trigger-width) rounded-xl bg-panel p-1.5 shadow-float"
        >
          <Parts.Viewport>
            {options.map((option) => (
              <Parts.Item
                key={option.value}
                value={option.value}
                className="flex cursor-pointer items-center justify-between gap-4 rounded-lg px-2.5 py-2 outline-none data-highlighted:bg-page"
              >
                <Parts.ItemText>{option.label}</Parts.ItemText>
                <Parts.ItemIndicator>
                  <Check size={15} aria-hidden />
                </Parts.ItemIndicator>
              </Parts.Item>
            ))}
          </Parts.Viewport>
        </Parts.Content>
      </Parts.Portal>
    </Parts.Root>
  );
}
