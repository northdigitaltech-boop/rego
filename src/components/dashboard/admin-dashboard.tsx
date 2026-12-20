"use client";

import * as React from "react";
import { useDashboardDrill, DashboardBack } from "@/components/dashboard/dashboard-drill";
import Link from "next/link";
import { AdminAuthSecurity } from "@/components/dashboard/admin-auth-security";
import { AdminDeletionRequests } from "@/components/dashboard/admin-deletion-requests";
import { AdminLandingPages } from "@/components/dashboard/admin-landing-pages";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Globe,
  Plane,
  Newspaper,
  ImagePlus,
  Info,
  BarChart3,
  KeyRound,
  Building2,
  Users,
  UsersRound,
  CalendarCheck,
  Wallet,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Search,
  LogOut,
  Star,
  PlusCircle,
  Trash2,
  MapPin,
  BadgeCheck,
  Ban,
  FileText,
  Eye,
  EyeOff,
  Loader2,
  ChevronDown,
  Pencil,
  Clock,
  ArrowRight,
  ChevronLeft,
  LayoutGrid,
  Phone,
  MessageSquare,
  LifeBuoy,
  CalendarDays,
  Briefcase,
  Mountain,
  Compass,
  TriangleAlert,
  BookOpen,
  Megaphone,
  Home,
  BedDouble,
  Car,
  Camera,
  UtensilsCrossed,
} from "lucide-react";

import {
  getCategory,
  categories,
  locations,
  type CategorySlug,
  type Listing,
} from "@/lib/data";
import { feedAllListings } from "@/lib/home-feed";
import {
  getAllManagedListings,
  adminHideListing,
  adminDeleteListing,
  type ManagedListing,
} from "@/lib/admin-actions";
import {
  listAll,
  addListing,
  removeListing,
  type PartnerListing,
} from "@/lib/partner-store";
import {
  getPendingHotels,
  setHotelStatus,
  getAllHotels,
  setHotelVerified,
} from "@/lib/hotels";
import {
  getPendingHomestays,
  setHomestayStatus,
  getAllHomestays,
  setHomestayVerified,
} from "@/lib/homestays";
import {
  getPendingHostels,
  setHostelStatus,
  getAllHostels,
  setHostelVerified,
} from "@/lib/hostels";
import { setRankingBadge, setFeaturedOrder, setFeaturedFlag, RANKING_OPTIONS } from "@/lib/ranking";
import { getAdminOverviewStats, type AdminOverviewStats } from "@/lib/platform-stats";
import { MarketAreas } from "@/components/dashboard/market-areas";
import { TeamManagement } from "@/components/dashboard/team-management";
import { AdminBlog } from "@/components/dashboard/admin-blog";
import { AdminAnalytics } from "@/components/dashboard/admin-analytics";
import { AdminClientPasswords } from "@/components/dashboard/admin-client-passwords";
import { AdminRoadside } from "@/components/dashboard/admin-roadside";
import { AdminEvents } from "@/components/dashboard/admin-events";
import { AdminCoworking } from "@/components/dashboard/admin-coworking";
import { AdminSolo } from "@/components/dashboard/admin-solo";
import { AdminRoadUpdates } from "@/components/dashboard/admin-road-updates";
import { AdminSafarnama } from "@/components/dashboard/admin-safarnama";
import { AdminRegoMap } from "@/components/dashboard/admin-rego-map";
import { AdminHeroImage } from "@/components/dashboard/admin-hero-image";
import { AdminAbout } from "@/components/dashboard/admin-about";
import { AdminContact } from "@/components/dashboard/admin-contact";
import { AdminAds } from "@/components/dashboard/admin-ads";
import { AdminListingsManager } from "@/components/dashboard/admin-listings-manager";
import { AdminTeamMessages } from "@/components/dashboard/admin-team-messages";
import { AdminLegal } from "@/components/dashboard/admin-legal";
import { AdminCareers } from "@/components/dashboard/admin-careers";
import { AdminApplications } from "@/components/dashboard/admin-applications";
import { AdminCancellations } from "@/components/dashboard/admin-cancellations";
import { AdminServiceRequests } from "@/components/dashboard/admin-service-requests";
import { AdminJobs } from "@/components/dashboard/admin-jobs";
import { AdminBroadcast } from "@/components/dashboard/admin-broadcast";
import { AdminSubscription } from "@/components/dashboard/admin-subscription";
import { AdminExpeditions } from "@/components/dashboard/admin-expeditions";
import { AdminActivities } from "@/components/dashboard/admin-activities";
import {
  getPendingCompanies,
  getAllCompanies,
  getPendingPackages,
  getPendingTransports,
  getAllPackages,
  getAllTransports,
  getPendingGuides,
  getAllGuides,
  setCompanyStatus,
  setCompanyVerified,
  setPackageStatus,
  setTransportStatus,
  setGuideStatus,
  setGuideVerified,
  type TourCompanyRow,
  type TourPackageRow,
  type TransportRow,
  type TourGuideRow,
} from "@/lib/tour-companies";
import {
  getPendingProviders,
  getAllProviders,
  getPendingServices,
  getPendingRentals,
  setProviderStatus,
  setProviderVerified,
  setServiceStatus,
  setRentalStatus,
  type TransportProviderRow,
  type TransportServiceRow,
  type RentalVehicleRow,
} from "@/lib/transport";
import {
  getPendingMediaProviders,
  getAllMediaProviders,
  setMediaProviderStatus,
  setMediaProviderVerified,
  type MediaProviderRow,
} from "@/lib/media";
import {
  getPendingRestaurants,
  getAllRestaurants,
  setRestaurantStatus,
  setRestaurantVerified,
  type RestaurantRow,
} from "@/lib/restaurants";
import {
  getPendingEdits,
  approvePendingEdit,
  rejectPendingEdit,
  type PendingEdit,
} from "@/lib/pending-edits";
import { armNotifications, notifyPing } from "@/lib/notify";
import {
  getAdminThreads,
  adminThreadId,
  type AdminThread,
} from "@/lib/messages";
import { ChatModal } from "@/components/chat/chat-modal";
import { MessagesInbox } from "@/components/chat/messages-inbox";
import { useUnread } from "@/lib/use-unread";
import { type BookingRow } from "@/lib/bookings";
import {
  getDestinationRows,
  createDestination,
  updateDestination,
  deleteDestination,
  slugify,
  type DestinationRow,
} from "@/lib/destinations";
import { AttractionsEditor } from "@/components/dashboard/attractions-editor";
import { ApprovalQueue } from "@/components/dashboard/approval-queue";
import { loadPendingApprovals, type PendingListing } from "@/lib/approvals";
import { supabase, type HotelRow, isSupabaseConfigured } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { ImageUpload } from "@/components/ui/image-upload";
import { useAuth } from "@/components/auth/auth-context";
import { cn, formatPrice, photo } from "@/lib/utils";

/* ============================================================
 * The listing types this file loads for itself.
 *
 * It grew one loader at a time — getPendingHotels, then
 * getPendingCompanies, and so on — and three types were added to
 * Rego after the last time anyone added a loader here. So a
 * co-working space, a roadside business or an expedition company
 * registered, waited in the staff portal's queue, and never
 * appeared in front of Super Admin at all.
 *
 * Rather than write three more loaders and three more mappers into
 * a file this size, anything NOT named here is read through
 * lib/approvals.ts — the same reader the portal uses — and shown
 * below the main list. Add a listing type to APPROVAL_TABLES and
 * it appears in both screens without touching this constant.
 *
 * This list exists only so the same row is not shown twice.
 * ============================================================ */
const ADMIN_NATIVE_APPROVAL_TABLES = [
  "hotels",
  "homestays",
  "hostels",
  "tour_companies",
  "tour_packages",
  "tour_guides",
  "transport_providers",
  "transport_services",
  "rental_vehicles",
  "media_providers",
  "restaurants",
];

// Shared shape for hotels + homestays in the approvals/verification screens.
// Both HotelRow and HomestayRow satisfy this structurally.
interface PropertyRow {
  id: string;
  title: string;
  category_label: string;
  location: string;
  price: number;
  unit: string;
  image: string | null;
  description: string | null;
  amenities: string[] | null;
  gallery: string[] | null;
  owner_email: string | null;
  verified: boolean;
  featured: boolean;
  /** Position in the home page featured row. Null = unpositioned. */
  featured_order?: number | null;
  ranking_badge?: string | null;
  reg_number: string | null;
  owner_cnic: string | null;
  address: string | null;
  license_doc: string | null;
  owner_cnic_doc: string | null;
  ownership_doc: string | null;
  /** Which verification group this row belongs to (set when the list is built). */
  group?: string;
  // Homestay-only (optional — hotels won't have these)
  house_rules?: string | null;
  cancellation_policy?: string | null;
  checkin_time?: string | null;
  checkout_time?: string | null;
}

/* ---------------- Verification groups ----------------
 * One card per service on the Verification tab. The key is set where the
 * list is assembled, so it stays accurate even though `category_label`
 * varies in wording between entity types.                              */

const VERIFY_GROUPS = [
  { key: "hotels", label: "Hotels", icon: Building2 },
  { key: "homestays", label: "Homestays", icon: Home },
  { key: "hostels", label: "Hostels", icon: BedDouble },
  { key: "tours", label: "Tour Companies", icon: Compass },
  { key: "transport", label: "Transport", icon: Car },
  { key: "guides", label: "Guides", icon: Users },
  { key: "media", label: "Photography & Media", icon: Camera },
  { key: "restaurants", label: "Restaurants", icon: UtensilsCrossed },
] as const;

/** Stamp every row with the group it came from. */
function tagGroup(rows: PropertyRow[], group: string): PropertyRow[] {
  return rows.map((r) => ({ ...r, group }));
}

/* Map tour entities into the shared PropertyRow shape for admin screens. */
function companyToProp(c: TourCompanyRow): PropertyRow {
  return {
    id: c.id,
    title: c.name,
    category_label: "Tour Company",
    location: c.location ?? "",
    price: 0,
    unit: "",
    image: c.cover_image ?? c.logo ?? null,
    description: c.description,
    amenities: c.service_areas,
    gallery: c.gallery,
    owner_email: c.owner_email,
    verified: c.verified,
    featured: c.featured,
    featured_order: c.featured_order ?? null,
    reg_number: c.reg_number,
    owner_cnic: c.owner_cnic,
    address: c.office_address,
    license_doc: c.license_doc,
    owner_cnic_doc: c.owner_cnic_doc,
    ownership_doc: c.ownership_doc,
  };
}
/* These four used to hardcode `featured: false`, so a package, vehicle,
   transport service or rental could never show as featured in admin even
   when the column said otherwise. Reading the real value is what lets the
   Feature button and the Order box work on them. */
