import Link from "next/link";
import {
  Phone,
  Mail,
  MapPin,
  Facebook,
  Instagram,
  Youtube,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";

import { BrandLogo } from "@/components/layout/logo";
import { HelplineLink } from "@/components/layout/helpline-link";
import { legalPolicies } from "@/lib/legal";
import { CookieSettingsLink } from "@/components/consent/cookie-settings-link";
import { siteConfig, contactLinks, companyRegistration, builtBy, socialLinks } from "@/lib/site";
import { InstallAppButton } from "@/components/pwa/install-app-button";

const quickLinks = [
  { label: "Services", href: "/listings" },
  /* Straight to the modules. These three pointed at /categories/camping,
     /categories/vehicle-recovery and /categories/festivals — URLs that only
     redirect — so every page on the site linked to three redirects. */
  { label: "Activities", href: "/activities" },
  { label: "Roadside Assistance", href: "/roadside" },
  { label: "Events & Expo", href: "/events" },
  { label: "How It Works", href: "/how-it-works" },
  { label: "About Us", href: "/about" },
  { label: "Careers", href: "/careers" },
  { label: "Become a Partner", href: "/partner" },
  { label: "Contact Us", href: "/contact" },
  // E-E-A-T: a reader can check how the travel information here is produced.
  { label: "Editorial Policy", href: "/editorial-policy" },
];

const topDestinations = [
  { label: "Skardu", href: "/destinations/skardu" },
  { label: "Hunza Valley", href: "/destinations/hunza-valley" },
  { label: "Gilgit", href: "/destinations/gilgit" },
  { label: "Nagar Valley", href: "/destinations/nagar-valley" },
  { label: "Ghizer Valley", href: "/destinations/ghizer-valley" },
  { label: "Astore Valley", href: "/destinations/astore-valley" },
];
/* Slugs checked against the live sitemap. This list is on every page, and it
   linked /destinations/hunza, /deosai and /fairy-meadows — all three 404'd.
   Deosai and Fairy Meadows have no destination page yet; add them back here
   once an admin creates them. Kept static because several client components
   render <Footer>, so it cannot fetch. */

/* Only profiles that exist — see socialLinks in lib/site.ts. */
const socials = (
  [
    { url: socialLinks.facebook, label: "Rego on Facebook", Icon: Facebook },
    { url: socialLinks.instagram, label: "Rego on Instagram", Icon: Instagram },
    { url: socialLinks.youtube, label: "Rego on YouTube", Icon: Youtube },
    { url: socialLinks.whatsapp, label: "Message Rego on WhatsApp", Icon: MessageCircle },
  ] as const
).filter((s) => /^https?:\/\//.test(s.url.trim()));

export function Footer() {
  return (
    <footer className="border-t-4 border-gold/80 bg-forest-800 text-white/75">
      <div className="container-px py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
          {/* Brand */}
          <div className="max-w-xs">
            {/* The ™ sits OUTSIDE the logo image rather than being baked into
                it. Two reasons: the logo file stays a clean mark that can be
                reused on merchandise, print and partner material where a ™
                may not belong; and the symbol keeps its own text size and
                colour instead of scaling with — and blurring alongside — the
                artwork.

                `relative` on the wrapper and `absolute` on the symbol pins it
                to the top-right of the logo's own box, so it tracks the mark
                at any height rather than floating at a fixed offset.

                aria-hidden: a screen reader announcing "trade mark" after the
                brand name on every page is noise, and the accessible name
                already comes from the link's aria-label. */}
            <Link
              href="/"
              aria-label="Rego home"
              className="relative inline-block"
            >
              <BrandLogo className="h-20 w-auto mix-blend-screen" />
              <span
                aria-hidden="true"
                className="absolute -right-3 top-1 text-[10px] font-semibold leading-none text-white/70"
              >
                ™
              </span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed text-white/65">
              Rego is your complete travel marketplace for exploring the beauty
              of Gilgit Baltistan.
            </p>

            {/* Company registration.
                The verify link is the point — anyone can print a claim, so the
                value is that this one can be checked on the public SECP
                record. Kept to two lines so it reads as a credential rather
                than a legal notice. */}
            <div className="mt-5 border-t border-white/10 pt-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-white/90">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-gold" />
                Registered with {companyRegistration.regulator}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-white/60">
                {companyRegistration.shortLegalName}
                <br />
                CUIN{" "}
                <a
                  href={companyRegistration.verifyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-white/80 underline decoration-gold/50 underline-offset-2 transition-colors hover:text-gold"
                >
                  {companyRegistration.cuin}
                </a>
              </p>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h2 className="mb-4 font-display text-sm font-semibold text-white">
              Quick Links
            </h2>
            <ul className="space-y-2.5 text-sm">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-white/65 transition-colors hover:text-gold"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Top Destinations */}
          <div>
            <h2 className="mb-4 font-display text-sm font-semibold text-white">
              Top Destinations
            </h2>
            <ul className="space-y-2.5 text-sm">
              {topDestinations.map((d) => (
                <li key={d.label}>
                  <Link
                    href={d.href}
                    className="flex items-center gap-2 text-white/65 transition-colors hover:text-gold"
                  >
                    <MapPin className="h-3.5 w-3.5 text-gold" />
                    {d.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact + App */}
          <div>
            <h2 className="mb-4 font-display text-sm font-semibold text-white">
              Contact Us
            </h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                {/* Same admin-editable number as the Contact page and the
                    navbar. This was hardcoded, so editing it in the admin
                    left the footer showing the old one. */}
                <HelplineLink
                  className="flex items-center gap-2 text-white/65 transition-colors hover:text-gold"
                  icon={<Phone className="h-4 w-4 shrink-0 text-gold" />}
                />
              </li>
              <li>
                <a
                  href={contactLinks.mail}
                  className="flex items-center gap-2 break-all text-white/65 transition-colors hover:text-gold"
                >
                  <Mail className="h-4 w-4 shrink-0 text-gold" />
                  {siteConfig.contactEmail}
                </a>
              </li>
              <li className="flex items-start gap-2 text-white/65">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                {siteConfig.address}
              </li>
            </ul>

            {socials.length > 0 && (
              <>
                <h2 className="mb-3 mt-6 font-display text-sm font-semibold text-white">
                  Follow Us
                </h2>
                <div className="flex items-center gap-3">
                  {socials.map(({ url, label, Icon }) => (
                    <a
                      key={label}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={label}
                      className="grid h-9 w-9 place-items-center rounded-full bg-white/10 transition-colors hover:bg-gold hover:text-forest-900"
                    >
                      <Icon className="h-4 w-4" />
                    </a>
                  ))}
                </div>
              </>
            )}

            {/* The web app is the app, and it can be installed today — so it
                leads, above the stores that are still "coming soon". This is
                also the only route to the install card once its own
                once-per-session appearance has been used up. */}
            <h2 className="mb-3 mt-6 font-display text-sm font-semibold text-white">
              Get the app
            </h2>
            <div className="mb-3">
              <InstallAppButton />
            </div>

            {/* The Google Play / App Store badges linked to "#" — there are no
                store apps yet. Removed until real store links exist; the
                installable web app above is the app today. */}
          </div>
        </div>

        {/* Legal */}
        <div className="mt-12 border-t border-white/10 pt-6">
          <h2 className="mb-3 font-display text-sm font-semibold text-white">
            Legal
          </h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {legalPolicies.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/legal/${p.slug}`}
                  className="text-white/65 transition-colors hover:text-gold"
                >
                  {p.title}
                </Link>
              </li>
            ))}
            {/* Lets a visitor take their consent back. Required for the
                banner's consent to count for anything. */}
            <li>
              <CookieSettingsLink className="text-white/65 transition-colors hover:text-gold" />
            </li>
            <li>
              <Link href="/account/delete" className="text-white/65 transition-colors hover:text-gold">
                Delete account
              </Link>
            </li>
          </ul>
        </div>

        {/* /50 failed the 4.5:1 contrast requirement — /75 passes comfortably.
            One line, with a dot between the two statements. The dot is
            aria-hidden: it is punctuation, and a screen reader reading
            "bullet" between them adds nothing.

            flex-wrap rather than nowrap, so a very narrow phone breaks at the
            dot instead of squeezing or overflowing — the two halves stay
            whole either way. */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-white/10 pt-6 text-center text-xs text-white/75">
          <span>© {new Date().getFullYear()} Rego. All rights reserved.</span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <span>
            Powered by{" "}
            {/* sky-300 on forest-800 measures 7.1:1 — clears AA (4.5:1) and
                AAA (7:1) for body text. A darker blue would look more
                "brand blue" and fail on this background. */}
            <a
              href={builtBy.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-sky-300 underline decoration-sky-300/40 underline-offset-2 transition-colors hover:text-sky-200 hover:decoration-sky-200"
            >
              {builtBy.name}
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
