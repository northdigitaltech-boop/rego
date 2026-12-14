import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { isUuid } from "@/lib/hotels";
import { type Listing } from "@/lib/data";
import { type CancellationFields } from "@/lib/booking-cancellation";
import { gaEvent } from "@/lib/ga-events";

/* ================================================================== */
/* Types                                                               */
/* ================================================================== */
export interface ExpeditionCompanyRow {
  id: string;
  owner_email: string | null;
  name: string;
  logo: string | null;
  cover_image: string | null;
  description: string | null;
  year_established: number | null;
  reg_number: string | null;
  license_number: string | null;
  tourism_reg: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  country: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  socials: Record<string, string>;
  languages: string[] | null;
  years_experience: number | null;
  expeditions_organized: number | null;
  treks_organized: number | null;
  successful_count: number | null;
  peaks_handled: string[] | null;
  routes_handled: string[] | null;
  intl_clients: number | null;
  certifications: string[] | null;
  licenses: string[] | null;
  awards: string[] | null;
  insurance_info: string | null;
  safety_policy: string | null;
  rescue_capability: boolean;
  emergency_support: string | null;
  services: string[] | null;
  starting_price: number | null;
  currency: string;
  rating: number;
  reviews: number;
  gallery: string[] | null;
  verified: boolean;
  featured: boolean;
  /** Home page position within the featured row; null = unpositioned.
      Optional because a database without phase137 simply omits it. */
  featured_order?: number | null;
  status: string;
  created_at: string;
  updated_at?: string;
}

export interface ExpeditionProRow {
  id: string;
  owner_email: string | null;
  full_name: string;
  photo: string | null;
  cover_image: string | null;
  title: string | null;
  role: string | null;
  short_bio: string | null;
  bio: string | null;
  age_range: string | null;
  gender: string | null;
  nationality: string | null;
  home_village: string | null;
  city: string | null;
  district: string | null;
  country: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  languages: string[] | null;
  years_experience: number | null;
  total_expeditions: number | null;
  total_treks: number | null;
  highest_altitude_m: number | null;
  highest_peak: string | null;
  peaks_summited: string[] | null;
  peaks_worked: string[] | null;
  routes_completed: string[] | null;
  successful_expeditions: number | null;
  previous_companies: string[] | null;
  intl_experience: boolean;
  specializations: string[] | null;
  skills: string[] | null;
  availability_status: string | null;
  daily_rate: number | null;
  package_rate: number | null;
  currency: string;
  min_days: number | null;
  max_days: number | null;
  negotiable: boolean;
  services_included: string[] | null;
  services_excluded: string[] | null;
  carrying_capacity_kg: number | null;
  max_altitude_m: number | null;
  equipment_owned: string[] | null;
  equipment_required: string[] | null;
  available_locations: string[] | null;
  available_peaks: string[] | null;
  available_routes: string[] | null;
  custom_quote: boolean;
  gallery: string[] | null;
  role_fields: Record<string, unknown>;
  public_certs: string[] | null;
  verified: boolean;
  featured: boolean;
  /** Home page position within the featured row; null = unpositioned.
      Optional because a database without phase137 simply omits it. */
  featured_order?: number | null;
  status: string;
  rating: number;
  reviews: number;
  created_at: string;
  updated_at?: string;
}

export interface ExpeditionRole { id: string; slug: string; name: string; active: boolean; display_order: number }
export interface ExpeditionPeak { id: string; name: string; region: string | null; height_m: number | null; active: boolean; display_order: number }
export interface ExpeditionRoute { id: string; name: string; region: string | null; active: boolean; display_order: number }

/* Public column lists — deliberately EXCLUDE private_docs so verification
   documents are never returned to the browser. */
const COMPANY_PUBLIC =
  "id,owner_email,name,logo,cover_image,description,year_established,address,city,district,country,phone,whatsapp,email,website,socials,languages,years_experience,expeditions_organized,treks_organized,successful_count,peaks_handled,routes_handled,intl_clients,certifications,licenses,awards,insurance_info,safety_policy,rescue_capability,emergency_support,services,starting_price,currency,rating,reviews,gallery,verified,featured,featured_order,status,created_at";
