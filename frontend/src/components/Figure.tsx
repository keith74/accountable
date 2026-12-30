import type { ReactNode } from "react";
import { cn } from "../lib/cn";

/** One of the big numbers at the top of the dashboard and the pipeline. */
export function Figure({
  label,
  main,
  className,
  children,
}: {
  label: ReactNode;
  main?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <dt className="text-quiet">{label}</dt>
      <dd
        className={cn(
          "num font-semibold",
          main
            ? "text-[38px] leading-none tracking-[-0.05em]"
            : "text-[24px] leading-[1.15]",
        )}
      >
        {children}
      </dd>
    </div>
  );
}
