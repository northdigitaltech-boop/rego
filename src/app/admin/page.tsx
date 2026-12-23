import type { Metadata } from "next";

import { noindexMetadata } from "@/lib/seo";

import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { AdminMfaGate } from "@/components/auth/admin-mfa-gate";

/* Private / utility route — never a search result.
 *
 * robots.txt also disallows this path, but robots.txt only stops
 * CRAWLING. Google can still index a URL it was never allowed to fetch
 * if something links to it, showing a bare result with no description.
 * The meta tag is what actually keeps it out of the index.
 *
 * Neither is the real protection — authentication is. */
export const metadata: Metadata = noindexMetadata("Admin");

export default function AdminPage() {
  return (
    /* No public navbar or footer: the dashboard brings its own frame
       (components/admin/admin-shell.tsx). Two-step verification comes first —
       admins only. */
    <AdminMfaGate>
      <AdminDashboard />
    </AdminMfaGate>
  );
}
