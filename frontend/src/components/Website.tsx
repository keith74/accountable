/** example.com, for https://example.com/ */
export const showWebsite = (address: string | null) =>
  address?.replace(/^https?:\/\//, "").replace(/\/$/, "") ?? null;

export function Website({ address }: { address: string | null }) {
  if (!address) return null;
  return (
    <a
      href={address}
      target="_blank"
      rel="noreferrer"
      className="block truncate text-negotiation-text hover:underline"
    >
      {showWebsite(address)}
    </a>
  );
}
