import { ShieldCheck, BadgePercent, Users, Lock, Headset } from "lucide-react";

const benefits = [
  {
    icon: ShieldCheck,
    title: "Verified providers",
    description: "Every partner is checked and authenticated before going live.",
  },
  {
    icon: BadgePercent,
    title: "The provider\u2019s own price",
    description: "The full total is shown before you book.",
  },
  {
    icon: Users,
    title: "Local people",
    description: "Hosts, guides and operators from Gilgit-Baltistan.",
  },
  {
    icon: Lock,
    title: "Payments checked by hand",
    description: "Safe booking with manual payment verification.",
  },
  {
    icon: Headset,
    title: "Local helpline",
    description: "Call or message our team in Gilgit-Baltistan if a booking needs help.",
  },
];

/* The panel that sat beside this list is gone. Its photo was a random
   placeholder that showed a beach, its "Watch Video" button did nothing, and
   its other button repeated the Rego AI panel directly above. */
export function WhyUs() {
  return (
    <section id="why" className="bg-background pb-12 pt-2 sm:pb-16">
      <div className="container-px">
        <h2 className="font-display text-xl font-semibold leading-tight text-forest-800 sm:text-2xl lg:text-[1.75rem]">
          Why book through Rego
        </h2>
        <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-5">
          {benefits.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex gap-3 lg:block">
              <Icon className="h-6 w-6 shrink-0 text-forest-600" strokeWidth={1.75} />
              <div className="lg:mt-3">
                <h3 className="font-display text-[15px] font-semibold leading-snug text-forest-800">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
