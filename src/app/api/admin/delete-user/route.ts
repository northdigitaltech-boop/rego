import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { clientIp } from "@/lib/rate-limit";
import { limitAndLog } from "@/lib/rate-limit-guard";
import { enforceIpBlock } from "@/lib/ip-block";
import { planAccountDeletion, type DeletionPreview } from "@/lib/account-deletion";

// Admin-only endpoint to PERMANENTLY delete a user account so the email is
// freed up and the person can register again (e.g. they picked the wrong
// business category at signup).
//
// Deletes: the auth user, their profile row, their provider_services rows and
// (optionally) every listing they own. Uses the SERVICE ROLE key (server-only).
//
// TEAM MEMBERS: content is never deleted with the account of somebody who is or
// was on the team — see lib/account-deletion.ts. { preview: true } answers what
// a deletion would touch, without changing anything.
//
// ORDER MATTERS: the login goes first. It is the only step the database can
// refuse, and a refusal must leave everything as it was — listings used to be
// deleted before it, and stayed deleted when the account could not be.
//
// Controls: same-origin · admin JWT verified via profiles.role · rate limited
// · self-delete blocked · every action written to admin_audit_logs.
// Requires env: SUPABASE_SERVICE_ROLE_KEY (NOT NEXT_PUBLIC).

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

/** Owner-scoped tables cleared when "also delete their listings" is chosen. */
const OWNER_TABLES = [
  "hotels",
  "homestays",
  "hostels",
  "tour_companies",
  "tour_packages",
  "tour_guides",
  "transport_providers",
  "transport_services",
  "transport_rentals",
  "media_providers",
  "restaurants",
  "activities",
  "coworking_spaces",
  "roadside_providers",
  "expedition_companies",
];

function adminClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
}

/** The table is simply not in this database. Not a failure worth reporting. */
const isMissingTable = (e: { code?: string } | null) =>
  e?.code === "42P01" || e?.code === "PGRST205";

/**
 * Who this account is to Rego. Throws when a lookup fails: "could not tell
 * whether they were staff" must never be read as "they were not".
 */
async function describe(sb: SupabaseClient, userId: string, email: string): Promise<DeletionPreview> {
  const { data: member, error: mErr } = await sb
    .from("staff_members")
    .select("employee_code")
    .eq("profile_id", userId)
    .maybeSingle();
  if (mErr && !isMissingTable(mErr)) throw mErr;
  const employeeCode = (member as { employee_code?: string } | null)?.employee_code ?? null;

  /* Somebody already removed has no staff row left; the audit trail of the
     team screen is what remembers them. */
  let everOnTeam = Boolean(member);
  if (!everOnTeam && email) {
    for (const column of ["before_value->>email", "after_value->>email"]) {
      const { count, error } = await sb
        .from("market_audit_logs")
        .select("id", { count: "exact", head: true })
        .eq("entity_type", "staff")
        .eq(column, email);
      if (error && !isMissingTable(error)) throw error;
      if (count) everOnTeam = true;
    }
  }

  let listings = 0;
  if (email) {
    const counts = await Promise.all(
      OWNER_TABLES.map((t) =>
        sb.from(t).select("id", { count: "exact", head: true }).eq("owner_email", email)
      )
    );
    listings = counts.reduce((n, c) => n + (c.count ?? 0), 0);
  }

  return { onTeam: Boolean(member), employeeCode, everOnTeam, listings };
}