const PRO_PUBLIC =
  "id,owner_email,full_name,photo,cover_image,title,role,short_bio,bio,age_range,gender,nationality,home_village,city,district,country,phone,whatsapp,email,languages,years_experience,total_expeditions,total_treks,highest_altitude_m,highest_peak,peaks_summited,peaks_worked,routes_completed,successful_expeditions,previous_companies,intl_experience,specializations,skills,availability_status,daily_rate,package_rate,currency,min_days,max_days,negotiable,services_included,services_excluded,carrying_capacity_kg,max_altitude_m,equipment_owned,equipment_required,available_locations,available_peaks,available_routes,custom_quote,gallery,role_fields,public_certs,verified,featured,featured_order,status,rating,reviews,created_at";

const norm = (e?: string | null) => (e ?? "").trim().toLowerCase();

/* ================================================================== */
/* Listing mappers (for the shared /listings + cards)                  */
/* ================================================================== */
export function companyToListing(c: ExpeditionCompanyRow): Listing {
  return {
    id: c.id,
    title: c.name,
    category: "mountaineering",
    category_label: "Expedition Company",
    location: c.city || c.district || "Gilgit-Baltistan",
    price: c.starting_price ?? 0,
    unit: "expedition",
    rating: c.rating,
    reviews: c.reviews,
    image: c.logo || c.cover_image || (c.gallery?.[0] ?? null),
    featured: c.featured,
    featuredOrder: c.featured_order ?? null,
    provider: undefined,
  } as unknown as Listing;
}

export function proToListing(p: ExpeditionProRow): Listing {
  return {
    id: p.id,
    title: p.full_name,
    category: "mountaineering",
    category_label: p.title || "Expedition Professional",
    location: p.city || p.home_village || "Gilgit-Baltistan",
    price: p.daily_rate ?? 0,
    unit: "day",
    rating: p.rating,
    reviews: p.reviews,
    image: p.photo || p.cover_image || (p.gallery?.[0] ?? null),
    featured: p.featured,
    featuredOrder: p.featured_order ?? null,
  } as unknown as Listing;
}

/* ================================================================== */
/* Reference lists (peaks / routes / roles)                            */
/* ================================================================== */
export async function getRoles(activeOnly = true): Promise<ExpeditionRole[]> {
  if (!isSupabaseConfigured) return [];
  let q = supabase.from("expedition_roles").select("*").order("display_order");
  if (activeOnly) q = q.eq("active", true);
  const { data } = await q;
  return (data ?? []) as ExpeditionRole[];
}
export async function getPeaks(activeOnly = true): Promise<ExpeditionPeak[]> {
  if (!isSupabaseConfigured) return [];
  let q = supabase.from("expedition_peaks").select("*").order("display_order");
  if (activeOnly) q = q.eq("active", true);
  const { data } = await q;
  return (data ?? []) as ExpeditionPeak[];
}
export async function getRoutes(activeOnly = true): Promise<ExpeditionRoute[]> {
  if (!isSupabaseConfigured) return [];
  let q = supabase.from("expedition_routes").select("*").order("display_order");
  if (activeOnly) q = q.eq("active", true);
  const { data } = await q;
  return (data ?? []) as ExpeditionRoute[];
}

