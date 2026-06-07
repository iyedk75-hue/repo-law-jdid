# Massar Mobile (React Native + Expo)

Native app for the **Massar** driving-school platform. Covers the **candidate**
(e-learning, quizzes, exams, notifications) and **school-admin** (candidates,
exams, dashboard) experiences. Talks to the existing FastAPI backend in
[`../backend`](../backend) using a dedicated **Bearer-token** auth layer.

- **Stack:** Expo SDK 54, React Native 0.81, React 19, Expo Router v6, React Query,
  axios, i18next (Arabic RTL / French), expo-secure-store, expo-av.
- **Language:** TypeScript.

> **SDK note:** Expo Go from the app store only runs the **latest** SDK. This project
> targets **SDK 54** to match it. If a future Expo Go forces a newer SDK, upgrade with
> `npm install expo@^<new>.0.0 && npx expo install --fix` (then `npx tsc --noEmit` and
> `npx expo export` to confirm it still builds).

---

## 1. Prerequisites (install once)

| Tool | Notes |
| --- | --- |
| **Node.js 18+ (LTS 20 recommended)** | https://nodejs.org |
| **Expo Go** app on your phone | iOS App Store / Google Play — fastest way to run |
| (optional) **Android Studio** / **Xcode** | only if you want emulators or native builds |

No global Expo CLI install is needed — we use `npx expo`.

---

## 2. Install the project dependencies

```bash
cd NEW-REPO/mobile
npm install
# Align native module versions with the installed Expo SDK (recommended once):
npx expo install --fix
```

---

## 3. Point the app at your backend

The app must reach the FastAPI server. A physical phone **cannot** use
`localhost` — use your dev machine's **current** LAN IP.

1. Find your machine's current IPv4 (it changes per network — especially on a phone
   hotspot!):
   ```powershell
   # PowerShell — IP of the active Wi-Fi adapter
   (Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias "Wi-Fi").IPAddress
   ```
2. Edit [`app.json`](app.json) → `expo.extra.apiUrl` with that IP:
   ```json
   "extra": { "apiUrl": "http://<YOUR-IP>:8000/api" }
   ```
   Or override without editing the file:
   ```powershell
   $env:EXPO_PUBLIC_API_URL = "http://<YOUR-IP>:8000/api"; npx expo start
   ```
3. Phone and PC must be on the **same network**. Restart `expo start` after changing
   the IP (the value is baked into the manifest at startup).

> ⚠️ **The IP changes when you switch Wi-Fi / hotspot.** If you move networks, re-run
> step 1 and update `apiUrl`, then restart Metro.
>
> Android emulator: `http://10.0.2.2:8000/api`. iOS simulator: `http://127.0.0.1:8000/api`.

---

## 4. Run the backend (in another terminal)

The mobile auth endpoints were added to the existing backend. Easiest path:

```bash
cd NEW-REPO
docker compose up --build        # starts MongoDB + backend (port 8000) + web
```

Or run the API directly:

```bash
cd NEW-REPO/backend
pip install -r requirements.txt
# set MONGODB_URL etc. via .env (see ../.env.example); MongoDB must be running
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Seed demo data (a candidate + school admin to log in with):

```bash
cd NEW-REPO/backend
python seed.py
```

Health check: open `http://<LAN-IP>:8000/api/health` in the phone's browser — it
must return `{"status":"ok"}` before the app can work.

---

## 5. Start the app

```bash
cd NEW-REPO/mobile
npx expo start
```

- Scan the QR code with **Expo Go** (Android) or the Camera app (iOS).
- Or press `a` (Android emulator), `i` (iOS simulator), `w` (web preview).

---

## 6. What to test

**Candidate** (`/login`): dashboard stats & rings → browse a course (audio plays
inline, video plays, PDF opens in the system viewer) → run a quiz end-to-end
(timer, submit, result) → quiz history → notifications (mark read) → profile
(edit, change photo, change password, switch language).

**School admin** (`auth.loginAsAdmin` → admin login): dashboard → candidates
(search, open, edit, create) → exams (list, create with date picker, delete).

**RTL:** Profile → Language → العربية. (Flipping LTR⇄RTL prompts an app restart —
this is a React Native limitation, not a bug.)

