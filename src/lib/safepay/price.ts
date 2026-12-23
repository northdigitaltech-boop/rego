import type { SupabaseClient } from "@supabase/supabase-js";

/* ============================================================
 * What a booking really costs.
 *
 * The browser writes total_price on a booking. That was survivable while a
 * provider looked at every payment by hand; a card payment has nobody looking.
 * So the amount charged is worked out again here, on the server, from the
 * provider's own prices — with the same sums the booking pages do:
 *
 *   hotel, homestay, hostel   room price × rooms, added up, × nights
 *   tour package              price per person × people
 *   transport, guide, media   price per day × days
 *
 * The booking's own total only has to agree. If it is lower, someone changed
 * it or the price has moved since, and the payment does not start.
 *
 * LEFT OUT: a company's guide booked through tour_bookings. The chosen service
 * is kept only as text in the notes, so there is nothing to price it from.
 * Restaurants have no price at all.
 * ============================================================ */

type Row = Record<string, unknown>;

export type PayableTable =
  | "bookings"
  | "homestay_bookings"
  | "hostel_bookings"
  | "tour_bookings"
  | "transport_bookings"
  | "guide_bookings"
  | "media_bookings";

export const PAYABLE_TABLES: readonly PayableTable[] = [
  "bookings",
  "homestay_bookings",
  "hostel_bookings",
  "tour_bookings",
  "transport_bookings",
  "guide_bookings",
  "media_bookings",
];

export const isPayableTable = (t: unknown): t is PayableTable =>
  typeof t === "string" && (PAYABLE_TABLES as readonly string[]).includes(t);

const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

