import { describe, it, expect } from "vitest";
import {
  decideEmail,
  emailDomain,
  normalizeDomainInput,
  EMAIL_POLICY_MESSAGES,
} from "@/lib/email-policy";
import { checkSignupEmail } from "@/lib/email-validation";
import { friendlyAuthError } from "@/lib/auth-errors";

/* The database (phase141) is the authority; these cover the browser-side
   mirror used for messages and for the fallback when the server can't be
   asked. The SQL has its own checks in the migration's test run. */

describe("email policy", () => {
  it("accepts any genuine domain, company addresses included", () => {
    for (const e of [
      "info@company.com",
      "info@hotel.com.pk",
      "bookings@north-trails.travel",
      "contact@mail.hotel.co.uk",
      "owner@mail.com",
      "  Ali.Khan@Gmail.COM ",
    ]) {
      expect(decideEmail(e)).toBe("ok");
      expect(checkSignupEmail(e).ok).toBe(true);
    }
  });

  it("still refuses temporary and placeholder domains", () => {
    for (const e of ["a1@mailinator.com", "a1@yopmail.com", "a1@example.com"]) {
      expect(decideEmail(e)).toBe("disposable");
      expect(checkSignupEmail(e).ok).toBe(false);
    }
  });

  it("still catches a mistyped Gmail address", () => {
    expect(checkSignupEmail("ali@gmial.com").suggestion).toBe("ali@gmail.com");
  });

  it("treats malformed addresses as invalid", () => {
    for (const e of ["", "a", "a@gmail", "a@gmail.com@evil.com", "a b@gmail.com", null, undefined]) {
      expect(decideEmail(e)).toBe("invalid");
    }
  });

  it("normalises the domain", () => {
    expect(emailDomain("a@Gmail.com.")).toBe("gmail.com");
    expect(normalizeDomainInput("User@Example.com")).toBe("example.com");
    expect(normalizeDomainInput("@example.com")).toBe("example.com");
    expect(normalizeDomainInput("https://Example.com/path")).toBe("example.com");
  });

  it("uses the exact wording", () => {
    expect(EMAIL_POLICY_MESSAGES.unsupported).toBe(
      "This email domain is not supported. Please register using a trusted email provider such as Gmail, Outlook, Yahoo, or iCloud."
    );
    expect(EMAIL_POLICY_MESSAGES.disposable).toBe(
      "Temporary or disposable email addresses are not permitted. Please use a permanent email address."
    );
  });

  it("shows the server's policy message unchanged", () => {
    expect(friendlyAuthError(EMAIL_POLICY_MESSAGES.unsupported).message).toBe(EMAIL_POLICY_MESSAGES.unsupported);
    expect(friendlyAuthError(EMAIL_POLICY_MESSAGES.disposable).message).toBe(EMAIL_POLICY_MESSAGES.disposable);
    expect(friendlyAuthError("Database error saving new user").message).toMatch(/try another permanent email/);
  });
});
