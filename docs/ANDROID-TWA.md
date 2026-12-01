# REGO Android app — Trusted Web Activity (TWA)

The Android app **is** rego.services. It opens the live site in Chrome's
Trusted Web Activity mode: full screen, no address bar, REGO splash screen and
icon. There is no second codebase; every website deploy appears in the app on
the next launch. No WebView wrapper is used (fallback is Chrome Custom Tabs).

| Item | Value |
|---|---|
| App name | REGO |
| Package ID | `services.rego.app` |
| Domain | `https://rego.services` (www redirects here) |
| Start URL | `/?source=twa` |
| Display | `standalone` — no address bar, status bar kept in brand green |
| Orientation | follows the device (phones and tablets) |
| Target / compile SDK | 36 · min SDK 24 (Android 7.0+) |
| Generator | Bubblewrap 1.28 (`@bubblewrap/core`) |
| Project | `android/` (config: `android/twa-manifest.json`) |

"Fullscreen" in the brief is implemented as `standalone`: the browser bar is
gone, but the Android status bar stays (in `#0F4C3A`). True immersive
fullscreen would also hide the clock, battery and notifications, which is
wrong for a booking app. Change `display` in `twa-manifest.json` to
`fullscreen` if you really want that.

---

## 1. What was changed in the website

| File | Why |
|---|---|
| `src/app/api/android-assetlinks/route.ts`, `src/lib/asset-links.ts`, rewrite in `next.config.mjs` | Serves `/.well-known/assetlinks.json`. Fingerprints come from the Vercel env var `ANDROID_SHA256_CERT_FINGERPRINTS`, so the Play App Signing fingerprint can be added without a code change. Empty until set (valid JSON, verifies nothing). |
| `public/icons/icon-monochrome-512.png` + manifest entry | White silhouette of the logo for the Android notification icon. |
| `public/manifest.webmanifest` | `orientation` `portrait-primary` → `any` (tablets/landscape), monochrome icon added. |
| `src/lib/installed-app.ts`, `components/pwa/install-*.tsx` | "Install the app" offers are hidden inside the Android app. Detection uses `sessionStorage` (the app shares storage with Chrome, so the browser can still offer installation). |
| `tests/asset-links.test.ts` | Fingerprint parsing and the asset-links JSON. |

Nothing else on the site changed: same Supabase auth, RLS, SEO and UI.

---

## 2. One-time setup (needs you — credentials)

### 2.1 Create the upload key (on your PC, once)
Needs Java (installed by Bubblewrap, or any JDK 17). In PowerShell:

```powershell
keytool -genkeypair -v -keystore rego-upload.keystore -alias rego-upload `
  -keyalg RSA -keysize 2048 -validity 10000
