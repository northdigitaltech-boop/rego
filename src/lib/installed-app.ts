/* ============================================================
 * "Is this page running inside the installed app?"
 *
 * True for the installed PWA (display-mode: standalone / iOS standalone)
 * and for the Android app (Trusted Web Activity, package
 * services.rego.app). Used to hide "Install the app" offers from people
 * who are already in it.
 *
 * The Android app is recognised by its launch: the first page arrives with
 * document.referrer "android-app://services.rego.app" and/or ?source=twa.
 * Later pages have neither, so the fact is kept in sessionStorage — NOT
 * localStorage, because the app shares storage with Chrome on the same
 * phone, and the browser must still be able to offer the install.
 * ============================================================ */

const TWA_FLAG = "rego_in_android_app";
const TWA_REFERRER = "android-app://services.rego.app";

export function isAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (sessionStorage.getItem(TWA_FLAG) === "1") return true;
    const fromApp =
      document.referrer.startsWith(TWA_REFERRER) ||
      new URLSearchParams(window.location.search).get("source") === "twa";
    if (fromApp) sessionStorage.setItem(TWA_FLAG, "1");
    return fromApp;
  } catch {
    return false;
  }
}

export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as { standalone?: boolean }).standalone === true ||
    isAndroidApp()
  );
}
