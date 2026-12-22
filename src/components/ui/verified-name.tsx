import { VerifiedBadge } from "@/components/ui/verified-badge";

/** A name with its verified mark tied to the last word, so on a narrow card
    the mark can never wrap onto a line of its own. */
export function VerifiedName({ name, className = "h-4 w-4" }: { name: string; className?: string }) {
  const cut = name.lastIndexOf(" ");
  const head = cut > 0 ? name.slice(0, cut + 1) : "";
  const last = cut > 0 ? name.slice(cut + 1) : name;
  return (
    <>
      {head}
      <span className={last.length > 16 ? undefined : "whitespace-nowrap"}>
        {last} <VerifiedBadge className={className} />
      </span>
    </>
  );
}
