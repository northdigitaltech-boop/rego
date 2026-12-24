"use client";

import * as React from "react";

import { supabase } from "@/lib/supabase";
import type { DeletionPreview } from "@/lib/account-deletion";

/* ============================================================
 * What an account deletion will touch, said before the button is pressed.
 * Shared by Users → Delete account and Deletion requests.
 *
 * Advice only. The server makes the same decision again, so when the preview
 * cannot be loaded the ordinary choice is shown and staff content is still
 * protected.
 * ============================================================ */

export function useDeletionPreview(userId: string | undefined): DeletionPreview | null {
  const [state, setState] = React.useState<{ id: string; preview: DeletionPreview } | null>(null);

  React.useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const res = await fetch("/api/admin/delete-user", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ userId, preview: true }),
        });
        const json = await res.json();
        if (alive && json.ok && json.preview) setState({ id: userId, preview: json.preview });
      } catch {
        /* the server still decides */
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  return state && state.id === userId ? state.preview : null;
}

export function DeletionScope({
  preview,
  alsoListings,
  onChange,
}: {
  preview: DeletionPreview | null;
  alsoListings: boolean;
  onChange: (v: boolean) => void;
}) {
  if (preview?.onTeam) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        This is team member {preview.employeeCode}. Remove them under Team first. That closes their
        access and leaves everything they published on the site.
      </p>
    );
  }

  if (preview?.everOnTeam) {
    return (
      <p className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-800">
        They used to be on the team, so only the account is deleted. Everything they wrote or
        uploaded stays
        {preview.listings > 0 &&
          `, including ${preview.listings} ${preview.listings === 1 ? "listing" : "listings"} under their email`}
        .
      </p>
    );
  }

  return (
    <label className="flex items-start gap-2 text-sm text-forest-800">
      <input
        type="checkbox"
        checked={alsoListings}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5"
      />
      <span>
        Also delete their listings{preview ? ` (${preview.listings})` : ""}
        <span className="block text-xs text-muted-foreground">
          Leave ticked so nothing is orphaned. Untick to keep the listings live.
        </span>
      </span>
    </label>
  );
}
