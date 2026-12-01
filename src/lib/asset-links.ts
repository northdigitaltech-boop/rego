/* ============================================================
 * Digital Asset Links for the REGO Android app (Trusted Web Activity).
 *
 * Android only opens rego.services full-screen (no address bar) when
 * https://rego.services/.well-known/assetlinks.json lists the SHA-256
 * fingerprint of the certificate the installed app was signed with.
 *
 * Fingerprints are public (they are printed by keytool and shown in Play
 * Console), so they are not secrets. They live in an environment variable
 * rather than a file so the Google Play App Signing fingerprint can be
 * added in Vercel without a code change:
 *
 *   ANDROID_SHA256_CERT_FINGERPRINTS =
 *     "AA:BB:...:FF,11:22:...:99"     (upload key, Play app-signing key)
 *
 * With nothing set the file is an empty list: valid JSON, verifies
 * nothing, so the app simply shows a URL bar until it is configured.
 * ============================================================ */

export const ANDROID_PACKAGE_NAME = "services.rego.app";

/** Certificates always trusted, so the app works without any env setup.
 *  Upload key (rego-upload), created 1 Dec 2026. Add Google Play's app
 *  signing key here (or in the env var) after the first Play upload. */
export const BUILT_IN_FINGERPRINTS = [
  "F6:8C:6B:3B:AD:47:DE:0B:E5:6A:B6:24:20:2D:1A:C9:41:6F:E6:A5:E0:BC:3C:8B:66:8C:7E:90:0D:26:F1:18",
];

const FINGERPRINT_RE = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

/** Normalises "aa:bb..." / "AABB..." to "AA:BB:...". Returns null if not a SHA-256. */
export function normalizeFingerprint(raw: string): string | null {
  const hex = raw.trim().toUpperCase().replace(/[^0-9A-F]/g, "");
  if (hex.length !== 64) return null;
  const fp = hex.match(/.{2}/g)!.join(":");
  return FINGERPRINT_RE.test(fp) ? fp : null;
}

export function parseFingerprints(env: string | undefined): string[] {
  if (!env) return [];
  const out = new Set<string>();
  for (const part of env.split(/[,\s;]+/)) {
    const fp = part ? normalizeFingerprint(part) : null;
    if (fp) out.add(fp);
  }
  return [...out];
}

export function buildAssetLinks(fingerprints: string[], packageName = ANDROID_PACKAGE_NAME) {
  if (fingerprints.length === 0) return [];
  return [
    {
      relation: [
        "delegate_permission/common.handle_all_urls",
        /* Lets the app share saved sign-in credentials with the site. */
        "delegate_permission/common.get_login_creds",
      ],
      target: {
        namespace: "android_app",
        package_name: packageName,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];
}