function packageToProp(p: TourPackageRow): PropertyRow {
  return {
    id: p.id,
    title: p.title,
    category_label: "Tour Package",
    location: p.destination ?? "",
    price: p.price_per_person,
    unit: "person",
    image: p.image,
    description: p.itinerary,
    amenities: p.included,
    gallery: p.images,
    owner_email: p.owner_email,
    verified: false,
    featured: !!p.featured,
    featured_order: p.featured_order ?? null,
    reg_number: null,
    owner_cnic: null,
    address: null,
    license_doc: null,
    owner_cnic_doc: null,
    ownership_doc: null,
  };
}
function transportToProp(t: TransportRow): PropertyRow {
  return {
    id: t.id,
    title: t.name,
    category_label: `Transport · ${t.vehicle_type ?? ""}`,
    location: t.location ?? "",
    price: t.price_per_day,
    unit: "day",
    image: t.image,
    description: null,
    amenities: t.areas,
    gallery: t.images,
    owner_email: t.owner_email,
    verified: false,
    featured: !!t.featured,
    featured_order: t.featured_order ?? null,
    reg_number: null,
    owner_cnic: null,
    address: null,
    license_doc: null,
    owner_cnic_doc: null,
    ownership_doc: null,
  };
}
function guideToProp(g: TourGuideRow): PropertyRow {
  const type = g.guide_type ?? g.specialization ?? "";
  return {
    id: g.id,
    title: g.name,
    category_label: `${g.company_id ? "Company" : "Independent"} Guide · ${type}`,
    location: g.location ?? g.city ?? "",
    price: g.price_per_day,
    unit: "day",
    image: g.image,
    description: g.bio,
    amenities: g.languages,
    gallery: g.gallery ?? null,
    owner_email: g.owner_email,
    verified: !!g.verified,
    featured: !!g.featured,
    featured_order: g.featured_order ?? null,
    reg_number: null,
    owner_cnic: g.cnic ?? null,
    address: g.address ?? null,
    license_doc: g.license_doc ?? null,
    owner_cnic_doc: g.cnic_doc ?? null,
    ownership_doc: null,
  };
}

/* Map transport entities into the shared PropertyRow shape. */
function providerToProp(p: TransportProviderRow): PropertyRow {
  return {
    id: p.id,
    title: p.name,
    category_label: `Transport Provider · ${p.business_type ?? ""}`,
    location: p.location ?? "",
    price: 0,
    unit: "",
    image: p.cover_image ?? p.logo ?? null,
    description: p.description,
    amenities: p.service_areas,
    gallery: null,
    owner_email: p.owner_email,
    verified: p.verified,
    featured: p.featured,
    featured_order: p.featured_order ?? null,
    reg_number: p.reg_number,
    owner_cnic: p.owner_cnic,
    address: p.address,
    license_doc: p.license_doc,
    owner_cnic_doc: p.owner_cnic_doc,
    ownership_doc: p.ownership_doc,
  };
}
function serviceToProp(s: TransportServiceRow): PropertyRow {
  return {
    id: s.id,
    title: s.title,
    category_label: `Transport Service · ${s.vehicle_type ?? ""}`,
    location: s.location ?? "",
    price: s.price_per_day || s.price_per_trip || 0,
    unit: s.price_per_day ? "day" : "trip",
    image: s.image,
    description: s.description,
    amenities: s.available_dates,
    gallery: s.images,
    owner_email: s.owner_email,
    verified: false,
    featured: !!s.featured,
    featured_order: s.featured_order ?? null,
    reg_number: null,
    owner_cnic: null,
    address: null,
    license_doc: null,
    owner_cnic_doc: null,
    ownership_doc: null,
  };
}
function rentalToProp(r: RentalVehicleRow): PropertyRow {
  return {
    id: r.id,
    title: r.title,
    category_label: `Vehicle Rental · ${r.vehicle_type ?? ""}`,
    location: r.location ?? "",
    price: r.price_per_day,
    unit: "day",
    image: r.image,
    description: r.description,
    amenities: r.required_documents,
    gallery: r.images,
    owner_email: r.owner_email,
    verified: false,
    featured: !!r.featured,
    featured_order: r.featured_order ?? null,
    reg_number: null,
    owner_cnic: null,
    address: null,
    license_doc: null,
    owner_cnic_doc: null,
    ownership_doc: null,
  };
}

function mediaToProp(m: MediaProviderRow): PropertyRow {
  return {
    id: m.id,
    title: m.name,
    category_label: `${m.company_id ? "Company" : "Independent"} ${m.service_type ?? "Media"}`,
    location: m.location ?? m.city ?? "",
    price: m.starting_price,
    unit: "shoot",
    image: m.cover_image ?? m.logo ?? null,
    description: m.bio,
    amenities: m.areas,
    gallery: null,
    owner_email: m.owner_email,
    verified: !!m.verified,
    featured: !!m.featured,
    featured_order: m.featured_order ?? null,
    reg_number: null,
    owner_cnic: m.cnic ?? null,
    address: null,
    license_doc: m.drone_license ?? null,
    owner_cnic_doc: m.cnic_doc ?? null,
    ownership_doc: null,
  };
}

function restaurantToProp(r: RestaurantRow): PropertyRow {
  return {
    id: r.id,
    title: r.name,
    category_label: `${r.property_id ? "Property" : "Independent"} Restaurant`,
    location: r.location ?? r.city ?? "",
    price: 0,
    unit: "",
    image: r.cover_image ?? r.logo ?? null,
    description: r.description,
    amenities: r.cuisine_types,
    gallery: r.gallery ?? null,
    owner_email: r.owner_email,
    verified: !!r.verified,
    featured: !!r.featured,
    featured_order: r.featured_order ?? null,
    reg_number: null,
    owner_cnic: r.owner_cnic ?? null,
    address: r.address ?? null,
    license_doc: r.license_doc ?? null,
    owner_cnic_doc: r.owner_cnic_doc ?? null,
    ownership_doc: null,
  };
}

type Tab =
  | "auth-security"
  | "deletion-requests"
  | "overview"
  | "analytics"
  | "clients"
  | "listings"
  | "add"
  | "approvals"
  | "edits"
  | "verification"
  | "service-requests"
  | "jobs-portal"
  | "manage"
  | "roadside"
  | "road-updates"
  | "events"
  | "coworking"
  | "activities"
  | "solo"
  | "safarnama"
  | "blog"
  | "regomap"
  | "messages"
  | "destinations"
  | "keyword-pages"
  | "hero"
  | "about"
  | "contact"
  | "ads"
  | "legal"
  | "careers"
  | "applications"
  | "cancellations"
  | "notify"
  | "subscription"
  | "expeditions"
  | "markets"
  | "team"
  | "users";

/* Market & Area Management used to be hidden behind NEXT_PUBLIC_MARKET_ADMIN.
   The reason was sound: the tab read and wrote real settings that nothing
   consumed, so an admin could disable an area and reasonably expect bookings
   to stop. They did not.

   That is no longer the whole picture. Active, Visible on website and New
   listings now drive the area list in every provider registration and listing
   form; SEO and Coming soon drive the sitemap and per-service destination
   pages. Four switches are still stored-only — Provider registration,
   Bookings, Manual approval and Featured — and each of those now says so on
   its own row, in amber, rather than looking identical to the live ones.

   A switch that lies is worth hiding. A switch that says what it does is
   worth showing, so this is no longer gated. */

const nav: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "clients", label: "Password Update Clients", icon: KeyRound },
  { id: "listings", label: "Listings", icon: Building2 },
  { id: "add", label: "Add Listing", icon: PlusCircle },
  { id: "approvals", label: "Approvals", icon: ShieldCheck },
  { id: "edits", label: "Edit Requests", icon: Pencil },
  { id: "verification", label: "Verification", icon: BadgeCheck },
  { id: "service-requests", label: "Service Requests", icon: LayoutGrid },
  { id: "jobs-portal", label: "Jobs Portal", icon: Briefcase },
  { id: "manage", label: "Manage & Delete", icon: Trash2 },
  { id: "roadside", label: "Roadside Assistance", icon: LifeBuoy },
  { id: "road-updates", label: "Road Updates & Alerts", icon: TriangleAlert },
  { id: "events", label: "Events & Expo", icon: CalendarDays },
  { id: "coworking", label: "Co-working Spaces", icon: Briefcase },
  { id: "activities", label: "Activities", icon: Mountain },
  { id: "solo", label: "Connect Solo Traveler", icon: Compass },
  { id: "safarnama", label: "Safarnama Stories", icon: BookOpen },
  { id: "blog", label: "Blog & News", icon: Newspaper },
  { id: "regomap", label: "Rego Map", icon: MapPin },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "destinations", label: "Destinations", icon: MapPin },
  { id: "keyword-pages", label: "Keyword Pages (SEO)", icon: FileText },
  { id: "hero", label: "Homepage Hero", icon: ImagePlus },
  { id: "about", label: "About Page", icon: Info },
  { id: "contact", label: "Contact Page", icon: Phone },
  { id: "ads", label: "Promotions & Ads", icon: Megaphone },
  { id: "legal", label: "Legal & Policies", icon: FileText },
  { id: "careers", label: "Careers & Jobs", icon: Briefcase },
  { id: "applications", label: "Job Applications", icon: FileText },
  { id: "cancellations", label: "Cancellations", icon: Ban },
  { id: "notify", label: "Send Notification", icon: Megaphone },
  { id: "subscription", label: "Subscription & Monetization", icon: BadgeCheck },
  { id: "expeditions", label: "Mountaineering & Expeditions", icon: Mountain },
  { id: "markets", label: "Market & Area Management", icon: Globe },
  { id: "team", label: "Team Management", icon: UsersRound },
  { id: "users", label: "Users", icon: Users },
  { id: "auth-security", label: "Authentication & Security", icon: ShieldCheck },
  { id: "deletion-requests", label: "Deletion Requests", icon: Trash2 },
];