/* ================================================================== */
/* Companies                                                           */
/* ================================================================== */
export async function getApprovedCompanies(): Promise<ExpeditionCompanyRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data } = await supabase.from("expedition_companies").select(COMPANY_PUBLIC)
    .eq("status", "approved").order("featured", { ascending: false }).order("created_at", { ascending: false });
  return (data ?? []) as ExpeditionCompanyRow[];
}
export async function getAllCompanies(): Promise<ExpeditionCompanyRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data } = await supabase.from("expedition_companies").select(COMPANY_PUBLIC).order("created_at", { ascending: false });
  return (data ?? []) as ExpeditionCompanyRow[];
}
export async function getPendingCompanies(): Promise<ExpeditionCompanyRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data } = await supabase.from("expedition_companies").select(COMPANY_PUBLIC).eq("status", "pending").order("created_at", { ascending: false });
  return (data ?? []) as ExpeditionCompanyRow[];
}
export async function getCompanyById(id: string): Promise<ExpeditionCompanyRow | null> {
  if (!isSupabaseConfigured || !isUuid(id)) return null;
  const { data } = await supabase.from("expedition_companies").select(COMPANY_PUBLIC).eq("id", id).maybeSingle();
  return (data as ExpeditionCompanyRow) ?? null;
}
export async function getCompanyByOwner(email: string): Promise<ExpeditionCompanyRow | null> {
  if (!isSupabaseConfigured || !email) return null;
  const { data } = await supabase.from("expedition_companies").select(COMPANY_PUBLIC).eq("owner_email", norm(email)).maybeSingle();
  return (data as ExpeditionCompanyRow) ?? null;
}
export type ExpeditionCompanyInput = Partial<Omit<ExpeditionCompanyRow, "id" | "created_at">>;
export async function createCompany(input: ExpeditionCompanyInput) {
  return supabase.from("expedition_companies").insert({ ...input, owner_email: norm(input.owner_email), status: input.status ?? "pending" });
}
export async function updateCompany(id: string, input: ExpeditionCompanyInput) {
  return supabase.from("expedition_companies").update(input).eq("id", id);
}
export async function setCompanyStatus(id: string, status: string) { return supabase.from("expedition_companies").update({ status }).eq("id", id); }
export async function setCompanyVerified(id: string, verified: boolean) { return supabase.from("expedition_companies").update({ verified }).eq("id", id); }
export async function setCompanyFeatured(id: string, featured: boolean) { return supabase.from("expedition_companies").update({ featured }).eq("id", id); }

/* ================================================================== */
/* Professionals                                                       */
/* ================================================================== */
export async function getApprovedPros(role?: string): Promise<ExpeditionProRow[]> {
  if (!isSupabaseConfigured) return [];
  let q = supabase.from("expedition_professionals").select(PRO_PUBLIC).eq("status", "approved");
  if (role) q = q.eq("role", role);
  const { data } = await q.order("featured", { ascending: false }).order("created_at", { ascending: false });
  return (data ?? []) as ExpeditionProRow[];
}
export async function getAllPros(): Promise<ExpeditionProRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data } = await supabase.from("expedition_professionals").select(PRO_PUBLIC).order("created_at", { ascending: false });
  return (data ?? []) as ExpeditionProRow[];
}
export async function getPendingPros(): Promise<ExpeditionProRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data } = await supabase.from("expedition_professionals").select(PRO_PUBLIC).eq("status", "pending").order("created_at", { ascending: false });
  return (data ?? []) as ExpeditionProRow[];
}
export async function getProById(id: string): Promise<ExpeditionProRow | null> {
  if (!isSupabaseConfigured || !isUuid(id)) return null;
  const { data } = await supabase.from("expedition_professionals").select(PRO_PUBLIC).eq("id", id).maybeSingle();
  return (data as ExpeditionProRow) ?? null;
}
export async function getProByOwner(email: string): Promise<ExpeditionProRow | null> {
  if (!isSupabaseConfigured || !email) return null;
  const { data } = await supabase.from("expedition_professionals").select(PRO_PUBLIC).eq("owner_email", norm(email)).maybeSingle();
  return (data as ExpeditionProRow) ?? null;
}
export type ExpeditionProInput = Partial<Omit<ExpeditionProRow, "id" | "created_at">>;
export async function createPro(input: ExpeditionProInput) {
  return supabase.from("expedition_professionals").insert({ ...input, owner_email: norm(input.owner_email), status: input.status ?? "pending" });
}
export async function updatePro(id: string, input: ExpeditionProInput) {
  return supabase.from("expedition_professionals").update(input).eq("id", id);
}
export async function setProStatus(id: string, status: string) { return supabase.from("expedition_professionals").update({ status }).eq("id", id); }
export async function setProVerified(id: string, verified: boolean) { return supabase.from("expedition_professionals").update({ verified }).eq("id", id); }
export async function setProFeatured(id: string, featured: boolean) { return supabase.from("expedition_professionals").update({ featured }).eq("id", id); }

