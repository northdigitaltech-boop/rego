import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { CancellationFields } from "@/lib/booking-cancellation";
import { gaEvent } from "@/lib/ga-events";

export interface HomestayBookingRow extends CancellationFields {
  id: string;
  homestay_id: string | null;
  homestay_title: string;
  room_name: string | null;
  customer_email: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_city: string | null;
  notes: string | null;
  owner_email: string | null;
  check_in: string | null;
  check_out: string | null;
  guests: number;
  rooms: number;
  total_price: number;
  status: string; // pending | accepted | rejected
  created_at: string;
}

export interface HomestayBookingInput {
  homestay_id: string | null;
  homestay_title: string;
  room_name: string | null;
  customer_email: string;
  customer_name: string | null;
  customer_phone?: string | null;
  customer_city?: string | null;
  notes?: string | null;
  owner_email: string | null;
  check_in: string | null;
  check_out: string | null;
  guests: number;
  rooms?: number;
  total_price: number;
}

/** Human-friendly booking reference, e.g. SGB-A1B2C3D4 */
export function homestayBookingRef(id: string) {
  return "SGB-" + id.replace(/-/g, "").slice(0, 8).toUpperCase();
}

/* Bookings are confirmed as they are created — the provider is not asked to
   accept first. Set here rather than in each booking form, so no form can be
   added later that quietly leaves one pending.

   Every one of the eight booking tables uses 'accepted' for the confirmed
   state (pending | accepted | rejected [| completed]), so the same literal is
   correct for all of them. The column default is still 'pending', which is
   what an insert from anywhere else will get. */
export async function createHomestayBooking(input: HomestayBookingInput) {
  const res = await supabase
    .from("homestay_bookings")
    .insert({ ...input, status: "accepted" })
    .select()
    .single();
  /* Awaited once and returned as-is; the event is only a label. */
  if (!res.error) gaEvent("booking_completed", { service: "homestays" });
  return res;
}

export async function getHomestayBookingsByCustomer(
  email: string
): Promise<HomestayBookingRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("homestay_bookings")
    .select("*")
    .eq("customer_email", email)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("getHomestayBookingsByCustomer error:", error.message);
    return [];
  }
  return (data as HomestayBookingRow[]) ?? [];
}

export async function getHomestayBookingsByOwner(
  email: string
): Promise<HomestayBookingRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from("homestay_bookings")
    .select("*")
    .eq("owner_email", email)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("getHomestayBookingsByOwner error:", error.message);
    return [];
  }
  return (data as HomestayBookingRow[]) ?? [];
}

export async function setHomestayBookingStatus(
  id: string,
  status: "accepted" | "rejected"
) {
  return supabase.from("homestay_bookings").update({ status }).eq("id", id);
}

/** Whether the user has a confirmed booking for a homestay — gates reviews. */
export async function hasAcceptedHomestayBooking(
  email: string,
  homestayId: string
): Promise<boolean> {
  if (!isSupabaseConfigured || !email || !homestayId) return false;
  const { data } = await supabase
    .from("homestay_bookings")
    .select("id")
    .eq("customer_email", email)
    .eq("homestay_id", homestayId)
    .eq("status", "accepted")
    .limit(1)
    .maybeSingle();
  return !!data;
}

/** All homestay booking ids where the user is the customer OR the owner. */
export async function getHomestayBookingIdsForUser(
  email: string
): Promise<string[]> {
  if (!isSupabaseConfigured || !email) return [];
  const { data, error } = await supabase
    .from("homestay_bookings")
    .select("id")
    .or(`customer_email.eq.${email},owner_email.eq.${email}`);
  if (error) {
    console.error("getHomestayBookingIdsForUser error:", error.message);
    return [];
  }
  return (data as { id: string }[]).map((r) => r.id);
}
