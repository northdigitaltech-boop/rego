"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, AlertCircle, UserRound, Store } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth, type AccountRole } from "@/components/auth/auth-context";
import { BrandLogo } from "@/components/layout/logo";
import { type CategorySlug } from "@/lib/data";
import { CategoryPicker } from "@/components/auth/category-picker";
import { STASHED_CATEGORY_KEY } from "@/lib/partner-categories";
import { destinationFor, forgetDestination, readDestination } from "@/lib/after-sign-in";
import { loadStaffProfile } from "@/lib/staff-portal";
import { cn } from "@/lib/utils";
import { alertNewProvider } from "@/lib/admin-alerts";

/* Same list the email signup form offers, so both routes land in the
   same set of partner categories. */

/**
 * Asked once, right after a Google sign-in.
 *
 * Google tells us a name and an email and nothing else — it has no idea
 * whether this person wants to book a trip or list a hotel. Without this
 * step every OAuth account would silently become a traveller and partners
 * could not register with Google at all.
 */
export function RoleSetupGate({ children }: { children: React.ReactNode }) {
  const { user, ready, chooseRole, logout } = useAuth();

  const [role, setRole] = React.useState<AccountRole>("traveler");
  const [businessCategory, setBusinessCategory] = React.useState<CategorySlug | "">("");

  /* Someone who tapped a category on the signup form and then chose Google
     never submitted it — OAuth leaves the page. It was stashed on the way
     out; this is where it comes back, so they are not asked the same
     question twice in one sitting. */
  React.useEffect(() => {
    try {
      const stashed = sessionStorage.getItem(STASHED_CATEGORY_KEY);
      if (stashed) {
        setBusinessCategory(stashed as CategorySlug);
        setRole("partner");
        sessionStorage.removeItem(STASHED_CATEGORY_KEY);
      }
    } catch {
      /* Private browsing, or storage disabled. Nothing is lost that was not
         already going to be asked. */
    }
  }, []);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  // Only signed-in accounts that never picked a role are held here.
  const needsSetup = ready && !!user && !user.roleChosen && user.role !== "admin";

  /* ---- Moving on after Google ----
     `goingTo` is set from the moment we know they are being sent somewhere
     until they are there, and the page they happened to land on is covered
     meanwhile, so nobody sees the home page flash past. */
  const router = useRouter();
  const pathname = usePathname();
  const [goingTo, setGoingTo] = React.useState<string | null>(null);
  const newPartner = React.useRef(false);

  const accountRole = user?.role;
  React.useEffect(() => {
    if (!ready || !accountRole || needsSetup || busy) return;
    const note = readDestination();
    if (!note && !newPartner.current) return;
    let alive = true;
    (async () => {
      const to = destinationFor({
        role: accountRole,
        newPartner: newPartner.current,
        asked: note?.to ?? "",
        isStaff: !newPartner.current && accountRole !== "admin" && !!(await loadStaffProfile({ fresh: true }).catch(() => null)),
      });
      if (!alive) return;
      forgetDestination();
      newPartner.current = false;
      setGoingTo(to);
      router.replace(to);
    })();
    return () => {
      alive = false;
    };
  }, [ready, accountRole, needsSetup, busy, router]);

  // There, or not getting there: either way, stop covering the page.
  React.useEffect(() => {
    if (!goingTo) return;
    if (pathname === goingTo.split(/[?#]/)[0]) {
      setGoingTo(null);
      return;
    }
    const t = window.setTimeout(() => setGoingTo(null), 8000);
    return () => window.clearTimeout(t);
  }, [goingTo, pathname]);

  // `busy` too: the role is saved a moment before we know where to send them.
  if (goingTo || (busy && !needsSetup)) {
    return (
      <div role="status" className="flex min-h-screen flex-col items-center justify-center gap-5 bg-forest-800 px-5">
        <BrandLogo className="h-16 w-auto" />
        <p className="flex items-center gap-2 text-sm font-medium text-white/85">
          <Loader2 className="h-4 w-4 animate-spin" /> Opening your account…
        </p>
      </div>
    );
  }
  if (!needsSetup) return <>{children}</>;

  const submit = async () => {
    setError("");
    if (role === "partner" && !businessCategory) {
      setError("Please choose the category you want to register under.");
      return;
    }
    setBusy(true);
    try {
      /* Tell the admin a provider is waiting. Fire-and-forget: if the
         alert fails, the signup still succeeds. */
      // Before the call: the gate lets go as soon as the role is saved.
      newPartner.current = role === "partner";
      await chooseRole(
        role,
        role === "partner" ? (businessCategory as CategorySlug) : undefined
      );

      if (role === "partner") {
        alertNewProvider({
          name: user?.name ?? null,
          email: user?.email ?? "",
          category: businessCategory || null,
        });
      }
    } catch (e) {
      newPartner.current = false;
      setError(e instanceof Error ? e.message : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    /* Forest gradient, matching the sign-in brand panel — and the white
       Rego mark only reads properly on a dark background. */
    <div className="flex min-h-screen items-center justify-center bg-gradient-forest px-5 py-10">
      <div className="w-full max-w-md">
        <BrandLogo className="mx-auto h-16 w-auto" />

        <h1 className="mt-6 text-center font-display text-2xl font-bold text-white">
          Welcome{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
        </h1>
        <p className="mt-1.5 text-center text-sm text-white/80">
          One quick question before you start.
        </p>

        <div className="mt-6 rounded-3xl bg-card p-5 shadow-premium-lg sm:p-6">
          <p className="mb-2 text-sm font-semibold text-forest">
            How will you use Rego?
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRole("traveler")}
              aria-pressed={role === "traveler"}
              className={cn(
                "rounded-xl border px-4 py-4 text-left transition-colors",
                role === "traveler"
                  ? "border-forest-600 bg-forest-50"
                  : "border-border bg-white hover:border-forest/40"
              )}
            >
              <UserRound
                className={cn(
                  "h-5 w-5",
                  role === "traveler" ? "text-forest-600" : "text-muted-foreground"
                )}
              />
              <span className="mt-2 block text-sm font-semibold text-forest">
                Traveller
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Book trips across Gilgit-Baltistan
              </span>
            </button>

            <button
              type="button"
              onClick={() => setRole("partner")}
              aria-pressed={role === "partner"}
              className={cn(
                "rounded-xl border px-4 py-4 text-left transition-colors",
                role === "partner"
                  ? "border-forest-600 bg-forest-50"
                  : "border-border bg-white hover:border-forest/40"
              )}
            >
              <Store
                className={cn(
                  "h-5 w-5",
                  role === "partner" ? "text-forest-600" : "text-muted-foreground"
                )}
              />
              <span className="mt-2 block text-sm font-semibold text-forest">
                Business / Partner
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                List my service on Rego
              </span>
            </button>
          </div>

          {role === "partner" && (
            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-semibold text-forest">
                What do you offer?
              </span>
              <CategoryPicker
                value={businessCategory}
                onChange={(slug) => setBusinessCategory(slug as CategorySlug)}
              />
              <span className="mt-1.5 block text-xs text-muted-foreground">
                You can add more services later from your dashboard.
              </span>
            </label>
          )}

          {error && (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}

          <Button
            variant="gold"
            size="lg"
            disabled={busy}
            onClick={submit}
            className="mt-5 w-full rounded-lg bg-forest-600 text-white hover:bg-forest-700"
          >
            {busy ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Setting up…</>
            ) : (
              "Continue"
            )}
          </Button>
        </div>

        <p className="mt-4 text-center text-xs text-white/70">
          Signed in as {user?.email}
          {" · "}
          {/* The way out for someone on the wrong account. Without it the
              only exit from this screen was to pick a role. */}
          <button
            type="button"
            onClick={() => void logout()}
            className="font-semibold text-white underline underline-offset-2 hover:text-gold"
          >
            Not you? Sign out
          </button>
        </p>
      </div>
    </div>
  );
}
