import { describe, expect, it } from "vitest";
import { planAccountDeletion } from "@/lib/account-deletion";

const nobody = { onTeam: false, employeeCode: null, everOnTeam: false };

describe("planAccountDeletion", () => {
  it("does what the admin chose for an ordinary account", () => {
    expect(planAccountDeletion(nobody, true)).toEqual({ allowed: true, deleteListings: true });
    expect(planAccountDeletion(nobody, false)).toEqual({ allowed: true, deleteListings: false });
  });

  it("never deletes the listings of a former team member, even when asked to", () => {
    expect(planAccountDeletion({ ...nobody, everOnTeam: true }, true)).toEqual({
      allowed: true,
      deleteListings: false,
    });
  });

  it("refuses while they are still on the team, and says who", () => {
    const plan = planAccountDeletion({ onTeam: true, employeeCode: "MKT-001", everOnTeam: true }, true);
    expect(plan.allowed).toBe(false);
    expect(!plan.allowed && plan.reason).toContain("MKT-001");
  });
});
