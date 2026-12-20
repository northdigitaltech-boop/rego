/**
 * Should a signed-in account be asked "Traveller or Partner?"
 *
 * The question exists for one case only: a brand-new Google/OAuth account,
 * which arrives with a name and an email and no role. It must never be shown
 * to an account that already HAS a role (admin, partner), and it must never be
 * shown just because the profile could not be read — a failed request says
 * nothing about the account, and asking an administrator to "choose a role"
 * because of a network blip is both wrong and alarming.
 */

/** profiles.role values that mean "not set up yet". */
const UNSET_PROFILE_ROLES = new Set(["", "customer", "traveler"]);

export interface RoleSetupInput {
  /** `role` in the auth user's metadata — written by email signup and by
   *  /api/auth/choose-role, never by an OAuth provider. */
  metaRole: unknown;
  /** True only when the profiles request itself succeeded. */
  profileRead: boolean;
  /** profiles.role when a row was returned, else null. */
  profileRole: string | null | undefined;
}

export function isRoleChosen({ metaRole, profileRead, profileRole }: RoleSetupInput): boolean {
  if (typeof metaRole === "string" && metaRole.trim()) return true;
  /* Unknown is not "unset". Do not hold the person on a question we cannot
     justify asking; the next successful read settles it. */
  if (!profileRead) return true;
  const role = (profileRole ?? "").trim().toLowerCase();
  return !UNSET_PROFILE_ROLES.has(role);
}