/* ================================================================== */
/* Admin CRUD for the dynamic reference lists                          */
/* ================================================================== */
export async function saveRole(r: { id?: string; slug: string; name: string; active?: boolean; display_order?: number }) {
  if (r.id) return supabase.from("expedition_roles").update(r).eq("id", r.id);
  return supabase.from("expedition_roles").insert(r);
}
export async function deleteRole(id: string) { return supabase.from("expedition_roles").delete().eq("id", id); }

export async function savePeak(p: { id?: string; name: string; region?: string | null; height_m?: number | null; active?: boolean; display_order?: number }) {
  if (p.id) return supabase.from("expedition_peaks").update(p).eq("id", p.id);
  return supabase.from("expedition_peaks").insert(p);
}
export async function deletePeak(id: string) { return supabase.from("expedition_peaks").delete().eq("id", id); }

export async function saveRoute(r: { id?: string; name: string; region?: string | null; active?: boolean; display_order?: number }) {
  if (r.id) return supabase.from("expedition_routes").update(r).eq("id", r.id);
  return supabase.from("expedition_routes").insert(r);
}
export async function deleteRoute(id: string) { return supabase.from("expedition_routes").delete().eq("id", id); }

/** Role slug → display name helper for cards/profiles. */
export function roleName(roles: ExpeditionRole[], slug?: string | null): string {
  if (!slug) return "Expedition Professional";
  return roles.find((r) => r.slug === slug)?.name ?? slug;
}

/** A provider's expedition profile type, derived from which row they own. */
export async function getExpeditionProfileType(email: string): Promise<"company" | "individual" | null> {
  if (!isSupabaseConfigured || !email) return null;
  if (await getCompanyByOwner(email)) return "company";
  if (await getProByOwner(email)) return "individual";
  return null;
}

/* ================================================================== */
/* Phase 3 — Team members + Packages (availability & pricing)          */
/* ================================================================== */

export interface ExpeditionTeamMember {
  id: string;
  company_id: string;
  name: string;
  role: string | null;
  photo: string | null;
  years_experience: number | null;
  peaks_summited: string[] | null;
  certifications: string[] | null;
  bio: string | null;
  display_order: number;
  created_at?: string;
}

export interface PackageGroupTier {
  min: number;
  max: number | null;
  price_per_person: number;
}

export interface ExpeditionPackageRow {
  id: string;
  company_id: string;
  owner_email: string | null;
  title: string;
  peak: string | null;
  route: string | null;
  duration_days: number | null;
  group_min: number;
  group_max: number | null;
  price_per_person: number | null; // null = quote on request
  currency: string;
  group_tiers: PackageGroupTier[];
  includes: string[] | null;
  excludes: string[] | null;
  season_months: string[] | null;
  next_departure: string | null;
  description: string | null;
  image: string | null;
  gallery: string[] | null;
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

/* ---- Team ---- */
export async function getTeamMembers(companyId: string): Promise<ExpeditionTeamMember[]> {
  if (!isSupabaseConfigured || !isUuid(companyId)) return [];
  const { data } = await supabase
    .from("expedition_team_members")
    .select("*")
    .eq("company_id", companyId)
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });
  return (data as ExpeditionTeamMember[]) ?? [];
}