```

Choose strong passwords and **store the keystore file and passwords outside
the repo** (password manager + a backup). If this key is lost you can ask
Google to reset the upload key, but it takes time. `*.keystore` / `*.jks` are
git-ignored.

Print its fingerprint:

```powershell
keytool -list -v -keystore rego-upload.keystore -alias rego-upload
```

Copy the `SHA256:` line (format `AA:BB:…`, 32 pairs).

### 2.2 Tell the website about the app
Vercel → Project → Settings → Environment Variables (Production):

```
ANDROID_SHA256_CERT_FINGERPRINTS = <upload key SHA-256>
```

Redeploy, then open https://rego.services/.well-known/assetlinks.json — it must
show `services.rego.app` and your fingerprint.

After the first upload to Play (step 4), Play Console → **Test and release →
App integrity → App signing** shows the **App signing key certificate**
SHA-256. Add it, comma-separated:

```
ANDROID_SHA256_CERT_FINGERPRINTS = <upload SHA-256>,<Play app-signing SHA-256>
```

Redeploy again. **Without the Play fingerprint, the app installed from Play
shows an address bar.** Play Console also offers a ready-made
`assetlinks.json` on the same page; its fingerprint is the one to copy.

---

## 3. Building the APK and AAB

The sandbox used to prepare this project cannot reach Google's Maven / Gradle
servers, so **no APK or AAB was built here**. Two ways to build:

### Option A — GitHub Actions (no Android setup on your PC)
1. GitHub → repo → Settings → Secrets and variables → Actions → add:
   - `ANDROID_KEYSTORE_BASE64` — the keystore as base64. PowerShell:
     `[Convert]::ToBase64String([IO.File]::ReadAllBytes("rego-upload.keystore")) | Set-Clipboard`
   - `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`
   - `ANDROID_KEY_ALIAS` = `rego-upload`
2. Actions → **Android (TWA) build** → Run workflow.
3. Download the artifact: `rego-debug.apk`, `rego-release-signed.apk`,
   `rego-release.aab`. The log prints the upload-key SHA-256 again.

Without the secrets only `rego-debug.apk` is built (debug key — the address
bar will show, because the debug key is not in asset links).

### Option B — Bubblewrap on your PC
```powershell
npm i -g @bubblewrap/cli
cd android
copy C:\safe\place\rego-upload.keystore .\android.keystore   # git-ignored
bubblewrap build
```
Bubblewrap offers to download JDK 17 and the Android SDK the first time, asks
for the two passwords, and writes `app-release-signed.apk` and
`app-release-bundle.aab`. Delete `android\android.keystore` afterwards.

### New version later
Only needed when the **app shell** changes (icon, name, colours, shortcuts,
Android settings). Website changes need no new app version.
1. Bump `appVersionCode` (+1) and `appVersion` in `android/twa-manifest.json`.
2. `cd android && bubblewrap update` (regenerates from the live manifest — the
   site must be deployed first), then build as above.

---

## 4. Google Play Console checklist

- [ ] Google Play developer account (organisation account recommended for a business).
- [ ] Create app → name **REGO**, default language, App, Free.
- [ ] Enrol in **Play App Signing** (default) and upload `rego-release.aab`
      to **Internal testing** first.
- [ ] Add the Play app-signing SHA-256 to Vercel (section 2.2) and redeploy.
- [ ] Install from the internal-testing link and confirm **no address bar**.
- [ ] Store listing: short + full description, 512×512 icon
      (`android/store_icon.png`), 1024×500 feature graphic, at least 2 phone
      screenshots (and 7"/10" tablet screenshots if you target tablets).
- [ ] Privacy policy URL: `https://rego.services/legal/privacy`.
- [ ] Account deletion URL: `https://rego.services/account/delete`
      (run `supabase/phase142-account-deletion-requests.sql` first).
- [ ] Data safety form (section 5).
- [ ] Content rating questionnaire, target audience (18+ recommended — bookings
      and payments), ads declaration (**No ads**), news app: No.
- [ ] App access: give reviewers a test traveller login (and partner login if
      you want those screens reviewed).
- [ ] Personal developer accounts created after Nov 2023 must run a closed test
      with a minimum number of testers for 14 days before production — check
      the current rule in Play Console.
- [ ] Production rollout (staged rollout recommended).

---

## 5. Data safety — what to declare (owner to confirm)

Based on what the website does today. You are legally responsible for the
declaration; review each item.

| Data | Collected | Why | Notes |
|---|---|---|---|
| Name, email, phone | Yes | Account, bookings, contacting providers | Required for booking |
| Approximate / precise location | Yes, optional | Maps, nearby services, roadside help | Only when the user allows it |
| Photos | Yes, optional | Profile photo, listing photos, payment proof uploads | Stored on Cloudinary / Supabase |
| Messages | Yes | Chat between traveller and provider | |
| Purchase history | Yes | Bookings | Card numbers are **not** handled by the app |
| App interactions / diagnostics | Yes | Google Analytics, Ahrefs, Vercel Analytics | Consent banner on the site |
| Shared with third parties | Service providers only | Supabase, Cloudinary, Google, Vercel, email provider | Booking details are shared with the provider you book |
| Encrypted in transit | Yes | HTTPS everywhere | |
| Users can request deletion | Yes | `/account/delete`, also in every dashboard's Account tab | Completed by an admin from **Admin → Deletion Requests** |

