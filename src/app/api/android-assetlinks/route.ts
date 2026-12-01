import { NextResponse } from "next/server";
import { buildAssetLinks, parseFingerprints, ANDROID_PACKAGE_NAME, BUILT_IN_FINGERPRINTS } from "@/lib/asset-links";

/* Served at /.well-known/assetlinks.json (rewrite in next.config.mjs).
   Read per request so a fingerprint added in Vercel applies after redeploy
   without touching code. See src/lib/asset-links.ts. */
export const dynamic = "force-dynamic";

export function GET() {
  const body = buildAssetLinks(
    parseFingerprints(
      [...BUILT_IN_FINGERPRINTS, process.env.ANDROID_SHA256_CERT_FINGERPRINTS ?? ""].join(",")
    ),
    process.env.ANDROID_PACKAGE_NAME?.trim() || ANDROID_PACKAGE_NAME
  );
  return NextResponse.json(body, {
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