/* ------------------------------------------------------------------
 * Team members across every approved company, for the Guides section.
 *
 * A team member is staff, not a listing: no page of their own, no rate,
 * no rating, and they cannot be booked directly. So this returns the
 * company alongside them — the card links there, and the enquiry goes
 * to the company that employs them. Nothing is invented to make them
 * look like an independent guide.
 *
 * One `.in()` rather than a query per company: this feeds a directory
 * page, and a request per company is the N+1 that makes it slow as
 * Rego grows.
 * ------------------------------------------------------------------ */
export interface CompanyStaffGuide {
  id: string;
  name: string;
  role: string | null;
  photo: string | null;
  years_experience: number | null;
  peaks_summited: string[] | null;
  certifications: string[] | null;
  bio: string | null;
  company_id: string;
  company_name: string;
  company_city: string | null;
  company_verified: boolean;
}

export async function getPublicTeamMembers(): Promise<CompanyStaffGuide[]> {
  if (!isSupabaseConfigured) return [];

  const companies = await getApprovedCompanies();
  if (companies.length === 0) return [];

  const byId = new Map(companies.map((c) => [c.id, c]));
  const { data } = await supabase
    .from("expedition_team_members")
    .select("*")
    .in(
      "company_id",
      companies.map((c) => c.id)
    )
    .order("display_order", { ascending: true });

  return ((data as ExpeditionTeamMember[]) ?? []).flatMap((m) => {
    const c = byId.get(m.company_id);
    /* A member whose company is not approved should not surface. The `.in()`
       already handles that; this is the belt for the braces. */
    if (!c) return [];
    return [
      {
        id: m.id,
        name: m.name,
        role: m.role,
        photo: m.photo,
        years_experience: m.years_experience,
        peaks_summited: m.peaks_summited,
        certifications: m.certifications,
        bio: m.bio,
        company_id: c.id,
        company_name: c.name,
        company_city: c.city,
        company_verified: !!c.verified,
      },
    ];
  });
}

/** One staff member plus the company they work for, for their profile page. */
export async function getTeamMemberById(
  id: string
): Promise<{ member: ExpeditionTeamMember; company: ExpeditionCompanyRow } | null> {
  if (!isSupabaseConfigured || !isUuid(id)) return null;

  const { data } = await supabase
    .from("expedition_team_members")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;

  const member = data as ExpeditionTeamMember;
  const company = await getCompanyById(member.company_id);
  /* No company, no page. A staff profile with nobody to send an enquiry to
     is a dead end, and the company is where the enquiry goes. */
  if (!company) return null;

  return { member, company };
}

export async function saveTeamMember(
  m: Partial<ExpeditionTeamMember> & { company_id: string; name: string }
) {
  if (m.id) return supabase.from("expedition_team_members").update(m).eq("id", m.id);
  return supabase.from("expedition_team_members").insert(m);
}

export async function deleteTeamMember(id: string) {
  return supabase.from("expedition_team_members").delete().eq("id", id);
}

/* ---- Packages ---- */
export async function getPackagesByCompany(companyId: string): Promise<ExpeditionPackageRow[]> {
  if (!isSupabaseConfigured || !isUuid(companyId)) return [];
  const { data } = await supabase
    .from("expedition_packages")
    .select("*")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false });
  return (data as ExpeditionPackageRow[]) ?? [];
}

/** Public: only active packages for an approved company's profile. */
export async function getActivePackages(companyId: string): Promise<ExpeditionPackageRow[]> {
  return (await getPackagesByCompany(companyId)).filter((p) => p.active);
}

export async function savePackage(
  p: Partial<ExpeditionPackageRow> & { company_id: string; title: string }
) {
  if (p.id) return supabase.from("expedition_packages").update(p).eq("id", p.id);
  return supabase.from("expedition_packages").insert(p);
}

export async function deletePackage(id: string) {
  return supabase.from("expedition_packages").delete().eq("id", id);
}

/** "PKR 250,000 / person" or "Quote on request" display helper. */
export function packagePriceLabel(p: ExpeditionPackageRow): string {
  if (p.price_per_person == null) return "Quote on request";
  return `${p.currency} ${Number(p.price_per_person).toLocaleString("en-GB")} / person`;
}

