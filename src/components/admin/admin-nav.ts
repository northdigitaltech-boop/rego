/* ============================================================
 * The admin menu, in groups.
 *
 * It was one flat list of 38 items in the order they were built:
 * "Password Update Clients" third, "Approvals" sixth, two different
 * "Jobs" entries twenty apart. The same items are here, none removed,
 * under the question each one answers.
 *
 * `hint` is the line under the page title. Keep it to what the person
 * can do there.
 * ============================================================ */

import {
  Ban, BadgeCheck, BarChart3, BookOpen, Briefcase, Building2, CalendarDays,
  Compass, CreditCard, FileText, Globe, ImagePlus, Info, KeyRound, Laptop, LayoutDashboard, LayoutGrid,
  LifeBuoy, MapPin, MapPinned, Megaphone, MessageSquare, Mountain, MountainSnow, Newspaper,
  Pencil, Phone, Plane, PlusCircle, ScrollText, Send, ShieldCheck, Trash2, TriangleAlert,
  UserRound, UserX, UsersRound, WalletCards, type LucideIcon,
} from "lucide-react";

export type AdminTab =
  | "auth-security" | "deletion-requests" | "overview" | "analytics" | "clients" | "listings"
  | "add" | "approvals" | "edits" | "verification" | "service-requests" | "jobs-portal"
  | "manage" | "roadside" | "road-updates" | "events" | "coworking" | "activities" | "solo"
  | "safarnama" | "blog" | "regomap" | "messages" | "destinations" | "keyword-pages" | "hero"
  | "about" | "contact" | "ads" | "legal" | "careers" | "applications" | "cancellations"
  | "notify" | "online-payments" | "subscription" | "expeditions" | "markets" | "team" | "users";

export interface AdminNavItem {
  /** A tab of /admin, or "flights", which is a page of its own. */
  id: AdminTab | "flights";
  label: string;
  hint: string;
  icon: LucideIcon;
  /** Set only for pages outside the tabbed dashboard. */
  href?: string;
}

export const ADMIN_NAV: { group: string; items: AdminNavItem[] }[] = [
  {
    group: "Dashboard",
    items: [
      { id: "overview", label: "Overview", hint: "What is waiting, and how the platform is doing", icon: LayoutDashboard },
      { id: "analytics", label: "Analytics", hint: "Visitors, and every service in numbers", icon: BarChart3 },
    ],
  },
  {
    group: "To review",
    items: [
      { id: "approvals", label: "Approvals", hint: "New listings waiting to go live", icon: ShieldCheck },
      { id: "edits", label: "Edit requests", hint: "Changes to live listings, before they are shown", icon: Pencil },
      { id: "verification", label: "Verification", hint: "Check documents, set the verified mark, rank and feature", icon: BadgeCheck },
      { id: "service-requests", label: "Service requests", hint: "Partners asking to add another service", icon: LayoutGrid },
      { id: "messages", label: "Messages", hint: "Team conversations and provider chats", icon: MessageSquare },
      { id: "cancellations", label: "Cancellations", hint: "Bookings that were cancelled, by whom and why", icon: Ban },
      { id: "deletion-requests", label: "Deletion requests", hint: "People asking for their account to be removed", icon: UserX },
    ],
  },
  {
    group: "Listings",
    items: [
      { id: "listings", label: "All listings", hint: "Everything live, by service", icon: Building2 },
      { id: "add", label: "Add listing", hint: "Create one for a provider who needs help", icon: PlusCircle },
      { id: "manage", label: "Manage and delete", hint: "Hide, restore or permanently remove a listing", icon: Trash2 },
      { id: "activities", label: "Activities", hint: "Treks, safaris, boating and more", icon: Mountain },
      { id: "expeditions", label: "Expeditions", hint: "Mountaineering companies and professionals", icon: MountainSnow },
      { id: "coworking", label: "Co-working spaces", hint: "Desks, offices and meeting rooms", icon: Laptop },
      { id: "roadside", label: "Roadside assistance", hint: "Providers and live help requests", icon: LifeBuoy },
      { id: "events", label: "Events and expo", hint: "Festivals, expos and cultural nights", icon: CalendarDays },
      { id: "flights", label: "Flights", hint: "Flight requests and markup", icon: Plane, href: "/admin/flights" },
    ],
  },
  {
    group: "People",
    items: [
      { id: "users", label: "Users", hint: "Every registered account", icon: UserRound },
      { id: "clients", label: "Client passwords", hint: "Reset access for a client who is locked out", icon: KeyRound },
      { id: "team", label: "Team", hint: "Staff accounts, roles and permissions", icon: UsersRound },
      { id: "solo", label: "Solo travellers", hint: "Traveller profiles and reports", icon: Compass },
    ],
  },
  {
    group: "Jobs",
    items: [
      { id: "jobs-portal", label: "Jobs portal", hint: "Vacancies posted by providers", icon: Briefcase },
      { id: "careers", label: "Rego careers", hint: "Openings at Rego itself", icon: Briefcase },
      { id: "applications", label: "Job applications", hint: "People who applied to work at Rego", icon: FileText },
    ],
  },
  {
    group: "Content",
    items: [
      { id: "blog", label: "Blog and news", hint: "Write, publish and moderate comments", icon: Newspaper },
      { id: "safarnama", label: "Safarnama stories", hint: "Traveller stories waiting for review", icon: BookOpen },
      { id: "destinations", label: "Destinations", hint: "Valleys and towns shown across the site", icon: MapPin },
      { id: "keyword-pages", label: "Keyword pages", hint: "Landing pages for Google searches", icon: FileText },
      { id: "road-updates", label: "Road updates", hint: "Closures, conditions and alerts", icon: TriangleAlert },
      { id: "regomap", label: "Rego Map", hint: "Pins, routes and road status on the map", icon: MapPinned },
    ],
  },
  {
    group: "Website",
    items: [
      { id: "hero", label: "Homepage photo", hint: "The picture behind the search box", icon: ImagePlus },
      { id: "ads", label: "Promotions and ads", hint: "Slides sold to advertisers", icon: Megaphone },
      { id: "about", label: "About page", hint: "Company story and team", icon: Info },
      { id: "contact", label: "Contact page", hint: "Phone, email and address shown to visitors", icon: Phone },
      { id: "legal", label: "Legal and policies", hint: "Terms, privacy and booking policies", icon: ScrollText },
    ],
  },
  {
    group: "Business",
    items: [
      { id: "online-payments", label: "Card payments", hint: "Paid through Safepay, and what is owed to providers", icon: CreditCard },
      { id: "notify", label: "Send notification", hint: "Email or in-site message to a group of users", icon: Send },
      { id: "subscription", label: "Subscriptions", hint: "Plans and what providers pay", icon: WalletCards },
      { id: "markets", label: "Markets and areas", hint: "Which areas are open, and for what", icon: Globe },
      { id: "auth-security", label: "Sign-in and security", hint: "Email rules, providers and the security log", icon: ShieldCheck },
    ],
  },
];

const BY_ID = new Map(ADMIN_NAV.flatMap((g) => g.items.map((i) => [i.id, { ...i, group: g.group }] as const)));

export function adminNavItem(id: string) {
  return BY_ID.get(id as AdminTab);
}

/** "#approvals" → "approvals"; anything that is not a tab → null. */
export function tabFromHash(hash: string): AdminTab | null {
  const item = BY_ID.get(hash.replace(/^#/, "") as AdminTab);
  return item && !item.href ? (item.id as AdminTab) : null;
}
