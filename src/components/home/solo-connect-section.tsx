import { SectionHead } from "@/components/home/section-head";
import { RowCta } from "@/components/home/row-cta";
import { TravelerCard } from "@/components/solo/traveler-card";
import { type SoloTravelerRow } from "@/lib/solo";

/* Whole class names, so Tailwind finds them. */
const LEFT_OVER = ["sm:col-span-2 lg:col-span-4", "lg:col-span-3", "sm:col-span-2 lg:col-span-2", "lg:col-span-1"];

/** Homepage "Connect Solo Traveler" section — real approved traveller cards. */
export function SoloConnectSection({ items }: { items: SoloTravelerRow[] }) {
  const shown = items.slice(0, 4);
  return (
    <section className="bg-background py-10 sm:py-12">
      <div className="container-px">
        <SectionHead
          title="Connect with solo travellers"
          sub="Find a verified companion for the same trip and split the costs"
          href="/connect"
          noun="travellers"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {shown.map((t) => (
            <TravelerCard key={t.id} t={t} />
          ))}
          {shown.length < 4 && (
            <RowCta
              className={LEFT_OVER[shown.length]}
              title="Travelling to Gilgit-Baltistan on your own?"
              text="Create a free traveller profile with your dates and valleys, and connect with people heading the same way."
              action="Create your profile"
              href="/connect/setup"
            />
          )}
        </div>
      </div>
    </section>
  );
}