function sameOrigin(req: Request): boolean {
  const host = req.headers.get("host");
  const origin = req.headers.get("origin") || req.headers.get("referer");
  if (!host || !origin) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  // Containment: refuse before doing any work.
  const blocked = await enforceIpBlock(req);
  if (blocked) return blocked;

  if (!sameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  if (!SUPABASE_URL || !SERVICE_KEY) {
    return NextResponse.json(
      { ok: false, error: "Server is not configured for admin deletes (missing service role key)." },
      { status: 500 }
    );
  }
  const rl = limitAndLog(req, `admindel:${clientIp(req)}`, 10, 60_000, { endpoint: "/api/admin/delete-user", category: "admin" });
  if (!rl.ok) {
    return NextResponse.json({ ok: false, error: "Too many requests." }, {
      status: 429,
      headers: { "Retry-After": String(rl.retryAfter) },
    });
  }

  const sb = adminClient();

  // 1) Authenticate the caller and confirm they are an admin.
  const authz = req.headers.get("authorization") ?? "";
  const token = authz.startsWith("Bearer ") ? authz.slice(7) : "";
  if (!token) return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });

  const { data: caller, error: cErr } = await sb.auth.getUser(token);
  if (cErr || !caller.user) {
    return NextResponse.json({ ok: false, error: "Invalid session." }, { status: 401 });
  }
  const { data: callerProfile } = await sb
    .from("profiles")
    .select("role")
    .eq("id", caller.user.id)
    .maybeSingle();
  if (!callerProfile || (callerProfile as { role?: string }).role !== "admin") {
    return NextResponse.json({ ok: false, error: "Admin permission required." }, { status: 403 });
  }

  // 2) Parse + validate.
  let body: { userId?: string; deleteListings?: boolean; note?: string; deletionRequestId?: string; preview?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  const { userId, deleteListings, note, deletionRequestId } = body;
  if (!userId) {
    return NextResponse.json({ ok: false, error: "Missing user." }, { status: 400 });
  }
  if (userId === caller.user.id) {
    return NextResponse.json(
      { ok: false, error: "You can't delete your own admin account." },
      { status: 400 }
    );
  }
  if (!body.preview && (!note || !note.trim())) {
    return NextResponse.json({ ok: false, error: "A reason note is required." }, { status: 400 });
  }

  try {
    // Look up the target so we can clean up email-scoped rows.
    const { data: target } = await sb
      .from("profiles")
      .select("email, role")
      .eq("id", userId)
      .maybeSingle();
    const targetEmail = ((target as { email?: string } | null)?.email ?? "").toLowerCase();

    // Never allow deleting another admin by accident.
    if ((target as { role?: string } | null)?.role === "admin") {
      return NextResponse.json(
        { ok: false, error: "Admin accounts can't be deleted from here." },
        { status: 400 }
      );
    }

    const who = await describe(sb, userId, targetEmail);
    if (body.preview) return NextResponse.json({ ok: true, preview: who });

    const plan = planAccountDeletion(who, deleteListings === true);
    if (!plan.allowed) {
      return NextResponse.json({ ok: false, error: plan.reason }, { status: 409 });
    }

    // 3) The auth user first — see ORDER MATTERS. Frees the email for re-signup.
    const { error: delErr } = await sb.auth.admin.deleteUser(userId);
    if (delErr && delErr.status !== 404) {
      console.error("[admin/delete-user] auth delete refused:", delErr.message);
      return NextResponse.json(
        {
          ok: false,
          error:
            "The database would not delete this account, usually because team or admin records still refer to it. Nothing has been deleted.",
        },
        { status: 409 }
      );
    }

    // Profile row (the auth delete usually cascades, but be explicit).
    await sb.from("profiles").delete().eq("id", userId);

    let removedListings = 0;
    const failed: string[] = [];
    if (targetEmail && !who.everOnTeam) {
      // Their multi-service records always go.
      await sb.from("provider_services").delete().eq("owner_email", targetEmail);

      if (plan.deleteListings) {
        for (const t of OWNER_TABLES) {
          const { count, error } = await sb
            .from(t)
            .delete({ count: "exact" })
            .eq("owner_email", targetEmail);
          if (error && !isMissingTable(error)) failed.push(t);
          removedListings += count ?? 0;
        }
      }
    }

    // 4) Audit log.
    await sb.from("admin_audit_logs").insert({
      admin_id: caller.user.id,
      admin_email: caller.user.email,
      target_user_id: userId,
      target_email: targetEmail || null,
      field: plan.deleteListings ? "delete_account_and_listings" : "delete_account",
      note: (note ?? "").trim().slice(0, 500),
    });

    // 5) If this completes a user's own deletion request (phase142), close it.
    if (deletionRequestId) {
      await sb
        .from("account_deletion_requests")
        .update({
          status: "completed",
          processed_at: new Date().toISOString(),
          processed_by: caller.user.id,
          admin_note: (note ?? "").trim().slice(0, 1000),
        })
        .eq("id", deletionRequestId)
        .eq("user_id", userId)
        .eq("status", "pending");
    }

    return NextResponse.json({
      ok: true,
      email: targetEmail,
      removedListings,
      keptListings: plan.deleteListings ? 0 : who.listings,
      warning: failed.length
        ? `The account was deleted, but some listings could not be: ${failed.join(", ")}. Remove them under Manage & Delete.`
        : null,
    });
  } catch (e) {
    console.error("[admin/delete-user] failed:", e);
    return NextResponse.json(
      { ok: false, error: "Could not delete this account." },
      { status: 500 }
    );
  }
}
