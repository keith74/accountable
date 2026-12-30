import { Command as Parts } from "cmdk";
import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** A list that's searched by typing. What matches is decided by whoever fills it. */
export const Command = (props: ComponentProps<typeof Parts>) => (
  <Parts shouldFilter={false} {...props} />
);

export function CommandInput(props: ComponentProps<typeof Parts.Input>) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-page px-3">
      <Search size={15} className="shrink-0 text-quiet" aria-hidden />
      <Parts.Input
        className="h-9 w-full bg-transparent outline-none placeholder:text-quiet"
        {...props}
      />
    </div>
  );
}

export const CommandList = (props: ComponentProps<typeof Parts.List>) => (
  <Parts.List className="mt-1.5 max-h-[244px] overflow-y-auto" {...props} />
);

export function CommandItem({
  className,
  ...props
}: ComponentProps<typeof Parts.Item>) {
  return (
    <Parts.Item
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 data-[selected=true]:bg-page",
        className,
      )}
      {...props}
    />
  );
}
