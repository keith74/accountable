import { type ReactNode, useEffect } from "react";

/** The top of a screen: its name, which is also the browser tab's, and what can be done there. */
export function PageTitle({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  useEffect(() => {
    document.title =
      title === "Dashboard" ? "Accountable" : `${title} | Accountable`;
  }, [title]);
  return (
    <div className="mb-3 flex items-center justify-between gap-6">
      <h1 className="min-w-0 break-words">{title}</h1>
      {/* The buttons are taller than the name, and mustn't push the page down */}
      {children && (
        <div className="-my-1 flex shrink-0 items-center gap-2">{children}</div>
      )}
    </div>
  );
}
