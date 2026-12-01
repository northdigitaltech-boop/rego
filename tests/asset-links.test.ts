import { describe, it, expect } from "vitest";
import { normalizeFingerprint, parseFingerprints, buildAssetLinks } from "@/lib/asset-links";

const FP = "14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5";

describe("asset links", () => {
  it("normalises fingerprints in any common format", () => {
    expect(normalizeFingerprint(FP.toLowerCase())).toBe(FP);
    expect(normalizeFingerprint(FP.replace(/:/g, ""))).toBe(FP);
    expect(normalizeFingerprint("AB:CD")).toBeNull();
  });
  it("parses a list, dropping junk and duplicates", () => {
    expect(parseFingerprints(`${FP}, ${FP.toLowerCase()} ,nonsense`)).toEqual([FP]);
    expect(parseFingerprints(undefined)).toEqual([]);
  });
  it("returns an empty list when nothing is configured", () => {
    expect(buildAssetLinks([])).toEqual([]);
  });
  it("builds the Android statement", () => {
    const [s] = buildAssetLinks([FP]);
    expect(s.target.package_name).toBe("services.rego.app");
    expect(s.target.namespace).toBe("android_app");
    expect(s.relation).toContain("delegate_permission/common.handle_all_urls");
    expect(s.target.sha256_cert_fingerprints).toEqual([FP]);
  });
});
