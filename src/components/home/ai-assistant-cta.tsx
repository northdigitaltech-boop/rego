import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Reveal } from "@/components/ui/reveal";

const EXAMPLES = [
  "Find me a hotel in Hunza",
  "Plan a 5-day Skardu trip",
  "Find a Prado rental",
  "Recommend a local guide",
];

export function AIAssistantCTA() {
  return (
    <section className="bg-background py-10 sm:py-12">
      <Reveal className="container-px">
        <div className="grid gap-8 rounded-2xl bg-forest-800 p-6 sm:p-10 lg:grid-cols-2 lg:items-center lg:gap-16 lg:p-12">
          <div>
            <p className="text-sm font-semibold text-gold">Rego AI</p>
            <h2 className="mt-2 text-balance font-display text-2xl font-semibold leading-tight text-white sm:text-3xl">
              Describe the trip and get stays, transport and guides to match
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/75 sm:text-base">
              Ask in your own words and it points you to the right stays, tours, rentals and guides across Gilgit-Baltistan.
            </p>
            <Link
              href="/rego-ai"
              className="group mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-gold px-6 text-sm font-semibold text-forest-900 transition-colors hover:bg-gold-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-forest-800"
            >
              Ask Rego AI
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>

          <ul className="divide-y divide-white/10 border-y border-white/10">
            {EXAMPLES.map((ex) => (
              <li key={ex}>
                <Link
                  href={`/rego-ai?q=${encodeURIComponent(ex)}`}
                  className="group flex items-center justify-between gap-4 py-4 text-sm font-medium text-white/90 transition-colors hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:text-base"
                >
                  {ex}
                  <ArrowRight className="h-4 w-4 shrink-0 text-white/50 transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-gold" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Reveal>
    </section>
  );
}
