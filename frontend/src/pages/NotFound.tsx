import { Link } from "react-router";

export function NotFound() {
  return (
    <div className="grid justify-items-center gap-3 py-28 text-center">
      <h1 className="font-serif text-[34px] font-normal">
        There's nothing at this address
      </h1>
      <p className="text-quiet">
        Check the address, or start again from the dashboard.
      </p>
      <Link to="/" className="rounded-xl bg-new px-4 py-2 font-semibold">
        Go to the dashboard
      </Link>
    </div>
  );
}
