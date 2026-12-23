import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { getPendingServiceRequests } from "@/lib/provider-services";

/* Counts for the admin overview. Read with the signed-in admin's own session,
   so row-level security decides what is visible — nothing here is privileged. */

/** null = could not be read (table missing, no permission). Not zero. */
export interface AdminQueue {
  serviceRequests: number | null;
  flights: number | null;
  deletions: number | null;
  applications: number | null;
}

async function countWhere(table: string, status: string): Promise<number | null> {
  try {
    const { count, error } = await supabase
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq("status", status);
    return error ? null : count ?? null;
  } catch {
    return null;
  }
}

export async function loadAdminQueue(): Promise<AdminQueue> {
  if (!isSupabaseConfigured) {
    return { serviceRequests: null, flights: null, deletions: null, applications: null };
  }
  const [serviceRequests, flights, deletions, applications] = await Promise.all([
    getPendingServiceRequests().then((r) => r.length).catch(() => null),
    countWhere("flight_requests", "new"),
    countWhere("account_deletion_requests", "pending"),
    countWhere("job_applications", "new"),
  ]);
  return { serviceRequests, flights, deletions, applications };
}

export interface NewAccount {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string | null;
  created_at: string;
}

export async function loadNewAccounts(limit: number): Promise<NewAccount[]> {
  if (!isSupabaseConfigured) return [];
  try {
    const { data } = await supabase
      .from("profiles")
      .select("id,email,full_name,role,created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data as NewAccount[] | null) ?? [];
  } catch {
    return [];
  }
}