/** Whole days between two dates, at least 1 — as the booking pages count. */
export function unitsBetween(from: unknown, to: unknown): number {
  const a = Date.parse(s(from).slice(0, 10));
  const b = Date.parse(s(to).slice(0, 10));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 1;
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

export interface RoomLine {
  room_id: string | null;
  units: number;
}
export interface RoomPrice {
  id: string;
  name: string | null;
  price: number;
}

/**
 * Rooms. The lines come from the browser too, so they are held against the
 * booking the provider reads: same number of rooms, same names. Otherwise a
 * booking for "1× Royal Suite" could carry a line for the cheapest room.
 */
export function priceRooms(b: Row, lines: RoomLine[], rooms: RoomPrice[]): number | null {
  const byId = new Map(rooms.map((r) => [r.id, r]));
  const from = s(b.check_in);
  const to = s(b.check_out);
  if (!from || !to || from >= to || lines.length === 0) return null;

  let perNight = 0;
  let count = 0;
  const names: string[] = [];
  for (const l of lines) {
    const room = l.room_id ? byId.get(l.room_id) : undefined;
    if (!room || !(room.price > 0) || !Number.isInteger(l.units) || l.units < 1) return null;
    perNight += room.price * l.units;
    count += l.units;
    names.push(`${l.units}× ${room.name ?? ""}`.trim());
  }
  if (count !== n(b.rooms)) return null;
  const said = s(b.room_name).split(",").map((x) => x.trim()).filter(Boolean).sort();
  if (said.join("|") !== [...names].flatMap((x) => x.split(",").map((y) => y.trim())).filter(Boolean).sort().join("|")) return null;
  return perNight * unitsBetween(from, to);
}

export interface Quote {
  /** Rupees for the whole booking. */
  total: number;
  /** Rupees to take now: the advance if the provider asks for one. */
  dueNow: number;
  providerEmail: string;
  title: string;
  reference: string;
  /** The parts of the booking the price depends on, as they are now. */
  priced: Row;
}

export type QuoteFailure =
  | "not_supported"
  | "not_accepted"
  | "listing_missing"
  | "cannot_price"
  | "price_changed"
  | "already_paid"
  | "not_active";

const STAYS: Partial<Record<PayableTable, { fk: string; listing: string; rooms: string; lines: string }>> = {
  bookings: { fk: "hotel_id", listing: "hotels", rooms: "rooms", lines: "booking_rooms" },
  homestay_bookings: { fk: "homestay_id", listing: "homestays", rooms: "homestay_rooms", lines: "homestay_booking_rooms" },
  hostel_bookings: { fk: "hostel_id", listing: "hostels", rooms: "hostel_rooms", lines: "hostel_booking_rooms" },
};

/** Columns that decide the price, per kind. Only those present are kept. */
const PRICED_KEYS = [
  "owner_email", "total_price", "rooms", "room_name", "check_in", "check_out", "start_date", "end_date",
  "guests", "passengers", "people", "hotel_id", "homestay_id", "hostel_id", "item_id", "item_type",
  "listing_type", "provider_id", "guide_id", "service_id",
];

export const pricedPart = (b: Row): Row =>
  Object.fromEntries(PRICED_KEYS.filter((k) => k in b).map((k) => [k, b[k]]));

/** Which listing a booking is for: its table and id. Null when not payable. */
export function listingOf(table: PayableTable, b: Row): { table: string; id: string } | null {
  const stay = STAYS[table];
  const pick = (t: string, id: unknown) => (s(id) ? { table: t, id: s(id) } : null);
  if (stay) return pick(stay.listing, b[stay.fk]);
  if (table === "tour_bookings") return b.item_type === "package" ? pick("tour_packages", b.item_id) : null;
  if (table === "transport_bookings") {
    if (b.listing_type === "rental") return pick("rental_vehicles", b.item_id);
    return b.listing_type === "service" ? pick("transport_services", b.item_id) : null;
  }
  if (table === "guide_bookings") return pick("tour_guides", b.guide_id);
  return pick("media_providers", b.provider_id);
}

/** Advance or full, from the PROVIDER's settings — never from the booking. */
export function dueNow(total: number, listing: Row): number {
  const pct = n(listing.advance_payment_percentage);
  if (listing.require_advance_payment === true && pct > 0 && pct < 100) return Math.max(1, Math.round((total * pct) / 100));
  return total;
}

/** Prices a booking with the server's own database access. */
export async function quoteBooking(
  sb: SupabaseClient,
  table: PayableTable,
  b: Row
): Promise<{ ok: true; quote: Quote } | { ok: false; why: QuoteFailure }> {
  const status = s(b.status).toLowerCase();
  if (["cancelled", "canceled", "rejected", "completed"].includes(status)) return { ok: false, why: "not_active" };
  if (["paid", "partially_paid", "refunded"].includes(s(b.payment_status))) return { ok: false, why: "already_paid" };

  const ref = listingOf(table, b);
  if (!ref) return { ok: false, why: "not_supported" };
  const { data: row } = await sb.from(ref.table).select("*").eq("id", ref.id).maybeSingle();
  const listing = row as Row | null;
  if (!listing) return { ok: false, why: "listing_missing" };

  /* The money is Rego's to pass on, so it goes to whoever owns the listing,
     and the booking has to name the same person. */
  const providerEmail = s(listing.owner_email).toLowerCase();
  if (!providerEmail || providerEmail !== s(b.owner_email).toLowerCase()) return { ok: false, why: "listing_missing" };
  const methods = listing.accepted_payment_methods;
  if (!Array.isArray(methods) || !methods.includes("online")) return { ok: false, why: "not_accepted" };

  let total: number | null = null;
  const stay = STAYS[table];
  if (stay) {
    const [{ data: lines }, { data: rooms }] = await Promise.all([
      sb.from(stay.lines).select("room_id,units").eq("booking_id", s(b.id)),
      sb.from(stay.rooms).select("id,name,price").eq(stay.fk, ref.id),
    ]);
    total = priceRooms(
      b,
      ((lines as Row[] | null) ?? []).map((l) => ({ room_id: s(l.room_id) || null, units: n(l.units) })),
      ((rooms as Row[] | null) ?? []).map((r) => ({ id: s(r.id), name: s(r.name), price: n(r.price) }))
    );
  } else if (table === "tour_bookings") {
    const people = n(b.guests);
    total = people >= 1 ? n(listing.price_per_person) * people : null;
  } else {
    let perDay =
      ref.table === "media_providers"
        ? n(listing.starting_price)
        : n(listing.price_per_day) || (ref.table === "transport_services" ? n(listing.price_per_trip) : 0);
    if (s(b.service_id) && (table === "guide_bookings" || table === "media_bookings")) {
      const guide = table === "guide_bookings";
      const { data: svc } = await sb
        .from(guide ? "guide_services" : "media_services")
        .select("price")
        .eq("id", s(b.service_id))
        .eq(guide ? "guide_id" : "provider_id", ref.id)
        .maybeSingle();
      if (!svc) return { ok: false, why: "cannot_price" };
      perDay = n((svc as Row).price);
    } else if (s(b.service_title)) {
      // Names a service but does not point at one: the two must not differ.
      return { ok: false, why: "cannot_price" };
    }
    total = perDay * unitsBetween(b.start_date, b.end_date);
  }

  if (total === null || !(total >= 1)) return { ok: false, why: "cannot_price" };
  total = Math.round(total);

  // One rupee either way is rounding. More than that is a different price.
  const agreed = Math.round(n(b.total_price));
  if (agreed < total - 1) return { ok: false, why: "price_changed" };
  /* Higher is what the customer saw and agreed to — the price has dropped, or
     the provider added something. They are charged the lower of the two. */

  const title = ["hotel_title", "homestay_title", "hostel_title", "item_title"].map((k) => s(b[k])).find(Boolean) ?? "Booking";
  return {
    ok: true,
    quote: {
      total,
      dueNow: dueNow(total, listing),
      providerEmail,
      title,
      reference: "SGB-" + s(b.id).replace(/-/g, "").slice(0, 8).toUpperCase(),
      priced: pricedPart(b),
    },
  };
}