/* ==================================================================
 * Bookings — phase114
 *
 * The eleventh booking table in an established pattern, not a new
 * system. Shaped like activity_bookings so the traveller dashboard,
 * the cancel route and admin analytics already know how to read it.
 *
 * ONE ROW, THREE POSSIBLE SUBJECTS
 *   A traveller can want a company, an individual professional, or
 *   one of a company's packages. subject_kind says which, and the
 *   database CHECK refuses a row that sets the wrong id for its kind
 *   — so a caller cannot half-fill this and have it stored.
 *
 * NOTHING HERE IS AUTHORISATION
 *   Who may read a booking is decided by the phase114 policies: the
 *   traveller who sent it, the provider it went to, and an admin.
 *   These functions get an empty list from Postgres, not from a
 *   filter written here.
 * ================================================================== */

export type ExpeditionSubjectKind = "company" | "professional" | "package";

export interface ExpeditionBookingRow extends CancellationFields {
  id: string;
  subject_kind: ExpeditionSubjectKind;
  company_id: string | null;
  pro_id: string | null;
  package_id: string | null;
  subject_title: string | null;
  owner_email: string | null;
  customer_email: string;
  customer_name: string | null;
  customer_phone: string | null;
  peak: string | null;
  route: string | null;
  start_date: string | null;
  end_date: string | null;
  days: number | null;
  people: number;
  experience_level: string | null;
  notes: string | null;
  status: string;
  created_at: string;
}

export interface ExpeditionBookingInput {
  subject_kind: ExpeditionSubjectKind;
  company_id?: string | null;
  pro_id?: string | null;
  package_id?: string | null;
  subject_title: string | null;
  owner_email: string | null;
  customer_email: string;
  customer_name: string | null;
  customer_phone: string | null;
  peak?: string | null;
  route?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  days?: number | null;
  people: number;
  experience_level?: string | null;
  notes?: string | null;
}

export async function createExpeditionBooking(input: ExpeditionBookingInput) {
  const res = await supabase.from("expedition_bookings").insert(input).select().single();
  /* Awaited once and returned as-is; the event is only a label. */
  if (!res.error) gaEvent("booking_completed", { service: "expeditions" });
  return res;
}

/** For a provider: everything sent to them, newest first. */
export async function getExpeditionBookingsByOwner(
  email: string
): Promise<ExpeditionBookingRow[]> {
  if (!isSupabaseConfigured || !email) return [];
  const { data } = await supabase
    .from("expedition_bookings")
    .select("*")
    .eq("owner_email", email)
    .order("created_at", { ascending: false });
  return (data as ExpeditionBookingRow[]) ?? [];
}

/** For a traveller: everything they have asked for. */
export async function getExpeditionBookingsByCustomer(
  email: string
): Promise<ExpeditionBookingRow[]> {
  if (!isSupabaseConfigured || !email) return [];
  const { data } = await supabase
    .from("expedition_bookings")
    .select("*")
    .eq("customer_email", email)
    .order("created_at", { ascending: false });
  return (data as ExpeditionBookingRow[]) ?? [];
}

/** For an admin. The policy, not this function, is what limits it. */
export async function getAllExpeditionBookings(): Promise<ExpeditionBookingRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data } = await supabase
    .from("expedition_bookings")
    .select("*")
    .order("created_at", { ascending: false });
  return (data as ExpeditionBookingRow[]) ?? [];
}

export async function setExpeditionBookingStatus(
  id: string,
  status: "accepted" | "rejected" | "completed"
) {
  return supabase.from("expedition_bookings").update({ status }).eq("id", id);
}

/** Same shape as every other reference in Rego, so support can read it aloud. */
export function expeditionBookingRef(id: string) {
  return "EXP-" + id.replace(/-/g, "").slice(0, 8).toUpperCase();
}
