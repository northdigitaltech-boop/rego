# REGO Android app (Trusted Web Activity)

Generated with Bubblewrap from `twa-manifest.json`. The app opens
https://rego.services full screen in Chrome — there is no app code to maintain
beyond this shell, and website deploys show up in the app automatically.

- Package: `services.rego.app` · target SDK 36 · min SDK 21
- Build in CI: GitHub → Actions → **Android (TWA) build**
- Build locally: `npm i -g @bubblewrap/cli`, then `bubblewrap build` in this folder
- Signing key: `android.keystore` (alias `rego-upload`) — **never commit it**; it is git-ignored

Full guide, Play Console checklist, Data safety notes and test report:
[`docs/ANDROID-TWA.md`](../docs/ANDROID-TWA.md)
