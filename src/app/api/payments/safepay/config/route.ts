import { safepayConfig, safepayOpenFor } from "@/lib/safepay/config";
import { callerEmail, json, serviceClient } from "@/lib/safepay/request";

/* Is card payment switched on, and for this person? Says nothing else: no key,
   no reason. Without keys it answers from memory, with no database call. */

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const cfg = safepayConfig();
  if (!cfg) return json({ enabled: false, test: false });
  if (cfg.env === "production") return json({ enabled: true, test: false });
  const sb = serviceClient();
  const email = sb ? await callerEmail(req, sb) : null;
  return json({ enabled: safepayOpenFor(cfg, email), test: true });
}
