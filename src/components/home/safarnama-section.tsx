import { SectionHead } from "@/components/home/section-head";
import { RowCta } from "@/components/home/row-cta";
import { StoryCard } from "@/components/safarnama/story-card";
import { type StoryRow } from "@/lib/safarnama";

/* Whole class names, so Tailwind finds them. */
const LEFT_OVER = ["sm:col-span-2 lg:col-span-3", "lg:col-span-2", "sm:col-span-2 lg:col-span-1"];

/** Homepage Safarnama strip — real approved traveller stories. */
export function SafarnamaSection({ items }: { items: StoryRow[] }) {
  const shown = items.slice(0, 3);
  return (
    <section className="bg-forest-50/40 py-10 sm:py-12">
      <div className="container-px">
        <SectionHead
          title="Safarnama: traveller stories"
          sub="Journeys, budgets and tips from people who made the trip"
          href="/safarnama"
          noun="stories"
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {shown.map((s) => (
            <StoryCard key={s.id} story={s} />
          ))}
          {shown.length < 3 && (
            <RowCta
              className={`${LEFT_OVER[shown.length]} bg-forest-100/70`}
              title="Been to Gilgit-Baltistan? Write your safarnama"
              text="Your route, what it cost and what you would do differently helps the next traveller plan a better trip."
              action="Write your story"
              href="/safarnama/create"
            />
          )}
        </div>
      </div>
    </section>
  );
}
