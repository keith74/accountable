import type { ReactNode } from "react";
import { ApiError } from "../api/client";
import { Button } from "./ui/button";

type Query<T> = {
  data: T | undefined;
  error: Error | null;
  isFetching: boolean;
  refetch: () => unknown;
};

/** What a screen shows while it loads and when that fails. Otherwise it shows its children, with the data. */
export function ScreenState<T>({
  query,
  children,
}: {
  query: Query<T>;
  children: (data: T) => ReactNode;
}) {
  const { data, error, isFetching, refetch } = query;
  const retry = (
    <Button variant="plain" onClick={() => refetch()} disabled={isFetching}>
      {isFetching ? "Trying again" : "Retry"}
    </Button>
  );

  if (data !== undefined && !isGone(error)) {
    return (
      <>
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-4 rounded-panel bg-alert-soft px-5 py-3 font-medium"
          >
            <span>{error.message} What's below may be out of date.</span>
            {retry}
          </div>
        )}
        {children(data)}
      </>
    );
  }
  if (error) {
    return (
      <div
        role="alert"
        className="grid justify-items-center gap-4 py-24 text-center"
      >
        <p className="font-serif text-[28px] leading-tight">
          {isGone(error) ? "It isn't here" : "This didn't load"}
        </p>
        <p className="text-quiet">{error.message}</p>
        {!isGone(error) && retry}
      </div>
    );
  }
  return (
    <div role="status" aria-label="Loading" className="grid gap-3 py-2">
      {/* Loading is usually too quick to see, so this waits a moment before it shows */}
      {[100, 70, 85].map((width) => (
        <div
          key={width}
          style={{ width: `${width}%` }}
          className="h-12 animate-[fade_300ms_ease-out_250ms_backwards] rounded-xl bg-field"
        />
      ))}
    </div>
  );
}

const isGone = (error: Error | null) =>
  error instanceof ApiError && error.status === 404;

/** What goes here, and a button to add the first one. */
export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-2 px-6 py-20 text-center">
      <p className="font-serif text-[30px] leading-tight">{title}</p>
      <p className="max-w-[46ch] text-quiet">{children}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