export function AdminDashboard() {
  const [tab, setTab] = React.useState<Tab>("overview");
  const drill = useDashboardDrill();
  const [pendingHotels, setPendingHotels] = React.useState<HotelRow[]>([]);
  const [added, setAdded] = React.useState<PartnerListing[]>([]);
  const [destRows, setDestRows] = React.useState<DestinationRow[]>([]);
  const [allHotels, setAllHotels] = React.useState<HotelRow[]>([]);
  const [pendingHomestays, setPendingHomestays] = React.useState<PropertyRow[]>([]);
  const [allHomestays, setAllHomestays] = React.useState<PropertyRow[]>([]);
  const [pendingHostels, setPendingHostels] = React.useState<PropertyRow[]>([]);
  const [allHostels, setAllHostels] = React.useState<PropertyRow[]>([]);
  const [pendingCompanies, setPendingCompanies] = React.useState<TourCompanyRow[]>([]);
  const [allCompanies, setAllCompanies] = React.useState<TourCompanyRow[]>([]);
  const [pendingPackages, setPendingPackages] = React.useState<TourPackageRow[]>([]);
  const [pendingTransports, setPendingTransports] = React.useState<TransportRow[]>([]);
  const [pendingGuides, setPendingGuides] = React.useState<TourGuideRow[]>([]);
  const [allGuides, setAllGuides] = React.useState<TourGuideRow[]>([]);
  /* Packages and vehicles reach the verification screen too, now that they
     can be featured. They carry no documents, so their cards show the same
     "Not provided" boxes an independent guide already does. */
  const [allPackages, setAllPackages] = React.useState<TourPackageRow[]>([]);
  const [allTransports, setAllTransports] = React.useState<TransportRow[]>([]);
  const [pendingProviders, setPendingProviders] = React.useState<TransportProviderRow[]>([]);
  const [allProviders, setAllProviders] = React.useState<TransportProviderRow[]>([]);
  const [pendingServices, setPendingServices] = React.useState<TransportServiceRow[]>([]);
  const [pendingRentals, setPendingRentals] = React.useState<RentalVehicleRow[]>([]);
  const [pendingMedia, setPendingMedia] = React.useState<MediaProviderRow[]>([]);
  const [allMedia, setAllMedia] = React.useState<MediaProviderRow[]>([]);
  const [pendingRestaurants, setPendingRestaurants] = React.useState<RestaurantRow[]>([]);
  const [allRestaurants, setAllRestaurants] = React.useState<RestaurantRow[]>([]);
  const [pendingEdits, setPendingEdits] = React.useState<PendingEdit[]>([]);
  /* Listing types this screen has no loader of its own for — see
     ADMIN_NATIVE_APPROVAL_TABLES at the top of this file for why. */
  const [otherPending, setOtherPending] = React.useState<PendingListing[] | null>(
    null
  );
  const [adminThreads, setAdminThreads] = React.useState<AdminThread[]>([]);
  const [chatThread, setChatThread] = React.useState<BookingRow | null>(null);
  const [newOwnerEmail, setNewOwnerEmail] = React.useState("");
  const { user, ready, logout } = useAuth();
  const router = useRouter();

  const refresh = React.useCallback(async () => {
    setAdded(listAll());
    setPendingHotels(await getPendingHotels());
    setDestRows(await getDestinationRows());
    const aHotels = await getAllHotels();
    setAllHotels(aHotels);
    setPendingHomestays((await getPendingHomestays()) as PropertyRow[]);
    const aHomestays = (await getAllHomestays()) as PropertyRow[];
    setAllHomestays(aHomestays);
    setPendingHostels((await getPendingHostels()) as PropertyRow[]);
    const aHostels = (await getAllHostels()) as PropertyRow[];
    setAllHostels(aHostels);
    setPendingCompanies(await getPendingCompanies());
    const aCompanies = await getAllCompanies();
    setAllCompanies(aCompanies);
    setPendingPackages(await getPendingPackages());
    setPendingTransports(await getPendingTransports());
    setPendingGuides(await getPendingGuides());
    const aGuides = await getAllGuides();
    setAllGuides(aGuides);
    setAllPackages(await getAllPackages());
    setAllTransports(await getAllTransports());
    setPendingProviders(await getPendingProviders());
    const aProviders = await getAllProviders();
    setAllProviders(aProviders);
    setPendingServices(await getPendingServices());
    setPendingRentals(await getPendingRentals());
    setPendingMedia(await getPendingMediaProviders());
    const aMedia = await getAllMediaProviders();
    setAllMedia(aMedia);
    setPendingRestaurants(await getPendingRestaurants());
    const aRestaurants = await getAllRestaurants();
    setAllRestaurants(aRestaurants);
    setPendingEdits(await getPendingEdits());
    setOtherPending(
      await loadPendingApprovals({ exclude: ADMIN_NATIVE_APPROVAL_TABLES })
    );
    // Owner emails across every module → resolve admin↔owner threads.
    const ownerEmails = Array.from(
      new Set(
        [
          ...aHotels,
          ...aHomestays,
          ...aCompanies,
          ...aGuides,
          ...aProviders,
          ...aMedia,
        ]
          .map((x) => (x as { owner_email?: string | null }).owner_email ?? "")
          .filter(Boolean)
      )
    );
    setAdminThreads(await getAdminThreads(ownerEmails));
  }, []);

  // Hotels + homestays + tour items combined for the approvals screen.
  const pendingProperties: PropertyRow[] = [
    ...(pendingHotels as PropertyRow[]),
    ...pendingHomestays,
    ...pendingHostels,
    ...pendingCompanies.map(companyToProp),
    ...pendingPackages.map(packageToProp),
    ...pendingTransports.map(transportToProp),
    ...pendingGuides.map(guideToProp),
    ...pendingProviders.map(providerToProp),
    ...pendingServices.map(serviceToProp),
    ...pendingRentals.map(rentalToProp),
    ...pendingMedia.map(mediaToProp),
    ...pendingRestaurants.map(restaurantToProp),
  ];
  // Verification only applies to entities with documents
  // (hotels/homestays/companies/transport providers).
  // Tagged with a group so the verification screen can show one card per
  // service and drill into it.
  const allProperties: PropertyRow[] = [
    ...tagGroup(allHotels as PropertyRow[], "hotels"),
    ...tagGroup(allHomestays, "homestays"),
    ...tagGroup(allHostels, "hostels"),
    ...tagGroup(allCompanies.map(companyToProp), "tours"),
    ...tagGroup(allProviders.map(providerToProp), "transport"),
    ...tagGroup(allGuides.map(guideToProp), "guides"),
    ...tagGroup(allPackages.map(packageToProp), "tour-packages"),
    ...tagGroup(allTransports.map(transportToProp), "transport-vehicles"),
    ...tagGroup(allMedia.map(mediaToProp), "media"),
    ...tagGroup(allRestaurants.map(restaurantToProp), "restaurants"),
  ];
  React.useEffect(() => {
    refresh();
    // Poll so new approvals / edit requests surface (and alert) without reload.
    const t = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 45000);
    return () => clearInterval(t);
  }, [refresh]);

  // Arm sound + desktop notifications once (after first gesture).
  React.useEffect(() => {
    armNotifications();
  }, []);

  // Alert the admin when new edit requests or approvals arrive.
  const prevEdits = React.useRef<number | null>(null);
  React.useEffect(() => {
    const n = pendingEdits.length;
    if (prevEdits.current !== null && n > prevEdits.current) {
      notifyPing(
        `New edit request from a provider — ${n} awaiting review`
      );
    }
    prevEdits.current = n;
  }, [pendingEdits]);

  /* Counted together, because a co-working space waiting is a listing waiting.
     Splitting the badge would have reproduced the bug in a smaller way: a
     number that looks like the whole queue and is not. */
  const approvalsWaiting = pendingProperties.length + (otherPending?.length ?? 0);

  const prevApprovals = React.useRef<number | null>(null);
  React.useEffect(() => {
    const n = approvalsWaiting;
    if (prevApprovals.current !== null && n > prevApprovals.current) {
      notifyPing(`New listing pending approval — ${n} awaiting review`);
    }
    prevApprovals.current = n;
  }, [approvalsWaiting]);

  // Admin ↔ owner message threads.
  const threadRows: BookingRow[] = adminThreads.map(
    (t) =>
      ({
        id: t.threadId,
        hotel_title: "Provider",
        customer_email: t.ownerEmail,
        customer_name: t.ownerEmail,
      }) as unknown as BookingRow
  );
  const { unread: msgUnread, markSeen: markMsgSeen } = useUnread(
    adminThreads.map((t) => t.threadId),
    user?.email ?? ""
  );
  const openThread = (b: BookingRow) => {
    markMsgSeen(b.id);
    setChatThread(b);
  };
  const startThreadWith = (email: string) => {
    const e = email.trim().toLowerCase();
    if (!e) return;
    setChatThread({
      id: adminThreadId(e),
      hotel_title: "Provider",
      customer_email: e,
      customer_name: e,
    } as unknown as BookingRow);
  };

  // Open a thread when the admin clicks its navbar notification.
  React.useEffect(() => {
    const tryOpen = (id: string | null) => {
      if (!id) return;
      const t = adminThreads.find((x) => x.threadId === id);
      if (!t) return;
      try {
        localStorage.removeItem("safarigb_open_chat");
      } catch {
        /* ignore */
      }
      markMsgSeen(id);
      setChatThread({
        id,
        hotel_title: "Provider",
        customer_email: t.ownerEmail,
        customer_name: t.ownerEmail,
      } as unknown as BookingRow);
    };
    try {
      tryOpen(localStorage.getItem("safarigb_open_chat"));
    } catch {
      /* ignore */
    }
    const handler = (e: Event) => tryOpen((e as CustomEvent<string>).detail);
    window.addEventListener("safarigb:open-chat", handler);
    return () => window.removeEventListener("safarigb:open-chat", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminThreads]);

  /* The account could not be loaded, so "not an admin" is not known — only
     assumed. Sending an administrator to /signin on a failed request looks
     like being locked out; say what happened and offer a retry instead. */
  const accountUnknown = ready && !!user && user.role !== "admin" && !!user.profileUnreadable;

  React.useEffect(() => {
    if (accountUnknown) return;
    if (ready && (!user || user.role !== "admin")) router.replace("/signin");
  }, [ready, user, router, accountUnknown]);

  if (accountUnknown) {
    return (
      <div className="container-px py-24 text-center">
        <p className="font-semibold text-forest">We could not load your account.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Check your internet connection and this computer&apos;s date and time, then try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 rounded-full bg-forest px-5 py-2 text-sm font-semibold text-white hover:bg-forest-700"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!ready || !user || user.role !== "admin") {
    return (
      <div className="container-px py-24 text-center text-muted-foreground">
        Loading admin…
      </div>
    );
  }

  const isHotelId = (id: string) => allHotels.some((h) => h.id === id);
  const isHomestayId = (id: string) => allHomestays.some((h) => h.id === id);
  const isHostelId = (id: string) => allHostels.some((h) => h.id === id);
  const isProviderId = (id: string) => allProviders.some((p) => p.id === id);
  const isGuideId = (id: string) => allGuides.some((g) => g.id === id);
  const isPackageId = (id: string) => allPackages.some((p) => p.id === id);
  const isTransportId = (id: string) => allTransports.some((t) => t.id === id);
  const isMediaId = (id: string) => allMedia.some((m) => m.id === id);
  const isRestaurantId = (id: string) => allRestaurants.some((r) => r.id === id);
  const act = async (id: string, status: "approved" | "rejected") => {
    if (pendingHotels.some((h) => h.id === id)) await setHotelStatus(id, status);
    else if (pendingHomestays.some((h) => h.id === id))
      await setHomestayStatus(id, status);
    else if (pendingHostels.some((h) => h.id === id))
      await setHostelStatus(id, status);
    else if (pendingCompanies.some((c) => c.id === id))
      await setCompanyStatus(id, status);
    else if (pendingPackages.some((p) => p.id === id))
      await setPackageStatus(id, status);
    else if (pendingTransports.some((t) => t.id === id))
      await setTransportStatus(id, status);
    else if (pendingGuides.some((g) => g.id === id))
      await setGuideStatus(id, status);
    else if (pendingProviders.some((p) => p.id === id))
      await setProviderStatus(id, status);
    else if (pendingServices.some((s) => s.id === id))
      await setServiceStatus(id, status);
    else if (pendingRentals.some((r) => r.id === id))
      await setRentalStatus(id, status);
    else if (pendingMedia.some((m) => m.id === id))
      await setMediaProviderStatus(id, status);
    else if (pendingRestaurants.some((r) => r.id === id))
      await setRestaurantStatus(id, status);
    await refresh();
  };
  const verify = async (id: string, verified: boolean) => {
    if (isHotelId(id)) await setHotelVerified(id, verified);
    else if (isHomestayId(id)) await setHomestayVerified(id, verified);
    else if (isHostelId(id)) await setHostelVerified(id, verified);
    else if (isProviderId(id)) await setProviderVerified(id, verified);
    else if (isGuideId(id)) await setGuideVerified(id, verified);
    else if (isMediaId(id)) await setMediaProviderVerified(id, verified);
    else if (isRestaurantId(id)) await setRestaurantVerified(id, verified);
    else await setCompanyVerified(id, verified);
    await refresh();
  };
  /* Was a chain of eight per-table setters, which meant a new featurable
     table needed a ninth — and packages and vehicles fell through to
     setCompanyFeatured, writing to tour_companies for an id that is not in
     it. Resolving the table once and updating the column is the same
     operation for every one of them. */
  const feature = async (id: string, featured: boolean) => {
    await setFeaturedFlag(tableForId(id), id, featured);
    await refresh();
  };
  /* One place that answers "which table is this id in?", used by both the
     badge dropdown and the position box below. Two copies of this chain
     would be two chances for them to disagree about, say, a guide. */
  const tableForId = (id: string) =>
    isHotelId(id)
      ? "hotels"
      : isHomestayId(id)
        ? "homestays"
        : isHostelId(id)
          ? "hostels"
          : isProviderId(id)
          ? "transport_providers"
          : isGuideId(id)
            ? "tour_guides"
            : isMediaId(id)
              ? "media_providers"
              : isRestaurantId(id)
                ? "restaurants"
                : isPackageId(id)
                  ? "tour_packages"
                  : isTransportId(id)
                    ? "transports"
                    : "tour_companies";

  const setRanking = async (id: string, badge: string) => {
    await setRankingBadge(tableForId(id), id, badge);
    await refresh();
  };

  /** Position within the home page featured row. Null clears it. */
  const setOrder = async (id: string, order: number | null) => {
    await setFeaturedOrder(tableForId(id), id, order);
    await refresh();
  };
  const approveEdit = async (table: string, id: string) => {
    await approvePendingEdit(table, id);
    await refresh();
  };
  const rejectEdit = async (table: string, id: string) => {
    await rejectPendingEdit(table, id);
    await refresh();
  };

  const handleSignOut = () => {
    logout();
    router.push("/");
  };

  return (
    <div className="container-px py-10">
      <div className="flex items-center gap-2">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-forest text-gold shadow-premium">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <h1 className="font-display text-3xl font-bold text-forest">
          Admin Dashboard
        </h1>
      </div>
      <p className="mt-1 text-muted-foreground">
        Platform overview, listings, approvals and users.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr] rego-dash" {...drill.gridProps}>
        <DashboardBack onClick={drill.back} />
        {/* Sidebar */}
        <aside>
          <div className="sticky top-24 rounded-3xl border border-border/70 bg-card p-3 shadow-premium">
            <nav className="space-y-1">
              {nav.map((n) => {
                const Icon = n.icon;
                return (
                  <button
                    key={n.id}
                    onClick={() => setTab(n.id)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                      tab === n.id
                        ? "bg-gradient-forest text-white shadow-premium"
                        : "text-forest hover:bg-muted"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {n.label}
                    {n.id === "approvals" && approvalsWaiting > 0 && (
                      <span className="ml-auto rounded-full bg-gold px-2 text-[10px] font-bold text-forest-900">
                        {approvalsWaiting}
                      </span>
                    )}
                    {n.id === "edits" && pendingEdits.length > 0 && (
                      <span className="ml-auto rounded-full bg-gold px-2 text-[10px] font-bold text-forest-900">
                        {pendingEdits.length}
                      </span>
                    )}
                    {n.id === "messages" && msgUnread.size > 0 && (
                      <span className="ml-auto rounded-full bg-red-500 px-2 text-[10px] font-bold text-white">
                        {msgUnread.size}
                      </span>
                    )}
                  </button>
                );
              })}
              {/* A LINK, not a tab.
                  Flights lives on its own route rather than inside this file,
                  which is already ~2,700 lines in one client component. An
                  anchor here costs nothing and does not touch the Tab union
                  or the tab logic — but without it the flights admin is
                  reachable only by typing the URL, which is the same as not
                  existing. */}
              <Link
                href="/admin/flights"
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-forest hover:bg-muted"
              >
                <Plane className="h-4 w-4" />
                Flights
              </Link>

              <div className="my-2 border-t border-border" />

              <button
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-forest hover:bg-muted"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </nav>
          </div>
        </aside>

        {/* Content */}
        <div>
          {tab === "analytics" && <AdminAnalytics />}

          {tab === "clients" && <AdminClientPasswords />}

          {tab === "overview" && (
            <Overview pending={approvalsWaiting} added={added.length} />
          )}
          {tab === "listings" && (
            <ListingsTable
              added={added}
              onDelete={(l) => {
                removeListing(l.ownerEmail, l.id);
                refresh();
              }}
            />
          )}
          {tab === "add" && (
            <AddListingAdmin
              onAdded={() => {
                refresh();
                setTab("listings");
              }}
            />
          )}
          {tab === "approvals" && (
            <div className="space-y-6">
              <Approvals items={pendingProperties} onAct={act} />
              <OtherPendingListings items={otherPending} onDecided={refresh} />
            </div>
          )}
          {tab === "edits" && (
            <PendingEditsAdmin
              edits={pendingEdits}
              onApprove={approveEdit}
              onReject={rejectEdit}
            />
          )}
          {tab === "verification" && (
            <VerificationAdmin
              items={allProperties}
              onToggle={verify}
              onFeature={feature}
              onRanking={setRanking}
              onOrder={setOrder}
            />
          )}
          {tab === "roadside" && <AdminRoadside />}
          {tab === "road-updates" && <AdminRoadUpdates />}
          {tab === "events" && <AdminEvents />}
          {tab === "coworking" && <AdminCoworking />}
          {tab === "solo" && <AdminSolo />}
          {tab === "safarnama" && <AdminSafarnama />}
          {tab === "regomap" && <AdminRegoMap />}
          {tab === "activities" && <AdminActivities />}
          {tab === "messages" && (
            <div className="space-y-5">
              {/* Team conversations first: they are the ones somebody is
                  waiting on a reply for. Provider chat is below. */}
              <AdminTeamMessages />
              <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-premium">
                <h2 className="font-display text-xl font-bold text-forest">
                  Message a provider
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Start a conversation with any owner by their account email.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    value={newOwnerEmail}
                    onChange={(e) => setNewOwnerEmail(e.target.value)}
                    placeholder="owner@email.com"
                    className="auth-input flex-1"
                  />
                  <Button
                    variant="gold"
                    className="rounded-lg"
                    onClick={() => {
                      startThreadWith(newOwnerEmail);
                      setNewOwnerEmail("");
                    }}
                  >
                    <MessageSquare className="h-4 w-4" /> Open chat
                  </Button>
                </div>
              </div>
              <MessagesInbox
                bookings={threadRows}
                unread={msgUnread}
                otherLabelFor={(b) => b.customer_email}
                onOpen={openThread}
              />
            </div>
          )}
          {tab === "destinations" && (
            <DestinationsAdmin rows={destRows} onChange={refresh} />
          )}
          {tab === "keyword-pages" && <AdminLandingPages />}
          {tab === "markets" && <MarketAreas />}
          {tab === "team" && <TeamManagement />}
          {tab === "blog" && <AdminBlog />}
          {tab === "manage" && <AdminListingsManager />}
          {tab === "hero" && <AdminHeroImage />}
          {tab === "about" && <AdminAbout />}
          {tab === "contact" && <AdminContact />}
          {tab === "ads" && <AdminAds />}
          {tab === "legal" && <AdminLegal />}
          {tab === "careers" && <AdminCareers />}
          {tab === "service-requests" && <AdminServiceRequests />}
          {tab === "jobs-portal" && <AdminJobs />}
          {tab === "applications" && <AdminApplications />}
          {tab === "cancellations" && <AdminCancellations />}
          {tab === "notify" && <AdminBroadcast />}
          {tab === "subscription" && <AdminSubscription />}
          {tab === "expeditions" && <AdminExpeditions />}
          {tab === "users" && <UsersTable />}
          {tab === "auth-security" && <AdminAuthSecurity />}
          {tab === "deletion-requests" && <AdminDeletionRequests />}
        </div>
      </div>

      {chatThread && (
        <ChatModal
          booking={chatThread}
          currentEmail={user.email}
          currentName="Rego Admin"
          otherLabel={chatThread.customer_email}
          onSeen={() => markMsgSeen(chatThread.id)}
          onClose={() => setChatThread(null)}
        />
      )}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-premium transition-all hover:-translate-y-0.5 hover:shadow-premium-lg">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-forest text-gold shadow-premium">
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-4 font-display text-3xl font-bold text-forest">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

function Overview({ pending, added }: { pending: number; added: number }) {
  // Real counts from the database — no placeholder figures.
  const [stats, setStats] = React.useState<AdminOverviewStats | null>(null);
  React.useEffect(() => {
    let active = true;
    getAdminOverviewStats().then((s) => {
      if (active) setStats(s);
    });
    return () => {
      active = false;
    };
  }, []);
  const show = (n: number | undefined) => (stats ? String(n ?? 0) : "…");

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Building2}
          label="Total listings"
          value={stats ? String(stats.listings + added) : "…"}
        />
        <StatCard icon={Users} label="Registered users" value={show(stats?.users)} />
        <StatCard icon={CalendarCheck} label="Bookings" value={show(stats?.bookings)} />
        <StatCard icon={ShieldCheck} label="Pending approvals" value={String(pending)} />
      </div>
      <div className="rounded-2xl border border-border bg-card p-6 shadow-premium">
        <h2 className="font-display text-lg font-bold text-forest">
          Pending approvals
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {pending > 0
            ? `${pending} partner listings are waiting for review.`
            : "All caught up — no listings pending."}
        </p>
      </div>
    </div>
  );
}

function ListingsTable({
  added,
  onDelete,
}: {
  added: PartnerListing[];
  onDelete: (l: PartnerListing) => void;
}) {
  const [q, setQ] = React.useState("");
  // Real, approved listings from the database (no sample data).
  const [dbListings, setDbListings] = React.useState<Listing[] | null>(null);

  /* ------------------------------------------------------------------
     WHICH TABLE DID EACH ROW COME FROM?

     feedAllListings() flattens eleven tables into one uniform Listing,
     and a Listing carries no table name — so this screen could show a
     listing and had no way to act on it. Category is not enough either:
     "Transport" alone is four different tables (transports,
     transport_services, rental_vehicles, transport_providers).

     getAllManagedListings() already returns the table alongside each id,
     so one extra fetch gives the mapping. A row whose id is absent from
     that map simply gets no buttons rather than a guessed table — the
     safe direction for an action that is permanent.
     ------------------------------------------------------------------ */
  const [managed, setManaged] = React.useState<ManagedListing[]>([]);
  const [busy, setBusy] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    let active = true;
    feedAllListings().then((rows) => {
      if (active) setDbListings(rows);
    });
    getAllManagedListings().then((rows) => {
      if (active) setManaged(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => load(), [load]);

  const tableById = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const l of managed) m.set(l.id, l.table);
    return m;
  }, [managed]);

  /* Hide and delete both reload afterwards, so the row leaving the list is
     the database's answer and not an optimistic guess. */
  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
      setDbListings(null);
      load();
    } finally {
      setBusy(null);
    }
  };

  const match = (l: { title?: string; location?: string; category?: string }) => {
    if (!q.trim()) return true;
    const t = q.trim().toLowerCase();
    return (
      (l.title ?? "").toLowerCase().includes(t) ||
      (l.location ?? "").toLowerCase().includes(t) ||
      (getCategory(l.category as never)?.name ?? "").toLowerCase().includes(t)
    );
  };
  const loading = dbListings === null;

  // Which service category is being viewed (null = the category card grid).
  const [openCat, setOpenCat] = React.useState<string | null>(null);

  const all = React.useMemo(
    () => [
      ...added.map((l) => ({ ...l, __new: true as const })),
      ...(dbListings ?? []).map((l) => ({ ...l, __new: false as const })),
    ],
    [added, dbListings]
  );

  // Count per category so each card shows how many listings it holds.
  const countByCat = React.useMemo(() => {
    const m: Record<string, number> = {};
    for (const l of all) m[l.category] = (m[l.category] ?? 0) + 1;
    return m;
  }, [all]);

  /* ---------- Category card grid ---------- */
  if (!openCat) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-forest">Listings by Service</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {loading
              ? "Loading listings…"
              : `${all.length} live listing${all.length === 1 ? "" : "s"} across ${
                  Object.keys(countByCat).length
                } service${Object.keys(countByCat).length === 1 ? "" : "s"}. Open a service to see its listings.`}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {categories.map((c) => {
            const count = countByCat[c.slug] ?? 0;
            const Icon = c.icon;
            return (
              <button
                key={c.slug}
                onClick={() => setOpenCat(c.slug)}
                disabled={count === 0}
                className={cn(
                  "group flex flex-col items-start rounded-2xl border border-border/70 bg-card p-4 text-left shadow-premium transition-all",
                  count > 0
                    ? "hover:-translate-y-0.5 hover:border-forest-200 hover:shadow-premium-lg"
                    : "opacity-60"
                )}
              >
                <span
                  className={cn(
                    "grid h-11 w-11 place-items-center rounded-2xl transition-colors",
                    count > 0
                      ? "bg-gradient-forest text-gold"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-3 font-display text-sm font-bold leading-snug text-forest">
                  {c.name}
                </p>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{c.tagline}</p>
                <span className="mt-3 flex w-full items-center justify-between">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-bold",
                      count > 0 ? "bg-forest-50 text-forest-700" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {count} listing{count === 1 ? "" : "s"}
                  </span>
                  {count > 0 && (
                    <ArrowRight className="h-4 w-4 text-forest-600 transition-transform group-hover:translate-x-0.5" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* ---------- One category's listings ---------- */
  const catName = getCategory(openCat as never)?.name ?? openCat;
  const inCat = all.filter((l) => l.category === openCat).filter(match);
  const addedRows = inCat.filter((l) => l.__new);
  const listingRows = inCat.filter((l) => !l.__new);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => {
            setOpenCat(null);
            setQ("");
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-forest hover:bg-muted"
        >
          <ChevronLeft className="h-4 w-4" /> All services
        </button>
        <h2 className="font-display text-lg font-bold text-forest">{catName}</h2>
      </div>

      <div className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-premium">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Search in ${catName}…`}
          className="w-full bg-transparent text-sm focus:outline-none"
        />
        <span className="shrink-0 text-xs text-muted-foreground">
          {loading ? "…" : `${inCat.length} listings`}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-3 font-semibold">Listing</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Location</th>
              <th className="px-4 py-3 font-semibold">Price</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Loading listings…</td></tr>
            )}
            {!loading && addedRows.length === 0 && listingRows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                  {q.trim()
                    ? "No listings match your search."
                    : "No listings yet. Approved provider listings will appear here."}
                </td>
              </tr>
            )}
            {addedRows.map((l) => (
              <tr key={l.id} className="border-b border-border bg-gold/5 last:border-0">
                <td className="px-4 py-3 font-medium text-forest">{l.title}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {getCategory(l.category)?.name}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{l.location}</td>
                <td className="px-4 py-3 font-semibold text-forest">
                  {formatPrice(l.price)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold-700">
                      New
                    </span>
                    <button
                      onClick={() => onDelete(l)}
                      aria-label="Delete"
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {listingRows.map((l) => {
              const table = tableById.get(l.id);
              const key = `${table}:${l.id}`;
              const isBusy = busy === key;
              /* What the confirm dialogs name. Titles repeat across a fleet —
                 three vehicles called "Car" is normal — so the location and
                 price go in too, because they are what distinguishes the row
                 on this screen. */
              const what = `"${l.title}" — ${l.location}, ${formatPrice(l.price)}`;
              return (
              <tr key={l.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">
                  <Link
                    href={`/listings/${l.id}`}
                    className="font-medium text-forest hover:text-gold"
                  >
                    {l.title}
                  </Link>
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {getCategory(l.category)?.name}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{l.location}</td>
                <td className="px-4 py-3 font-semibold text-forest">
                  {formatPrice(l.price)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">
                      Live
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                      {l.rating.toFixed(1)}
                    </span>

                    {table && (
                      <>
                        <button
                          disabled={isBusy}
                          title="Take off the public site — reversible from Manage Listings"
                          aria-label="Hide from the site"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Hide ${what} from the site?\n\nIt stays in the database and can be restored from Manage Listings.`
                              )
                            ) {
                              act(key, () => adminHideListing(table, l.id));
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] font-semibold text-forest hover:bg-muted disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                          Hide
                        </button>
                        <button
                          disabled={isBusy}
                          title="Delete permanently — cannot be undone"
                          aria-label="Delete permanently"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Permanently delete ${what}?\n\nThis cannot be undone. To take it off the site without losing it, use Hide instead.`
                              )
                            ) {
                              act(key, () => adminDeleteListing(table, l.id));
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </div>
    </div>
  );
}

function AdminAddField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-forest">
        {label} {required && <span className="text-gold-600">*</span>}
      </span>
      {children}
    </label>
  );
}

function AddListingAdmin({ onAdded }: { onAdded: () => void }) {
  const [category, setCategory] = React.useState<CategorySlug>("hotels");
  const [title, setTitle] = React.useState("");
  const [owner, setOwner] = React.useState("");
  const [location, setLocation] = React.useState<string>(locations[0]);
  const [price, setPrice] = React.useState("");
  const [unit, setUnit] = React.useState("night");
  const [description, setDescription] = React.useState("");
  const [image, setImage] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [error, setError] = React.useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const priceNum = Number(price);
    if (!title.trim() || !priceNum) {
      setError("Please add a title and a valid price.");
      return;
    }
    addListing({
      ownerEmail: owner.trim() || "admin@rego.com",
      title: title.trim(),
      category,
      location,
      price: priceNum,
      unit: unit.trim() || "night",
      description: description.trim(),
      image: image.trim(),
      phone: phone.trim() || undefined,
    });
    onAdded();
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-premium sm:p-8"
    >
      <div>
        <h2 className="font-display text-xl font-bold text-forest">
          Add a listing (any category)
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a listing on behalf of a provider who needs help getting set up.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <AdminAddField label="Listing title" required>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Snow Peak Guesthouse"
            className="auth-input"
          />
        </AdminAddField>
        <AdminAddField label="Category" required>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CategorySlug)}
            className="auth-input"
          >
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </AdminAddField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <AdminAddField label="Provider / owner email">
          <input
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            placeholder="owner@example.com (optional)"
            className="auth-input"
          />
        </AdminAddField>
        <AdminAddField label="Location" required>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="auth-input"
          >
            {locations.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </AdminAddField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <AdminAddField label="Price (PKR)" required>
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="25000"
            className="auth-input"
          />
        </AdminAddField>
        <AdminAddField label="Per (unit)">
          <input
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="night / day / person"
            className="auth-input"
          />
        </AdminAddField>
      </div>

      <AdminAddField label="Description">
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description of the service…"
          className="auth-input resize-none"
        />
      </AdminAddField>

      <div className="grid gap-4 sm:grid-cols-2">
        <AdminAddField label="Image URL (optional)">
          <input
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="https://… (blank = default image)"
            className="auth-input"
          />
        </AdminAddField>
        <AdminAddField label="Phone / WhatsApp">
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+92 3xx xxxxxxx"
            className="auth-input"
          />
        </AdminAddField>
      </div>

      <Button type="submit" variant="gold" size="lg" className="w-full rounded-lg">
        Publish listing
      </Button>
    </form>
  );
}

function PendingEditsAdmin({
  edits,
  onApprove,
  onReject,
}: {
  edits: PendingEdit[];
  onApprove: (table: string, id: string) => void;
  onReject: (table: string, id: string) => void;
}) {
  if (edits.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-muted/40 py-16 text-center">
        <Pencil className="mx-auto h-10 w-10 text-forest-600" />
        <p className="mt-2 font-display text-lg font-semibold text-forest">
          No edit requests
        </p>
        <p className="text-sm text-muted-foreground">
          When an approved listing is edited, the changes wait here for your
          approval before going live.
        </p>
      </div>
    );
  }
  return (
    <div>
      <h2 className="font-display text-xl font-bold text-forest">Edit requests</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        These approved listings have edits awaiting your review. The current
        version stays live until you approve the changes.
      </p>
      <div className="mt-5 space-y-3">
        {edits.map((e) => (
          <div key={`${e.table}-${e.id}`} className="rounded-3xl border border-border/70 bg-card p-5 shadow-premium">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-forest-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-forest-600">
                  {e.label}
                </span>
                <p className="mt-1 font-display text-base font-semibold text-forest">{e.title}</p>
                {e.pending_at && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" /> Submitted {new Date(e.pending_at).toLocaleString("en-GB")}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button onClick={() => onApprove(e.table, e.id)} className="flex items-center gap-1.5 rounded-xl bg-gradient-forest px-3.5 py-2 text-sm font-semibold text-white shadow-soft hover:-translate-y-0.5">
                  <CheckCircle2 className="h-4 w-4" /> Approve changes
                </button>
                <button onClick={() => onReject(e.table, e.id)} className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50">
                  <XCircle className="h-4 w-4" /> Discard
                </button>
              </div>
            </div>
            {e.changes.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No visible field changes (media/booking settings).</p>
            ) : (
              <div className="mt-3 overflow-hidden rounded-xl border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Field</th>
                      <th className="px-3 py-2">Current</th>
                      <th className="px-3 py-2"></th>
                      <th className="px-3 py-2">New</th>
                    </tr>
                  </thead>
                  <tbody>
                    {e.changes.map((c) => (
                      <tr key={c.field} className="border-t border-border align-top">
                        <td className="px-3 py-2 font-medium text-forest">{c.field.replace(/_/g, " ")}</td>
                        <td className="px-3 py-2 text-muted-foreground line-through">{String(c.from)}</td>
                        <td className="px-3 py-2 text-forest-600"><ArrowRight className="h-4 w-4" /></td>
                        <td className="px-3 py-2 font-medium text-forest">{String(c.to)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* Everything ADMIN_NATIVE_APPROVAL_TABLES does not cover, read through the
   shared library. Hidden entirely when there is nothing waiting, so on a
   normal day the Approvals tab looks exactly as it did — this appears only
   when a registration would otherwise have gone unseen. */
function OtherPendingListings({
  items,
  onDecided,
}: {
  items: PendingListing[] | null;
  onDecided: () => void | Promise<void>;
}) {
  if (items !== null && items.length === 0) return null;

  return (
    <section>
      <h3 className="mb-1 font-display text-lg font-bold text-forest">
        Also waiting
      </h3>
      <p className="mb-3 text-sm text-muted-foreground">
        Co-working, roadside, expeditions and the other newer listing types.
        The same rows the team portal reviews — one status, not a copy.
      </p>
      <ApprovalQueue
        items={items}
        mayApprove
        mayReject
        emptyLine="Nothing waiting here."
        onDecided={onDecided}
      />
    </section>
  );
}

function Approvals({
  items,
  onAct,
}: {
  items: PropertyRow[];
  onAct: (id: string, status: "approved" | "rejected") => void;
}) {
  const [openId, setOpenId] = React.useState<string | null>(null);

  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-muted/40 py-16 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-forest-600" />
        <p className="mt-2 font-display text-lg font-semibold text-forest">
          All caught up
        </p>
        <p className="text-sm text-muted-foreground">
          No properties waiting for approval.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Review each property&apos;s details and documents, then approve or reject.
      </p>
      {items.map((a) => {
        const open = openId === a.id;
        const gallery = (a.gallery ?? []).filter(Boolean);
        return (
          <div
            key={a.id}
            className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-premium"
          >
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo(a.image)}
                  alt={a.title}
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <h3 className="font-display text-base font-semibold text-forest">
                    {a.title}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {a.category_label} · {a.location} · {formatPrice(a.price)}/
                    {a.unit}
                  </p>
                  <p className="break-all text-xs text-muted-foreground">
                    by {a.owner_email ?? "unknown"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setOpenId(open ? null : a.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-forest hover:bg-muted"
                >
                  <Eye className="h-4 w-4" /> {open ? "Hide" : "Review"} details
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 transition-transform",
                      open && "rotate-180"
                    )}
                  />
                </button>
                <button
                  onClick={() => onAct(a.id, "approved")}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-forest px-3.5 py-2 text-sm font-semibold text-white shadow-soft transition-transform hover:-translate-y-0.5"
                >
                  <CheckCircle2 className="h-4 w-4" /> Approve
                </button>
                <button
                  onClick={() => onAct(a.id, "rejected")}
                  className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                >
                  <XCircle className="h-4 w-4" /> Reject
                </button>
              </div>
            </div>

            {open && (
              <div className="space-y-5 border-t border-border bg-muted/20 p-4 sm:p-5">
                {a.description && (
                  <div>
                    <DetailLabel>Description</DetailLabel>
                    <p className="mt-1 text-sm leading-relaxed text-forest/90">
                      {a.description}
                    </p>
                  </div>
                )}

                <div className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {a.address && <KV k="Address" v={a.address} />}
                  {a.checkin_time && <KV k="Check-in" v={a.checkin_time} />}
                  {a.checkout_time && <KV k="Check-out" v={a.checkout_time} />}
                </div>

                {a.amenities && a.amenities.length > 0 && (
                  <div>
                    <DetailLabel>Amenities</DetailLabel>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {a.amenities.map((am) => (
                        <span
                          key={am}
                          className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-forest/80 ring-1 ring-border"
                        >
                          {am}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(a.house_rules || a.cancellation_policy) && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {a.house_rules && (
                      <div>
                        <DetailLabel>House rules</DetailLabel>
                        <p className="mt-1 whitespace-pre-line text-sm text-forest/90">
                          {a.house_rules}
                        </p>
                      </div>
                    )}
                    {a.cancellation_policy && (
                      <div>
                        <DetailLabel>Cancellation policy</DetailLabel>
                        <p className="mt-1 whitespace-pre-line text-sm text-forest/90">
                          {a.cancellation_policy}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {gallery.length > 0 && (
                  <div>
                    <DetailLabel>Gallery</DetailLabel>
                    <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {gallery.map((src, i) => (
                        <a
                          key={i}
                          href={src}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block h-20 overflow-hidden rounded-lg border border-border"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photo(src)}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <DetailLabel>Verification</DetailLabel>
                  <div className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    <KV k="Reg / license #" v={a.reg_number || "—"} />
                    <KV k="Owner CNIC" v={a.owner_cnic || "—"} />
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <DocThumb label="Certificate / license" url={a.license_doc} />
                    <DocThumb label="Owner ID" url={a.owner_cnic_doc} />
                    <DocThumb label="Ownership proof" url={a.ownership_doc} />
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DetailLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </p>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <p>
      <span className="text-muted-foreground">{k}: </span>
      <span className="font-medium text-forest">{v}</span>
    </p>
  );
}

function DocThumb({ label, url }: { label: string; url: string | null }) {
  if (!url) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 text-center">
        <FileText className="mx-auto h-5 w-5 text-muted-foreground" />
        <p className="mt-1 text-[11px] font-medium text-forest">{label}</p>
        <p className="text-[10px] text-muted-foreground">Not provided</p>
      </div>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="group block overflow-hidden rounded-lg border border-border"
    >
      <div className="h-24 w-full overflow-hidden bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={label}
          className="h-full w-full object-cover transition-transform group-hover:scale-105"
        />
      </div>
      <p className="px-2 py-1 text-[11px] font-medium text-forest">{label}</p>
    </a>
  );
}

function VerificationAdmin({
  items,
  onToggle,
  onFeature,
  onRanking,
  onOrder,
}: {
  items: PropertyRow[];
  onToggle: (id: string, verified: boolean) => void;
  onFeature: (id: string, featured: boolean) => void;
  onRanking: (id: string, badge: string) => void;
  /** Home page position for a featured listing; null clears it. */
  onOrder: (id: string, order: number | null) => void;
}) {
  // null = the service card grid; otherwise the group being reviewed.
  const [openGroup, setOpenGroup] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [only, setOnly] = React.useState<"all" | "pending" | "verified">("all");

  const stats = React.useMemo(() => {
    const m: Record<string, { total: number; pending: number }> = {};
    for (const g of VERIFY_GROUPS) m[g.key] = { total: 0, pending: 0 };
    for (const r of items) {
      const k = r.group ?? "";
      if (!m[k]) continue;
      m[k].total += 1;
      if (!r.verified) m[k].pending += 1;
    }
    return m;
  }, [items]);

  const totalPending = React.useMemo(
    () => items.filter((r) => !r.verified).length,
    [items]
  );

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/40 py-16 text-center">
        <BadgeCheck className="mx-auto h-10 w-10 text-forest-600" />
        <p className="mt-2 font-display text-lg font-semibold text-forest">
          No listings to verify
        </p>
        <p className="text-sm text-muted-foreground">
          Listings submitted by providers will appear here for document review.
        </p>
      </div>
    );
  }

  /* ---------- Service card grid ---------- */
  if (!openGroup) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-forest">
            Verification by Service
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {totalPending > 0 ? (
              <>
                <span className="font-semibold text-gold-700">
                  {totalPending} awaiting verification
                </span>{" "}
                across {items.length} listing{items.length === 1 ? "" : "s"}. Open a
                service to review its documents.
              </>
            ) : (
              <>
                All {items.length} listing{items.length === 1 ? "" : "s"} are
                verified. Open a service to review or revoke.
              </>
            )}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {VERIFY_GROUPS.map((g) => {
            const s = stats[g.key] ?? { total: 0, pending: 0 };
            const Icon = g.icon;
            return (
              <button
                key={g.key}
                onClick={() => {
                  setOpenGroup(g.key);
                  setQ("");
                  setOnly(s.pending > 0 ? "pending" : "all");
                }}
                disabled={s.total === 0}
                className={cn(
                  "group relative flex flex-col items-start rounded-2xl border border-border/70 bg-card p-4 text-left shadow-premium transition-all",
                  s.total > 0
                    ? "hover:-translate-y-0.5 hover:border-forest-200 hover:shadow-premium-lg"
                    : "opacity-60"
                )}
              >
                {s.pending > 0 && (
                  <span className="absolute right-3 top-3 rounded-full bg-gradient-gold px-2 py-0.5 text-[10px] font-bold text-forest-900">
                    {s.pending} to review
                  </span>
                )}
                <span
                  className={cn(
                    "grid h-11 w-11 place-items-center rounded-2xl transition-colors",
                    s.total > 0
                      ? "bg-gradient-forest text-gold"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-3 font-display text-sm font-bold leading-snug text-forest">
                  {g.label}
                </p>
                <span className="mt-3 flex w-full items-center justify-between">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-bold",
                      s.total > 0
                        ? "bg-forest-50 text-forest-700"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {s.total} listing{s.total === 1 ? "" : "s"}
                  </span>
                  {s.total > 0 && (
                    <ArrowRight className="h-4 w-4 text-forest-600 transition-transform group-hover:translate-x-0.5" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* ---------- One service's listings ---------- */
  const group = VERIFY_GROUPS.find((g) => g.key === openGroup);
  const term = q.trim().toLowerCase();
  const inGroup = items
    .filter((r) => r.group === openGroup)
    .filter((r) =>
      only === "all" ? true : only === "pending" ? !r.verified : r.verified
    )
    .filter((r) =>
      term
        ? `${r.title} ${r.location} ${r.owner_email ?? ""}`.toLowerCase().includes(term)
        : true
    )
    /* Same order the public category page uses: ranked first (1, 2, 3 …),
       then the rest as before. */
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const ra = a.r.featured_order && a.r.featured_order > 0 ? a.r.featured_order : Infinity;
      const rb = b.r.featured_order && b.r.featured_order > 0 ? b.r.featured_order : Infinity;
      return ra - rb || a.i - b.i;
    })
    .map(({ r }) => r);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={() => {
            setOpenGroup(null);
            setQ("");
            setOnly("all");
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-forest hover:bg-muted"
        >
          <ChevronLeft className="h-4 w-4" /> All services
        </button>
        <h2 className="font-display text-lg font-bold text-forest">
          {group?.label ?? openGroup}
        </h2>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-border bg-card px-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search in ${group?.label ?? "this service"}…`}
            className="w-full bg-transparent py-2 text-sm focus:outline-none"
          />
        </div>
        {(["pending", "verified", "all"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setOnly(k)}
            className={cn(
              "rounded-lg border px-3 py-2 text-sm font-semibold transition-colors",
              only === k
                ? "border-forest-600 bg-forest-50 text-forest"
                : "border-border bg-card text-muted-foreground hover:text-forest"
            )}
          >
            {k === "pending" ? "To review" : k === "verified" ? "Verified" : "All"}
          </button>
        ))}
        <span className="text-xs text-muted-foreground">
          {inGroup.length} shown
        </span>
      </div>

      {inGroup.length === 0 && (
        <p className="rounded-2xl border border-dashed border-border bg-muted/40 py-12 text-center text-sm text-muted-foreground">
          {only === "pending"
            ? "Nothing left to review in this service."
            : "No listings match your search."}
        </p>
      )}

      {inGroup.map((h) => (
        <div
          key={h.id}
          className="rounded-2xl border border-border bg-card p-4 shadow-premium sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base font-semibold text-forest">
                  {h.title}
                </h3>
                {h.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-forest-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    <BadgeCheck className="h-3 w-3" /> Verified
                  </span>
                ) : (
                  <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold-700">
                    Unverified
                  </span>
                )}
                {h.featured && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-gold px-2 py-0.5 text-[10px] font-bold text-forest-900">
                    <Star className="h-3 w-3" /> Featured
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {h.location} · by {h.owner_email ?? "unknown"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                defaultValue={h.ranking_badge ?? ""}
                onChange={(e) => onRanking(h.id, e.target.value)}
                aria-label="Ranking badge"
                className="rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-forest focus:outline-none"
              >
                {RANKING_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o === "" ? "No badge" : o}
                  </option>
                ))}
              </select>
              {/* ----------------------------------------------------------
                  Position in the home page row. Only shown once a listing
                  IS featured, because a position on something that does not
                  appear there would be a setting with no effect and no way
                  to tell.

                  Committed on blur and on Enter rather than per keystroke:
                  each save is a database write plus a full refresh, and
                  typing "12" would fire one for "1" on the way.
                  ---------------------------------------------------------- */}
              {/* Rank: 1 is shown first on its category page (e.g. Travel
                  Companies) and, when featured, in the home page row.
                  Empty = no rank; those follow the ranked ones. */}
              {(
                <label className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-forest">
                  <span className="text-xs font-medium text-muted-foreground">Rank #</span>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    inputMode="numeric"
                    defaultValue={h.featured_order ?? ""}
                    placeholder="—"
                    aria-label={`Rank for ${h.title}`}
                    title="1 = shown first on its category page and in the home page featured row. Leave empty for no rank."
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                    onBlur={(e) => {
                      const raw = e.target.value.trim();
                      const next = raw === "" ? null : Number(raw);
                      // Nothing changed → no write, no refresh.
                      if ((h.featured_order ?? null) === next) return;
                      onOrder(h.id, next);
                    }}
                    className="w-14 bg-transparent text-center focus:outline-none"
                  />
                </label>
              )}
              <button
                onClick={() => onFeature(h.id, !h.featured)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold",
                  h.featured
                    ? "border border-border text-forest hover:bg-muted"
                    : "bg-gradient-gold text-forest-900 shadow-soft hover:-translate-y-0.5"
                )}
              >
                <Star className={cn("h-4 w-4", h.featured && "fill-gold")} />
                {h.featured ? "Unfeature" : "Feature"}
              </button>
              <button
                onClick={() => onToggle(h.id, !h.verified)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold",
                  h.verified
                    ? "border border-border text-red-600 hover:bg-red-50"
                    : "bg-gradient-forest text-white shadow-soft hover:-translate-y-0.5"
                )}
              >
                {h.verified ? (
                  <>
                    <XCircle className="h-4 w-4" /> Revoke
                  </>
                ) : (
                  <>
                    <BadgeCheck className="h-4 w-4" /> Mark verified
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <p>
              <span className="text-muted-foreground">Reg / license #: </span>
              <span className="font-medium text-forest">
                {h.reg_number || "—"}
              </span>
            </p>
            <p>
              <span className="text-muted-foreground">Owner CNIC: </span>
              <span className="font-medium text-forest">
                {h.owner_cnic || "—"}
              </span>
            </p>
            {h.address && (
              <p className="sm:col-span-2">
                <span className="text-muted-foreground">Address: </span>
                <span className="font-medium text-forest">{h.address}</span>
              </p>
            )}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <DocThumb label="Certificate / license" url={h.license_doc} />
            <DocThumb label="Owner ID" url={h.owner_cnic_doc} />
            <DocThumb label="Ownership proof" url={h.ownership_doc} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* Exported so the staff portal can render the same screen rather than grow a
   second copy of it. Nothing else about it changes — the admin dashboard
   still uses it exactly as before. */
export function DestinationsAdmin({
  rows,
  onChange,
}: {
  rows: DestinationRow[];
  onChange: () => void;
}) {
  const [name, setName] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [stays, setStays] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [image, setImage] = React.useState("");
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  /* Which card is open for editing — one at a time, so two half-finished
     edits cannot both be on screen. */
  const [editing, setEditing] = React.useState<string | null>(null);

  const slug = slugify(name);

  const reset = () => {
    setName("");
    setLocation("");
    setStays("");
    setTagline("");
    setImage("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !location.trim()) {
      setError("Please enter at least a name and a location.");
      return;
    }
    if (!slug) {
      setError("Please enter a valid destination name.");
      return;
    }
    setSaving(true);
    const { error: dbError } = await createDestination({
      slug,
      name: name.trim(),
      location: location.trim(),
      stays: stays.trim() || null,
      tagline: tagline.trim() || null,
      image: image.trim() || null,
    });
    setSaving(false);
    if (dbError) {
      setError(
        dbError.message.includes("duplicate")
          ? "A destination with this name already exists."
          : dbError.message
      );
      return;
    }
    reset();
    onChange();
  };

  const handleDelete = async (id: string, label: string) => {
    if (!window.confirm(`Delete "${label}"? This can't be undone.`)) return;
    await deleteDestination(id);
    onChange();
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/40 p-8 text-center">
        <MapPin className="mx-auto h-10 w-10 text-forest-600" />
        <p className="mt-2 font-display text-lg font-semibold text-forest">
          Connect the database to manage destinations
        </p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Add your Supabase keys to <code>.env.local</code> and run{" "}
          <code>supabase/phase10-destinations.sql</code> to enable adding,
          editing and removing destinations.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Add form */}
      <form
        onSubmit={submit}
        className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-premium sm:p-8"
      >
        <div>
          <h2 className="font-display text-xl font-bold text-forest">
            Add a destination
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            New destinations appear on the homepage and get their own page.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <AdminAddField label="Destination name" required>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Astore Valley"
              className="auth-input"
            />
            {name.trim() && (
              <span className="mt-1 block text-xs text-muted-foreground">
                Page URL: /destinations/{slug || "…"}
              </span>
            )}
          </AdminAddField>
          <AdminAddField label="Location (for filtering)" required>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              list="gb-locations"
              placeholder="e.g. Astore"
              className="auth-input"
            />
            <datalist id="gb-locations">
              {locations.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </AdminAddField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <AdminAddField label="Stays label">
            <input
              value={stays}
              onChange={(e) => setStays(e.target.value)}
              placeholder="e.g. 40+ Stays"
              className="auth-input"
            />
          </AdminAddField>
          <AdminAddField label="Tagline">
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Alpine lakes and meadows"
              className="auth-input"
            />
          </AdminAddField>
        </div>

        <AdminAddField label="Cover image">
          <ImageUpload folder="site" value={image} onChange={setImage} />
          <input
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="…or paste an image URL (blank = auto image)"
            className="auth-input mt-2"
          />
        </AdminAddField>

        <Button
          type="submit"
          variant="gold"
          size="lg"
          disabled={saving}
          className="w-full rounded-lg"
        >
          {saving ? "Saving…" : "Add destination"}
        </Button>
      </form>

      {/* Existing destinations */}
      <div>
        <h3 className="mb-3 font-display text-lg font-bold text-forest">
          Current destinations{" "}
          <span className="text-sm font-normal text-muted-foreground">
            ({rows.length})
          </span>
        </h3>
        {rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-muted/40 py-12 text-center text-sm text-muted-foreground">
            No destinations yet. Add your first one above.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {rows.map((d) => (
              <div
                key={d.id}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-premium"
              >
                <div className="flex items-center gap-3 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo(d.image)}
                    alt={d.name}
                    className="h-16 w-20 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className="truncate font-display text-base font-semibold text-forest">
                      {d.name}
                    </h4>
                    <p className="truncate text-xs text-muted-foreground">
                      {d.location}
                      {d.stays ? ` · ${d.stays}` : ""}
                    </p>
                    <Link
                      href={`/destinations/${d.slug}`}
                      className="text-xs font-medium text-forest-600 hover:text-gold"
                    >
                      /destinations/{d.slug}
                    </Link>
                  </div>
                  <button
                    onClick={() => setEditing(editing === d.id ? null : d.id)}
                    aria-label={`Edit ${d.name}`}
                    title="Edit this destination"
                    className={cn(
                      "grid h-9 w-9 shrink-0 place-items-center rounded-lg",
                      editing === d.id
                        ? "bg-forest-600 text-white"
                        : "text-forest hover:bg-muted"
                    )}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(d.id, d.name)}
                    aria-label={`Delete ${d.name}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {editing === d.id && (
                  <DestinationEdit
                    row={d}
                    onDone={() => {
                      setEditing(null);
                      onChange();
                    }}
                    onCancel={() => setEditing(null)}
                  />
                )}

                {/* Tourist spots shown on this destination's page */}
                <AttractionsEditor row={d} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   Edit one destination in place.

   updateDestination() has been in lib/destinations.ts all along with
   nothing calling it — the list offered delete and nothing else, so a
   typo in a name or a wrong cover image meant deleting the row and
   adding it again, which changes the id and breaks any link to it.

   The SLUG is deliberately not editable here. It is the public URL
   (/destinations/skardu), it is what the sitemap and every existing
   link point at, and quietly changing it would 404 them all. Renaming
   the display name is safe and is what an admin actually wants;
   changing the URL is a redirect decision, not a text edit.
   ------------------------------------------------------------------ */
function DestinationEdit({
  row,
  onDone,
  onCancel,
}: {
  row: DestinationRow;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = React.useState(row.name);
  const [location, setLocation] = React.useState(row.location);
  const [stays, setStays] = React.useState(row.stays ?? "");
  const [tagline, setTagline] = React.useState(row.tagline ?? "");
  const [image, setImage] = React.useState(row.image ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !location.trim()) {
      setError("Name and location are both required.");
      return;
    }
    setSaving(true);
    const { error: dbError } = await updateDestination(row.id, {
      name: name.trim(),
      location: location.trim(),
      stays: stays.trim() || null,
      tagline: tagline.trim() || null,
      image: image.trim() || row.image,
    });
    setSaving(false);
    if (dbError) {
      setError(dbError.message);
      return;
    }
    onDone();
  };

  return (
    <form onSubmit={save} className="border-t border-border bg-muted/30 p-3 space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="text-[11px] font-semibold text-muted-foreground">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-0.5 w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-muted-foreground">
            Location (for filtering)
          </span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="mt-0.5 w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-muted-foreground">Stays label</span>
          <input
            value={stays}
            onChange={(e) => setStays(e.target.value)}
            placeholder="e.g. 40+ Stays"
            className="mt-0.5 w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-[11px] font-semibold text-muted-foreground">Tagline</span>
          <input
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="e.g. Alpine lakes and meadows"
            className="mt-0.5 w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-[11px] font-semibold text-muted-foreground">Cover image</span>
        <ImageUpload value={image} onChange={setImage} folder="destinations" />
      </label>

      {/* The URL is shown, not edited — see the note above the component. */}
      <p className="text-[11px] text-muted-foreground">
        URL stays <code className="font-mono">/destinations/{row.slug}</code> — renaming
        does not move the page, so existing links keep working.
      </p>

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}

      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

type ProfileLite = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string | null;
  phone: string | null;
  created_at: string;
};

/** Real registered users, loaded live from `profiles`. No sample data. */
function UsersTable() {
  const [rows, setRows] = React.useState<ProfileLite[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [q, setQ] = React.useState("");
  const [toDelete, setToDelete] = React.useState<ProfileLite | null>(null);

  const load = React.useCallback(async () => {
    const { data } = await supabase
      .from("profiles")
      .select("id,email,full_name,role,phone,created_at")
      .order("created_at", { ascending: false });
    setRows((data as ProfileLite[]) ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const filtered = rows.filter((u) => {
    if (!q.trim()) return true;
    const t = q.trim().toLowerCase();
    return (
      (u.full_name ?? "").toLowerCase().includes(t) ||
      (u.email ?? "").toLowerCase().includes(t) ||
      (u.phone ?? "").toLowerCase().includes(t)
    );
  });

  return (
    <div className="space-y-4">
      <label className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search users by name, email or phone…"
          className="w-full bg-transparent text-sm focus:outline-none"
        />
        <span className="shrink-0 text-xs text-muted-foreground">{filtered.length}</span>
      </label>

      <div className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-premium">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    Loading users…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    No registered users yet.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-medium text-forest">{u.full_name || "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{u.email || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-forest-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-forest-600">
                        {u.role === "admin" ? "Admin" : u.role === "partner" ? "Partner" : "Traveler"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{u.phone || "—"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(u.created_at).toLocaleDateString("en-GB")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end">
                        {u.role === "admin" ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <button
                            onClick={() => setToDelete(u)}
                            title="Delete account (frees the email for re-registration)"
                            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {toDelete && (
        <DeleteUserModal
          user={toDelete}
          onClose={() => setToDelete(null)}
          onDone={async () => {
            setToDelete(null);
            await load();
          }}
        />
      )}
    </div>
  );
}

/** Permanently removes an account so the email can be used to register again. */
function DeleteUserModal({
  user,
  onClose,
  onDone,
}: {
  user: ProfileLite;
  onClose: () => void;
  onDone: () => void;
}) {
  const [note, setNote] = React.useState("");
  const [alsoListings, setAlsoListings] = React.useState(true);
  const [confirmText, setConfirmText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  const canDelete = note.trim().length > 0 && confirmText.trim().toUpperCase() === "DELETE";

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Your session expired. Please sign in again.");
      const res = await fetch("/api/admin/delete-user", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: user.id, deleteListings: alsoListings, note }),
      });
      const json = await res.json().catch(() => ({ ok: false }));
      if (!json.ok) throw new Error(json.error || "Could not delete this account.");
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card shadow-premium-lg sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h3 className="font-display text-base font-bold text-red-600">Delete account</h3>
          <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-forest">
            <XCircle className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <p className="font-semibold">{user.full_name || "(no name)"}</p>
            <p className="text-xs">{user.email}</p>
            <p className="mt-2 text-xs">
              This permanently removes the account. The email will be free to register again —
              useful when someone chose the wrong category.
            </p>
          </div>

          <label className="flex items-start gap-2 text-sm text-forest">
            <input
              type="checkbox"
              checked={alsoListings}
              onChange={(e) => setAlsoListings(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              Also delete their listings
              <span className="block text-xs text-muted-foreground">
                Leave ticked so nothing is orphaned. Untick to keep the listings live.
              </span>
            </span>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">
              Reason (recorded in the audit log) *
            </span>
            <input
              className="auth-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. registered under the wrong category, re-registering"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">
              Type DELETE to confirm *
            </span>
            <input
              className="auth-input"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
            />
          </label>

          {error && <p className="text-sm font-semibold text-red-600">{error}</p>}

          <div className="flex gap-2">
            <button
              onClick={submit}
              disabled={!canDelete || busy}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {busy ? "Deleting…" : "Delete permanently"}
            </button>
            <button
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-forest hover:bg-muted"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
