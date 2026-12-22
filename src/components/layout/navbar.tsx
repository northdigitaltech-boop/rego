"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  ChevronDown,
  Heart,
  Bell,
  UserRound,
  MessageSquare,
  TicketCheck,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-context";
import { BrandLogo } from "@/components/layout/logo";
import { RecommendationsBell } from "@/components/layout/recommendations-bell";
import { MobileBottomNavigation } from "@/components/layout/mobile-bottom-nav";
import dynamic from "next/dynamic";
/* Rendered only behind `statusOpen`, i.e. after a click — so it has no
   business being in the first-paint bundle. ssr:false because it is a modal:
   there is nothing for the server to render until someone opens it. */
const BookingStatusModal = dynamic(
  () => import("@/components/booking/booking-status-modal").then((m) => m.BookingStatusModal),
  { ssr: false }
);
import { useStaffProfile } from "@/lib/staff-portal";
/* Types only — erased at compile time, so they cost nothing in the bundle.
   The FUNCTIONS they describe are loaded lazily; see lib/navbar-alerts.ts. */
import type { NotificationRow } from "@/lib/notifications";
import type { NavNotif } from "@/lib/navbar-alerts";
import { useUnread } from "@/lib/use-unread";
import { useWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";
import { useDestinationLinks } from "@/lib/use-destination-links";
import { NavSearchButton, NavSearchDialog } from "@/components/search/nav-search";
/* siteConfig and contactLinks were imported here but only ever mentioned in
   a comment below — dead since the helpline moved to its own hook. */

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

type NavChild = { label: string; href: string };
type NavLink = {
  label: string;
  href: string;
  align?: "left" | "right";
  children?: NavChild[];
};

const navLinks: NavLink[] = [
  { label: "Home", href: "/" },
  {
    label: "Services",
    href: "/listings",
    children: [
      { label: "Flights", href: "/flights" },
      { label: "Hotels & Resorts", href: "/categories/hotels" },
      { label: "Homestays", href: "/categories/homestays" },
      { label: "Hostels", href: "/categories/hostels" },
      { label: "Mountaineering & Expeditions", href: "/expeditions" },
      { label: "Travel Companies", href: "/categories/travel-companies" },
      { label: "Tour Packages", href: "/categories/tours" },
      { label: "Transport", href: "/categories/transport" },
      { label: "Rentals", href: "/rentals" },
      { label: "Tour Guides", href: "/categories/guides" },
      { label: "Photographers & Videographers", href: "/categories/photographers" },
      { label: "Drone Camera Pilot", href: "/categories/drone-pilots" },
      { label: "Co-working Spaces", href: "/coworking" },
      { label: "Connect Solo Traveler", href: "/connect" },
      { label: "Restaurants", href: "/categories/restaurants" },
    ],
  },
  {
    label: "Activities",
    href: "/activities",
    children: [
      { label: "All Activities", href: "/activities" },
      { label: "Indoor Activities & Experiences", href: "/activities?kind=indoor" },
      { label: "Camping", href: "/activities?category=camping" },
      { label: "Trekking", href: "/activities?category=trekking" },
      { label: "Hiking", href: "/activities?category=hiking" },
      { label: "Jeep Safari", href: "/activities?category=jeep-safari" },
      { label: "Horse Riding", href: "/activities?category=horse-riding" },
      { label: "Fishing", href: "/activities?category=fishing" },
      { label: "Boating", href: "/activities?category=boating" },
      { label: "Cultural Tours", href: "/activities?category=cultural-tours" },
    ],
  },
  {
    label: "Roadside Assistance",
    href: "/roadside",
    children: [
      { label: "All Services", href: "/roadside" },
      { label: "Road Updates & Alerts", href: "/roadside/updates" },
      { label: "Bike Puncture Service", href: "/roadside/bike-puncture" },
      { label: "Car Puncture Service", href: "/roadside/car-puncture" },
      { label: "Battery Service", href: "/roadside/battery-service" },
      { label: "Fuel Delivery", href: "/roadside/fuel-delivery" },
      { label: "Vehicle Recovery", href: "/roadside/vehicle-recovery" },
    ],
  },
  {
    label: "Events & Expo",
    href: "/events",
    children: [
      { label: "All Events", href: "/events" },
      { label: "Festivals", href: "/events?category=festivals" },
      { label: "Tourism Events", href: "/events?category=tourism-events" },
      { label: "Local Expos", href: "/events?category=local-expos" },
      { label: "Adventure Events", href: "/events?category=adventure-events" },
      { label: "Cultural Events", href: "/events?category=cultural-events" },
    ],
  },
  {
    label: "Jobs",
    href: "/jobs",
    children: [
      { label: "Browse All Jobs", href: "/jobs" },
      { label: "Careers at Rego", href: "/careers" },
    ],
  },
  { label: "Safarnama", href: "/safarnama" },
  { label: "Blog & News", href: "/blog-news" },
  /* The children here are the fallback. The real list is loaded from the
     database by useDestinationLinks() — see `withDestinations` below. */
  {
    label: "Destinations",
    href: "/destinations",
    children: [{ label: "All Destinations", href: "/destinations" }],
  },
  { label: "Rego Map", href: "/map" },
  { label: "About Us", href: "/about" },
  {
    label: "Contact Us",
    href: "/contact",
    align: "right",
    children: [
      { label: "Contact Us", href: "/contact" },
      { label: "How It Works", href: "/how-it-works" },
    ],
  },
];

function isExternal(href: string) {
  return href.startsWith("http") || href.startsWith("mailto:");
}

/** Renders an internal <Link> or an external <a> depending on the href. */
function SmartLink({
  href,
  className,
  onClick,
  children,
}: {
  href: string;
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  if (isExternal(href)) {
    return (
      <a
        href={href}
        target={href.startsWith("http") ? "_blank" : undefined}
        rel="noopener noreferrer"
        className={className}
        onClick={onClick}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------
   DESKTOP SHOWS EIGHT ITEMS, NOT TWELVE

   Eleven uppercase links plus the logo, four icons and the avatar need
   about 1,480px; the bar has ~1,300. Flexbox answered by crushing the
   logo and the icons to a few pixels wide. Rather than shrink the type
   until it fits, the four least-used destinations move under "More".
   The mobile menu still lists everything in full.
   ------------------------------------------------------------------ */
/* "Destinations" joined the bar, so "Jobs" moved under More to keep the
   count at eight — a ninth item brings back the crushed logo. */
const MORE_LABELS = new Set(["Jobs", "Safarnama", "Rego Map", "About Us", "Contact Us"]);

const desktopLinks: NavLink[] = [
  ...navLinks.filter((l) => !MORE_LABELS.has(l.label)),
  {
    label: "More",
    href: "/about",
    align: "right",
    children: navLinks
      .filter((l) => MORE_LABELS.has(l.label))
      /* "Contact Us" has its own children (Contact Us, How It Works);
         a flat list is easier to scan than a menu inside a menu. */
      .flatMap((l) => l.children ?? [{ label: l.label, href: l.href }]),
  },
];

function Logo() {
  return (
    <Link href="/" aria-label="Rego home" className="flex items-center">
      <BrandLogo className="h-11 w-auto shrink-0" />
    </Link>
  );
}

/* `fluid` is accepted for existing callers (the map page); the floating bar
   is the same width everywhere now. */
export function Navbar(_props: { fluid?: boolean } = {}) {
  const [open, setOpen] = React.useState(false);
  /* Tightens the floating bar once the page has moved. */
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const [openSections, setOpenSections] = React.useState<Set<string>>(new Set());
  const { user } = useAuth();
  const pathname = usePathname();

  /* The Destinations menu lists what is in the database. */
  const destinationLinks = useDestinationLinks();
  const withDestinations = React.useCallback(
    (link: NavLink): NavLink =>
      link.label === "Destinations" && destinationLinks.length > 0
        ? {
            ...link,
            children: [
              { label: "All Destinations", href: "/destinations" },
              ...destinationLinks,
            ],
          }
        : link,
    [destinationLinks]
  );
  // On full-width dashboards (e.g. Rego Map) the bar should span edge-to-edge
  // instead of being centered in the 1320px container.

  /* A staff member's account button goes to the portal, because that is where
     their work is. Their own bookings are still at /dashboard and the portal
     links back to it — being on the team does not take away being a customer.
     Admins are unaffected: an admin is not staff, by design. */
  const staff = useStaffProfile();

  const accountHref = user
    ? user.role === "admin"
      ? "/admin"
      : staff
        ? "/portal"
        : "/dashboard"
    : "/signin";
  const initial = user?.name.trim().charAt(0).toUpperCase();

  const [bookingIds, setBookingIds] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (!user) {
      setBookingIds([]);
      return;
    }
    let active = true;
    const loadIds = async () => {
      /* Lazy on purpose. Seven booking libraries plus messages live behind
         this import; a signed-out visitor never reaches this line, so they
         never download them. See lib/navbar-alerts.ts. */
      const { fetchWatchedBookingIds } = await import("@/lib/navbar-alerts");
      const next = await fetchWatchedBookingIds(user.email, user.role === "admin");
      if (!active) return;
      // Only update when the set actually changes (avoids needless re-renders).
      setBookingIds((prev) =>
        prev.length === next.length && prev.every((id, i) => id === next[i])
          ? prev
          : next
      );
    };
    loadIds();
    /* ------------------------------------------------------------------
       WHY FIVE MINUTES AND NOT ONE.

       This is the most expensive thing the navbar does: SEVEN parallel
       Supabase queries, plus an eighth for an admin, and it runs on
       EVERY page for every signed-in person. At 60s that was roughly
       seven queries a minute each, forever, most of them returning the
       identical list of ids they returned a minute earlier.

       What it collects is the set of bookings whose message threads to
       watch. That set only changes when a booking is created — rare —
       whereas the messages inside those threads change often, and they
       are polled separately below at 30s, which is untouched.

       So the cost of this interval is narrow and worth naming: a
       brand-new booking's thread joins the alert list up to five
       minutes later than it used to. The booking itself still confirms
       immediately, its emails still send immediately, and it is already
       visible in the dashboard — this is only the navbar's watch list
       catching up.

       Pausing while the tab is hidden was already here and is the other
       half of keeping this cheap.
       ------------------------------------------------------------------ */
    const t = setInterval(() => { if (document.visibilityState === "visible") loadIds(); }, 300000);

    /* Catch up the moment the tab comes back, which is what makes the
       five-minute interval acceptable: somebody who books, switches away
       and returns sees their thread immediately rather than waiting out
       the rest of the window. Costs one refresh per return to the tab,
       against the 4 it saves every five minutes. */
    const onVisible = () => {
      if (document.visibilityState === "visible") loadIds();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user]);
  const { unread } = useUnread(bookingIds, user?.email ?? "");
  const { count: wishCount } = useWishlist();

  // Notifications dropdown — latest message from the other party per booking.
  const router = useRouter();
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [notifs, setNotifs] = React.useState<NavNotif[]>([]);
  const [statusOpen, setStatusOpen] = React.useState(false);
  const idsKey = bookingIds.join(",");
  React.useEffect(() => {
    if (!user || bookingIds.length === 0) {
      setNotifs([]);
      return;
    }
    let active = true;
    const load = async () => {
      const { fetchLatestMessages } = await import("@/lib/navbar-alerts");
      const list = await fetchLatestMessages(idsKey.split(","), user.email);
      if (active) setNotifs(list);
    };
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 30000);
    return () => {
      active = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, idsKey]);

  // Admin/recommendation notifications (from the notifications table).
  const [sysNotifs, setSysNotifs] = React.useState<NotificationRow[]>([]);
  React.useEffect(() => {
    if (!user) {
      setSysNotifs([]);
      return;
    }
    let active = true;
    const load = async () => {
      const { fetchNotifications } = await import("@/lib/navbar-alerts");
      const list = await fetchNotifications(user.email);
      if (active) setSysNotifs(list);
    };
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 60000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [user]);
  const sysUnread = sysNotifs.filter((n) => !n.is_read).length;
  const totalUnread = unread.size + sysUnread;

  const openSysNotif = (n: NotificationRow) => {
    if (!n.is_read) {
      // Optimistic locally; the write is fire-and-forget, as it already was.
      setSysNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      /* Loaded here rather than at the top of the file so notifications.ts
         stays out of the first-paint bundle. Deliberately NOT awaited before
         the navigation below — making someone wait on a chunk fetch to open
         their own notification would trade a page-weight win for a worse
         click. */
      void import("@/lib/notifications")
        .then(({ markRead }) => markRead(n.id))
        .catch(() => {});
    }
    setNotifOpen(false);
    if (n.action_url) router.push(n.action_url);
  };

  const openNotif = (bookingId: string) => {
    try {
      // Read on arrival when navigating in from another page.
      localStorage.setItem("safarigb_open_chat", bookingId);
      // Open instantly when the dashboard is already mounted (no reload).
      window.dispatchEvent(
        new CustomEvent("safarigb:open-chat", { detail: bookingId })
      );
    } catch {
      /* ignore */
    }
    setNotifOpen(false);
    router.push(accountHref);
  };

  // Close the mobile menu whenever the route changes.
  React.useEffect(() => {
    setOpen(false);
    setOpenSections(new Set());
  }, [pathname]);

  const toggleSection = (label: string) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });

  const isActive = (link: NavLink) =>
    link.href === "/"
      ? pathname === "/"
      : pathname === link.href ||
        (link.children?.some((c) => pathname === c.href.split("#")[0]) ?? false);

  return (
    <header
      className={cn(
        "pointer-events-none sticky top-0 px-2 pt-2 sm:px-4 sm:pt-3",
        open ? "z-[95]" : "z-50"
      )}
    >
      {/* Floating bar: a rounded, slightly translucent forest pill that sits
          just below the top edge and tightens once the page scrolls. The
          header itself is click-through (pointer-events-none) so the thin
          gap around the pill never blocks the page underneath. */}
      <div
        className={cn(
          /* Fully rounded on desktop (a true pill). Phones keep the softer
             corner because the menu opens inside this same box. */
          "pointer-events-auto mx-auto max-w-[1360px] 2xl:max-w-[1480px] rounded-[1.75rem] border border-white/10 bg-forest-800/95 backdrop-blur-xl transition-[box-shadow,background-color] duration-300 supports-[backdrop-filter]:bg-forest-800/85 xl:rounded-full",
          scrolled
            ? "shadow-[0_12px_32px_-12px_rgba(0,42,33,0.55)]"
            : "shadow-[0_8px_24px_-14px_rgba(0,42,33,0.45)]"
        )}
      >
      <nav
        className={cn(
          "relative flex items-center justify-between gap-3 px-3 transition-[height] duration-300 sm:px-5 xl:gap-2 xl:pl-5 xl:pr-3 2xl:gap-3 2xl:pl-7",
          scrolled ? "h-14 xl:h-[3.75rem]" : "h-16 xl:h-[4.25rem]"
        )}
      >
        {/* Desktop: logo on the left */}
        {/* shrink-0 everywhere in this bar: without it the logo and the icons
            were squeezed to slivers when the links needed the room. */}
        <div className="hidden shrink-0 xl:flex">
          <Logo />
        </div>

        {/* Mobile: logo on the left. The account avatar moved to the bottom
            navigation (last tab). */}
        <Link href="/" aria-label="Rego home" className="flex items-center xl:hidden">
          <BrandLogo className="h-11 w-auto" />
        </Link>

        {/* Desktop links.

            MEASURED ON THE LIVE SITE, NOT GUESSED (20 Dec 2026). With
            "Destinations" in the bar the full-size row needs 1,414px and the
            pill was 1,360px, so the account avatar sat 43px outside it — and
            168px outside on a 1280px laptop. Two sizes fix it:
              • 1280–1535px: 13px type, tighter padding, no "Home";
              • 1536px and up: 14px in a 1,480px pill.
            Re-measured 22 Dec when the labels went from capitals to sentence
            case (narrower, so the type could grow): 43px spare each side of
            the links at 1280px, 58px at 1536px.
            The search button (40px) was added after that and paid for with
            smaller gaps below 1536px — re-measured the same way.
            Adding a ninth link, or a longer label, needs this re-measured. */}
        <div className="hidden items-center gap-0.5 xl:flex">
          {desktopLinks.map(withDestinations).map((link) =>
            link.children ? (
              <div key={link.label} className="group relative">
                <Link
                  href={link.href}
                  className={cn(
                    "flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-2 text-[13px] font-medium text-white/90 2xl:px-3 2xl:text-[14px] transition-colors hover:bg-white/10 hover:text-gold",
                    isActive(link) && "bg-white/10 text-gold"
                  )}
                >
                  {link.label}
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:rotate-180" />
                </Link>
                <div
                  className={cn(
                    /* pt-3 + inner box: a hover bridge, so the menu does not
                       close while the pointer crosses the gap under the pill. */
                    "invisible absolute top-full z-50 min-w-[240px] translate-y-2 pt-3 opacity-0 transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100",
                    link.align === "right" ? "right-0" : "left-0"
                  )}
                >
                  <div className="rounded-2xl border border-border/70 bg-white/95 p-2 shadow-premium-lg backdrop-blur-xl">
                  {link.children.map((c) => (
                    <SmartLink
                      key={c.label}
                      href={c.href}
                      className="block rounded-lg px-3 py-2 text-sm font-medium text-forest transition-colors hover:bg-forest-50 hover:text-forest-600"
                    >
                      {c.label}
                    </SmartLink>
                  ))}
                  </div>
                </div>
              </div>
            ) : (
              <Link
                key={link.label}
                href={link.href}
                className={cn(
                  "flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-2 text-[13px] font-medium text-white/90 2xl:px-3 2xl:text-[14px] transition-colors hover:bg-white/10 hover:text-gold",
                  isActive(link) && "bg-white/10 text-gold",
                  /* Below 1536px the bar has no room for "Home" — the logo
                     beside it already goes there. */
                  link.href === "/" && "hidden 2xl:flex"
                )}
              >
                {link.label}
              </Link>
            )
          )}
        </div>

        {/* Right cluster (desktop): wishlist, recommendations, booking status,
            notifications and the account avatar. The white utility bar that
            used to sit above the navbar is gone; everything it held is here. */}
        <div className="hidden shrink-0 items-center gap-2 xl:flex">
              <div className="flex shrink-0 items-center gap-0.5 2xl:gap-1">
                <NavSearchButton className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-gold" />
                <Link
                  href="/wishlist"
                  aria-label="Wishlist"
                  className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-gold"
                >
                  <Heart className="h-5 w-5 shrink-0" />
                  {wishCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-[16px] place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-forest-900">
                      {wishCount}
                    </span>
                  )}
                </Link>
                <RecommendationsBell triggerClass="h-9 w-9 shrink-0 justify-center rounded-full text-white/85 hover:bg-white/10 hover:text-gold" />
                <button
                  onClick={() => setStatusOpen(true)}
                  aria-label="Booking status"
                  title="Check booking status"
                  className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-gold"
                >
                  <TicketCheck className="h-5 w-5 shrink-0" />
                </button>
                <div className="relative flex items-center">
                  {user ? (
                    <button
                      onClick={() => setNotifOpen((v) => !v)}
                      aria-label="Notifications"
                      className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-gold"
                    >
                      <Bell className="h-5 w-5 shrink-0" />
                      {totalUnread > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-[16px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                          {totalUnread}
                        </span>
                      )}
                    </button>
                  ) : (
                    <Link
                      href="/signin"
                      aria-label="Notifications"
                      className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-gold"
                    >
                      <Bell className="h-5 w-5 shrink-0" />
                    </Link>
                  )}

                  {user && notifOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                      <div className="absolute right-0 top-full z-50 mt-3 w-80 overflow-hidden rounded-2xl border border-border/70 bg-white text-left shadow-premium-lg">
                        <div className="flex items-center justify-between border-b border-border px-4 py-3">
                          <p className="font-display text-sm font-bold text-forest">Notifications</p>
                          {totalUnread > 0 && (
                            <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold text-white">
                              {totalUnread} new
                            </span>
                          )}
                        </div>
                        <div className="max-h-96 overflow-y-auto">
                          {/* Recommendations & alerts from Rego (admin broadcasts, etc.) */}
                          {sysNotifs.map((n) => (
                            <button
                              key={n.id}
                              onClick={() => openSysNotif(n)}
                              className={cn(
                                "flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left transition-colors hover:bg-muted/50",
                                !n.is_read && "bg-gold/5"
                              )}
                            >
                              <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold/15 text-gold">
                                <Bell className="h-4 w-4" />
                                {!n.is_read && (
                                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-500" />
                                )}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2">
                                  <span className={cn("truncate text-sm font-semibold text-forest", !n.is_read && "font-bold")}>
                                    {n.title}
                                  </span>
                                  <span className="shrink-0 text-[10px] text-muted-foreground">{timeAgo(n.created_at)}</span>
                                </span>
                                {n.message && (
                                  <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.message}</span>
                                )}
                              </span>
                            </button>
                          ))}

                          {notifs.length === 0 && sysNotifs.length === 0 ? (
                            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                              No notifications yet.
                            </p>
                          ) : (
                            notifs.map((n) => {
                              const isUnread = unread.has(n.id);
                              return (
                                <button
                                  key={n.id}
                                  onClick={() => openNotif(n.id)}
                                  className={cn(
                                    "flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-0 hover:bg-muted/50",
                                    isUnread && "bg-forest-50/40"
                                  )}
                                >
                                  <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest-50 text-forest-600">
                                    <MessageSquare className="h-4 w-4" />
                                    {isUnread && (
                                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-500" />
                                    )}
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="flex items-center justify-between gap-2">
                                      <span
                                        className={cn(
                                          "truncate text-sm font-semibold text-forest",
                                          isUnread && "font-bold"
                                        )}
                                      >
                                        {n.who}
                                      </span>
                                      <span className="shrink-0 text-[10px] text-muted-foreground">
                                        {timeAgo(n.time)}
                                      </span>
                                    </span>
                                    <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                                      {n.text}
                                    </span>
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                        <Link
                          href={accountHref}
                          onClick={() => setNotifOpen(false)}
                          className="block border-t border-border px-4 py-2.5 text-center text-xs font-semibold text-forest-600 hover:bg-muted/50"
                        >
                          View all in dashboard
                        </Link>
                      </div>
                    </>
                  )}
                </div>
              </div>
          <span aria-hidden className="h-6 w-px bg-white/15" />
          <Link
            href={accountHref}
            aria-label={user ? "Dashboard" : "Sign in"}
            title={user ? user.name : "Sign in"}
            className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-gradient-gold font-display text-sm font-bold text-forest-900 shadow-gold-glow transition-transform hover:scale-105"
          >
            {user?.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatar}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              initial ?? <UserRound className="h-5 w-5" />
            )}
          </Link>
        </div>

        {/* Mobile: search, then the hamburger, on the right */}
        <div className="flex items-center xl:hidden">
          <NavSearchButton className="grid h-11 w-11 place-items-center rounded-full text-white transition-colors hover:bg-white/10" />
          <button
            aria-label="Toggle menu"
            onClick={() => setOpen((v) => !v)}
            className="grid h-11 w-11 place-items-center rounded-full text-white transition-colors hover:bg-white/10"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </nav>

      {/* The one search panel both buttons open (also Ctrl+K and "/"). */}
      <NavSearchDialog />

      {/* Was AnimatePresence. It stays in the DOM now and collapses with CSS —
          inert while closed, so nothing inside it can be tabbed to or read out
          by a screen reader. That keeps framer-motion out of the bundle the
          browser fetches before it can paint the hero. */}
      <div
        data-open={open ? "true" : "false"}
        inert={!open}
        aria-hidden={!open}
        className="collapse-grid overflow-hidden rounded-b-2xl xl:hidden"
      >
        <div>
            <div className="h-[calc(100dvh-6.5rem)] overflow-y-auto border-t border-white/10 px-3 py-4">
              <div className="flex flex-col gap-1">
                {navLinks.map(withDestinations).map((link) =>
                  link.children ? (
                    <div key={link.label} className="rounded-lg">
                      <button
                        onClick={() => toggleSection(link.label)}
                        className="flex w-full items-center justify-between rounded-lg px-4 py-3 text-sm font-medium uppercase tracking-wide text-white/90 hover:bg-white/5 hover:text-gold"
                      >
                        {link.label}
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 transition-transform",
                            openSections.has(link.label) && "rotate-180"
                          )}
                        />
                      </button>
                      <div
                        data-open={openSections.has(link.label) ? "true" : "false"}
                        className="collapse-grid"
                      >
                        <div>
                            <div className="ml-3 flex flex-col gap-0.5 border-l border-white/10 pl-3 pb-2">
                              {link.children.map((c) => (
                                <SmartLink
                                  key={c.label}
                                  href={c.href}
                                  onClick={() => setOpen(false)}
                                  className="rounded-md px-4 py-2.5 text-sm font-medium text-white/75 hover:bg-white/5 hover:text-gold"
                                >
                                  {c.label}
                                </SmartLink>
                              ))}
                            </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <Link
                      key={link.label}
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="rounded-lg px-4 py-3 text-sm font-medium uppercase tracking-wide text-white/90 hover:bg-white/5 hover:text-gold"
                    >
                      {link.label}
                    </Link>
                  )
                )}
              </div>

              <Link
                href={accountHref}
                onClick={() => setOpen(false)}
                className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-gradient-gold px-4 py-3 font-semibold text-forest-900 shadow-gold-glow"
              >
                <UserRound className="h-5 w-5" />
                {user ? (staff ? "Team portal" : "My Dashboard") : "Sign in / Create account"}
              </Link>
              {!user && (
                <Link
                  href="/signup"
                  onClick={() => setOpen(false)}
                  className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-3 font-semibold text-white hover:bg-white/5"
                >
                  Become a Partner
                </Link>
              )}
              <Link
                href="/wishlist"
                onClick={() => setOpen(false)}
                className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-3 font-semibold text-white hover:bg-white/5"
              >
                <Heart className="h-5 w-5" /> Saved{wishCount > 0 ? ` (${wishCount})` : ""}
              </Link>
              {/* Recommendations, booking status, notifications/messages and the
                  account live in the fixed mobile bottom navigation. */}
              <div className="flex items-center gap-4 px-4 py-3">
                <span className="text-sm font-medium text-white/90">PKR</span>
              </div>
            </div>
        </div>
      </div>

      </div>

      {/* Everything below sits inside the click-through <header>, so each
          piece re-enables pointer events for itself. */}
      {statusOpen && (
        <div className="pointer-events-auto">
          <BookingStatusModal onClose={() => setStatusOpen(false)} />
        </div>
      )}

      {/* Phone-only quick actions. All data/handlers are the ones already
          created above, so nothing is fetched twice. */}
      <MobileBottomNavigation
        signedIn={!!user}
        signInHref="/signin"
        notificationCount={sysUnread}
        messageCount={unread.size}
        notifications={sysNotifs}
        messages={notifs}
        isMessageUnread={(id) => unread.has(id)}
        timeAgo={timeAgo}
        onOpenNotification={openSysNotif}
        onOpenMessage={openNotif}
        onOpenBookingStatus={() => setStatusOpen(true)}
        accountHref={accountHref}
        accountAvatar={user?.avatar ?? null}
        accountInitial={initial ?? null}
        accountName={user?.name ?? null}
        recommendationsSlot={
          <RecommendationsBell
            sheet
            className="h-full w-full"
            iconClass="h-7 w-7"
            triggerClass="h-full w-full justify-center text-white/80 transition-all duration-200 hover:text-white active:scale-90"
          />
        }
      />
    </header>
  );
}
