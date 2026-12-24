/* ============================================================
 * What deleting an account may take with it.
 *
 * The rule the owner asked for: when a team member leaves, everything they
 * wrote or uploaded for Rego stays exactly as it was. So the choice "also
 * delete their listings" is not available for anyone who is, or ever was,
 * on the team. A single listing can still be removed on purpose under
 * Manage & Delete.
 *
 * Pure, so the server route and the tests use the same decision.
 * ============================================================ */

export interface DeletionPreview {
  /** Still has a team record (any status). */
  onTeam: boolean;
  employeeCode: string | null;
  /** On the team now or at any time before. */
  everOnTeam: boolean;
  /** Listings registered under this account's email. */
  listings: number;
}

export type DeletionPlan =
  | { allowed: false; reason: string }
  | { allowed: true; deleteListings: boolean };

export function planAccountDeletion(
  who: Pick<DeletionPreview, "onTeam" | "employeeCode" | "everOnTeam">,
  wantsListingsDeleted: boolean
): DeletionPlan {
  if (who.onTeam) {
    return {
      allowed: false,
      reason:
        `This account belongs to team member ${who.employeeCode ?? ""}`.trim() +
        ". Remove them under Team first. Nothing has been deleted.",
    };
  }
  return { allowed: true, deleteListings: wantsListingsDeleted && !who.everOnTeam };
}
