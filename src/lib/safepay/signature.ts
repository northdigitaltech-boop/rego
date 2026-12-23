import { createHmac, timingSafeEqual } from "node:crypto";

/* X-SFPY-SIGNATURE is HMAC-SHA512 of the body, in hex.
 *
 * Safepay's two guides disagree on "the body": one says the raw bytes, the
 * other says JSON.stringify of the parsed payload. They are the same text
 * unless something on the way re-spaced it, so both are tried. That loosens
 * nothing — each still has to be signed with the secret. */

const hmac = (secret: string, body: string) => createHmac("sha512", secret).update(body, "utf8").digest();

export function verifySafepaySignature(raw: string, header: string | null | undefined, secrets: string[]): boolean {
  const given = (header ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{128}$/.test(given)) return false;
  const sig = Buffer.from(given, "hex");
  const bodies = [raw];
  try {
    const again = JSON.stringify(JSON.parse(raw));
    if (again !== raw) bodies.push(again);
  } catch {
    return false;
  }
  // Every combination is compared, so timing says nothing about which matched.
  let ok = false;
  for (const secret of secrets) for (const b of bodies) if (timingSafeEqual(hmac(secret, b), sig)) ok = true;
  return ok;
}
