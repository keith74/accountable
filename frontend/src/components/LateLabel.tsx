import type { ReactNode } from "react";

/** Raspberry always means "look here": late, overdue or about to be deleted. */
export function LateLabel({ children = "Late" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-alert-dark px-2 py-px text-[12px] font-semibold whitespace-nowrap text-white">
      {children}
    </span>
  );
}