---

## Troubleshooting

### `java.io.IOException: Failed to download remote update` (red screen in Expo Go)

Expo Go can't fetch the JS bundle from Metro. Almost always one of:

1. **Wrong / stale IP (most common).** Your PC's IP changed (you switched Wi‑Fi or
   joined a phone hotspot). The URL you scanned points at a dead address.
   → Re-check the IP (`(Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias "Wi-Fi").IPAddress`),
   update `apiUrl` in `app.json`, **restart** `expo start`, and connect to
   `exp://<CURRENT-IP>:8081`.
2. **Not on the same network.** Put the phone on the exact same Wi‑Fi/hotspot as the PC.
3. **Windows Firewall blocking the "Public" profile.** Home/hotspot Wi‑Fi is often
   classified Public, where inbound is blocked. Allow Node + the backend port once
   (run PowerShell **as Administrator**):
   ```powershell
   New-NetFirewallRule -DisplayName "Expo Metro 8081" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8081
   New-NetFirewallRule -DisplayName "Massar API 8000"  -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8000
   ```
4. **Router/hotspot client isolation.** Some networks block device‑to‑device traffic.
   Use **tunnel mode** (routes the bundle over the internet, no LAN needed):
   ```powershell
   npx expo start --tunnel
   ```
   Note: with `--tunnel`, the bundle loads, but the app's API calls still go to
   `apiUrl` — so the backend must also be reachable from the phone (same network or a
   public URL).

Quick sanity check from the **phone's browser**: open `http://<YOUR-IP>:8081/status`
(should say `packager-status:running`) and `http://<YOUR-IP>:8000/api/health`
(should say `{"status":"ok"}`). If those fail, it's network/firewall, not the app.

### Editor shows a `baseUrl` "deprecated" note in `tsconfig.json`

Cosmetic only — not a build error. `tsc --noEmit` passes and the app bundles. We removed
`baseUrl` (Metro + TS resolve the `@/*` alias from `paths` alone), so current configs
shouldn't show it.

### After upgrading the Expo SDK, Metro fails with "Cannot find module 'babel-preset-expo'"

SDK 54 no longer auto-hoists a few packages. Install them explicitly:
`npx expo install @expo/vector-icons babel-preset-expo`.

---

## 7. Production builds (later)

Uses EAS Build (cloud) — no local Android Studio/Xcode required. An `eas.json`
with a `preview` profile that outputs an **APK** is already included.

```bash
npm install -g eas-cli      # or: npx eas-cli@latest
eas login                   # free Expo account
# Build an installable APK (cloud → download link when done):
eas build -p android --profile preview
# Production AAB for the Play Store:
eas build -p android --profile production
# iOS (needs an Apple Developer account; build runs on EAS's macOS):
eas build -p ios --profile preview
```

Before building, set `expo.extra.apiUrl` in `app.json` to a **backend reachable
from the phone** (a deployed HTTPS URL, or your LAN IP for `preview` testing) —
the APK can't reach `localhost`. The dev config allows cleartext HTTP
(`usesCleartextTraffic` / `NSAllowsArbitraryLoads`) for local testing; for an
HTTPS production backend you can remove those.

Local alternative (needs Android SDK installed): `npx expo run:android --variant release`
or `eas build -p android --profile preview --local`.

---

## Architecture notes

- **Auth:** `POST /api/mobile/login` (candidate) and `/api/mobile/admin/login`
  (school admin) return `{ access_token, session_verifier, user }`. The app stores
  the token + verifier in `expo-secure-store` and sends them on every request as
  `Authorization: Bearer`, `X-Session-Verifier`, and a stable `X-Device-Id`
  (`src/api/client.ts`). All other data calls reuse the **existing** `/api/...`
  routes — the backend deps accept the bearer token as a fallback to cookies.
- The backend's single-device / 3-device-limit policy applies to the app too,
  keyed on `X-Device-Id` (same as the web `__device_id`).
- **i18n:** `src/i18n/locales/{ar,fr}.json`. Add keys to **both** files.
- **Folders:** `app/` = Expo Router screens; `src/` = api, auth, components,
  theme, i18n, lib.
```