---

## 6. Native features — status

| Feature | Status |
|---|---|
| No address bar on rego.services | ✅ once asset links have both fingerprints |
| Splash screen, adaptive icon, shortcuts (Stays, Road updates) | ✅ generated |
| Status / navigation bar colours | ✅ `#0F4C3A` / `#011E11` |
| Back button | ✅ Android back = browser back; exits at the first page |
| Deep links / verified App Links | ✅ any `https://rego.services/...` link opens in the app (`autoVerify`) |
| Login / session persistence | ✅ Supabase session lives in Chrome storage, kept between launches |
| Google sign-in (OAuth) | ✅ opens Google's page, returns to the app (Google's page shows its own bar — expected) |
| Location | ✅ Location delegation: Android asks for permission natively |
| Camera / file upload / downloads | ✅ handled by Chrome (file picker, camera capture, download manager); the app itself requests no camera/storage permission |
| WhatsApp, phone, external links | ✅ `wa.me` / `tel:` hand off to WhatsApp / dialer; other sites open in a Custom Tab with a close button |
| Offline | ✅ existing service worker serves `/offline`; private pages are never cached |
| Notification permission + delegation | ✅ app is ready (`POST_NOTIFICATIONS`, monochrome icon) |
| **Push notifications** | ❌ **the website does not send Web Push yet.** The app will show them as native notifications the moment the site does. Needs: VAPID keys, a subscriptions table, a sender, and opt-in UI. Separate task. |
| Safe areas / keyboard | ✅ no notch issue in standalone (status bar stays); keyboard resizing is Chrome's |

Android permissions requested: `POST_NOTIFICATIONS` (Android 13+) and location
(only through delegation, when the site asks). Nothing else.

---

## 7. Open items before Play submission

1. ~~Account deletion~~ — done: `/account/delete` (web and in-app), admin
   queue under **Deletion Requests**. Run `phase142` in Supabase. Confirm the
   30-day promise (`accountDeletion` in `src/lib/site.ts`).
2. **Push notifications** — website side not built (section 6).
3. **Play app-signing fingerprint** in Vercel after the first upload.
4. Store graphics and screenshots.

---

## 8. Testing & security report

**Verified in the build sandbox**
- Bubblewrap generated the project without errors; all 30+ Android XML
  resources parse; icons, splash, notification icon and shortcuts present.
- `twa-manifest.json` points only at `https://rego.services` (no local URLs).
- Website type-check passes; lint clean on changed files; asset-links unit
  checks pass (6/6).
- Signing keys: none created or committed. `*.keystore`, `*.jks`, build outputs
  are git-ignored (root and `android/.gitignore`). The workflow writes the
  keystore to the runner's temp dir and deletes it.
- `/.well-known/assetlinks.json` currently returns 404 on the live site
  (checked 1 Dec 2026); it will exist after this deploy.

**Not Verified — needs a real device after building**
- Gradle build itself (blocked in sandbox; CI or `bubblewrap build` will be the
  first real build).
- Address bar hidden on an installed release build.
- OAuth round trip, booking flow, uploads, maps/location prompt, WhatsApp
  hand-off, back button, offline page, Android 8 → 15 and tablet layouts.

Suggested device test pass (Internal testing build):
1. Fresh install → splash → home, no address bar.
2. Sign up / sign in with email and with Google; close app, reopen → still signed in.
3. Search, filter, open a hotel, book; partner dashboard edits.
4. Upload a photo (gallery and camera).
5. Open the map, allow location.
6. Tap a WhatsApp / call button.
7. Airplane mode → navigate → offline page; back online → recovers.
8. Open a `https://rego.services/listings/...` link from WhatsApp → opens in the app.
9. Rotate on a tablet.

Run `bubblewrap validate --url=https://rego.services` (PWA quality check) and
Play Console's pre-launch report on the first upload.
