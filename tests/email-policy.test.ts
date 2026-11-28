import { describe, it, expect } from "vitest";
import {
  decideEmail,
  emailDomain,
  normalizeDomainInput,
  EMAIL_POLICY_MESSAGES,
  DEFAULT_TRUSTED_DOMAINS,
} from "@/lib/email-policy";
import { friendlyAuthError } from "@/lib/auth-errors";

/* The database (phase141) is the authority; these cover the browser-side
   mirror used for messages and for the fallback when the server can't be
   asked. The SQL has its own checks in the migration's test run. */

describe("trusted email policy", () => {
  it("accepts the approved providers, case- and space-insensitively", () => {
    for (const d of DEFAULT_TRUSTED_DOMAINS) expect(decideEmail(`user@${d}`)).toBe("ok");
    expect(decideEmail("  User@Gmail.COM ")).toBe("ok");
  });

  it("rejects everything else by default", () => {
    expect(decideEmail("a@company.com")).toBe("unsupported");
  });

  it("matches the domain exactly, never by substring", () => {
    expect(decideEmail("a@gmail.com.fake.com")).toBe("unsupported");
    expect(decideEmail("a@fakegmail.com")).toBe("unsupported");
    expect(decideEmail("a@mail.gmail.com")).toBe("unsupported");
    expect(decideEmail("a@gmail.co")).toBe("unsupported");
  });

  it("treats malformed addresses as invalid", () => {
    for (const e of ["", "a", "a@gmail", "a@gmail.com@evil.com", "a b@gmail.com", null, undefined]) {
      expect(decideEmail(e)).toBe("invalid");
    }
  });

  it("lets the blocked list win over the trusted list", () => {
    expect(decideEmail("a@gmail.com", ["gmail.com"], ["gmail.com"])).toBe("disposable");
    expect(decideEmail("a@mailinator.com", [], ["mailinator.com"])).toBe("disposable");
  });

  it("honours an admin-approved domain", () => {
    expect(decideEmail("a@company.com", ["company.com"])).toBe("ok");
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
    expect(friendlyAuthError("Database error saving new user").message).toMatch(/trusted email provider/);
  });
});
