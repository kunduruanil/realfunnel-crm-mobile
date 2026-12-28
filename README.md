# RealFunnel CRM — Frontline Sales mobile app

React Native app (Expo) for RealFunnel sales reps. It talks to the FastAPI backend in
[realfunnel-crm-api](https://github.com/kunduruanil/realfunnel-crm-api) (the **Mobile CRM API on port 8000**) and follows
the Mobile CRM Figma design.

| Sign in | Home | Inbox search | Lead Intel | Call outcome | Units (apartments) | Book visit | Visit detail |
|---|---|---|---|---|---|---|---|
| ![](docs/screenshots/01-login.jpg) | ![](docs/screenshots/04-home.jpg) | ![](docs/screenshots/06-inbox-search.jpg) | ![](docs/screenshots/07-lead-dossier.jpg) | ![](docs/screenshots/11-outcome-visit.jpg) | ![](docs/screenshots/21-units-apartments.jpg) | ![](docs/screenshots/30-book-visit.jpg) | ![](docs/screenshots/31-visit-detail.jpg) |

All 36 screenshots are in [`docs/screenshots/`](docs/screenshots). They come from a test run against the real API.

---

## What the app does

- **Sign in** with phone + OTP (dev OTP is `123456`), then **choose a venture**.
- **Home**: pipeline counts, unit availability, alerts, quick actions.
- **Inbox**: leads by section; **search** by name, phone or notes; filter by source and stage; **add lead**.
- **Lead Intel**: dossier, WhatsApp transcript, **call history**; **edit lead** (Plot / Apartment / Villa, BHK, target unit, stage, DND).
- **Call**: records the start, opens your phone dialer, **End call**, then **Call outcome** (updates the lead).
- **Loan & CIBIL check** for a plot, an apartment or a villa, Razorpay payment link; **send brochure**. Messages open in the rep's WhatsApp (brochures also email or SMS); the rep taps send and confirms.
- **Units**: plots, apartments (towers, floors, BHK) and villas (land and built-up area, BHK), **unit detail**, **token hold**, receipt, mark paid, unit sold once the token is paid.
- **Visits**: book with a **pickup in the builder's cab** (pickup place and time, drop, **driver & cab**), visit steps,
  **share status on WhatsApp** (opens the buyer's chat on the rep's phone; the rep taps send), change/remove pickup, no-show, cancel.
- **Studio** (AI video renders), **Alerts**, **Profile** (settings, switch venture, log out).

---

## Step-by-step: run it on your own phone

You need about 30 minutes the first time. Do the steps in order.

### Step 1 · Install the tools (once)

| Tool | Why | Get it |
|---|---|---|
| **Node.js 20 or newer (LTS)** | Runs the app's developer tools | https://nodejs.org → download the **LTS** installer → Next, Next, Finish |
| **Git** | Downloads the code from GitHub | https://git-scm.com/downloads |
| **VS Code** | To read and change the code | https://code.visualstudio.com |
| **Expo Go** on your phone | Opens the app without building it | Play Store / App Store → search **Expo Go** |

Check that Node works. Open a terminal (Windows: **PowerShell**; Mac: **Terminal**) and type:

```bash
node -v     # should print v20 or higher
npm -v
git --version
```

### Step 2 · Decide which backend the app talks to

The app needs the API running somewhere. Pick **one**:

- **A. Shared dev server on AWS (easiest, nothing to install)**: `https://mobileapi.realfunnel.org`.
  Its firewall only lets in listed IP addresses, so ask whoever manages AWS to add your phone's public IP
  (search "what is my IP" on your phone) to the security group for port 8000. Mobile data changes IPs often, so Wi-Fi works best.
- **B. The API on your own laptop**: no firewall request needed. Do **Step 3**, then skip to Step 4.

### Step 3 · (Option B only) Run the API on your laptop

You need **Python 3.11+** (https://www.python.org/downloads, tick "Add Python to PATH" on Windows) and
**PostgreSQL 16** (Windows: https://www.postgresql.org/download/windows; Mac: https://postgresapp.com).

1. Create the database (once). Open **psql** (Windows: "SQL Shell (psql)" from the Start menu; Mac: Postgres.app → open psql) and run:

   ```sql
   CREATE ROLE crm LOGIN PASSWORD 'crm' CREATEDB;
   CREATE DATABASE realfunnel_crm OWNER crm;
   ```

2. Get the API code and start it:

   ```bash
   git clone https://github.com/kunduruanil/realfunnel-crm-api.git
   cd realfunnel-crm-api
   python -m venv venv
   # Windows:  venv\Scripts\activate        Mac:  source venv/bin/activate
   pip install -r requirements.txt
   cp .env.example .env                       # Windows PowerShell: copy .env.example .env
   alembic upgrade head                       # creates the tables
   python -m app.seed                         # demo data: 2 ventures, plots, flats, leads, visits
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```

   `--host 0.0.0.0` matters: without it your phone can't reach the laptop.

3. Check it: open http://localhost:8000/docs in your laptop browser. You should see the API pages.

4. Find your laptop's IP address on your Wi-Fi:
   - Windows: run `ipconfig` and look for **IPv4 Address**, e.g. `192.168.1.25`
   - Mac: run `ipconfig getifaddr en0`

   Your API address for the phone is then `http://192.168.1.25:8000` (with your IP).
   The phone and laptop must be on the **same Wi-Fi**. On Windows, click **Allow** if a firewall box pops up for Python.

### Step 4 · Get the app code

```bash
git clone https://github.com/kunduruanil/realfunnel-crm-mobile.git
cd realfunnel-crm-mobile
npm install                                  # takes a few minutes the first time
cp .env.example .env                         # Windows PowerShell: copy .env.example .env
```

Open `.env` in VS Code and set the API address from Step 2 or 3:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.25:8000     # Option B: your laptop's IP
# EXPO_PUBLIC_API_URL=https://mobileapi.realfunnel.org   # Option A: shared dev server
```

(You can also change it later inside the app: **Sign in → Server → tap to change**.)

### Step 5 · Start the app

```bash
npx expo start
```

A **QR code** appears in the terminal.

- **Android**: open **Expo Go** → **Scan QR code**.
- **iPhone**: open the normal **Camera** app, point it at the QR code, and tap the banner.

The first load takes about a minute. Then sign in:

- Phone: `+919876500000` (demo sales rep)
- OTP: `123456` (dev mode fills it in for you)
- Choose **Green Valley Venture** (plots), **Lakeview Heights** (apartments) or **Palm Meadows Villas** (villas).

### Step 6 · Make a change and see it live

Open `src/app/(tabs)/home.tsx` in VS Code, change the text `Quick actions` to `Shortcuts`, and save.
The phone updates within a second. Every file you save reloads like this.

---

## Other ways to run it

| Command | What it does |
|---|---|
| `npx expo start` | Dev server + QR code for Expo Go |
| `npx expo start --web` (or press `w`) | Opens the app in your laptop browser. Set the server to `http://localhost:8000` |
| `npx expo start --tunnel` | Use when the phone can't reach the laptop (office Wi-Fi blocks devices). Slower |
| `npx expo start -c` | Same as start, but clears the cache. Use after changing `.env` |
| `npm run android` | Opens in an Android emulator (needs Android Studio) |
| `npm run typecheck` / `npm run lint` | Checks the code for mistakes |

---

## Something's wrong?

| You see | Do this |
|---|---|
| "Can't reach the server at http://…" | API not running, wrong address, or phone on another Wi-Fi. Open the same address + `/docs` in your **phone's browser**: if it doesn't load, the app can't either. On the shared server, ask for your IP to be allowed. |
| Address shows `localhost` on the phone | `localhost` on a phone means the phone itself. Use the laptop's IP (Step 3.4). |
| Expo Go says the project needs a newer/older SDK | Update Expo Go from the store. This app uses **Expo SDK 58**. |
| QR code opens but stays white / errors | Press `r` in the terminal to reload, or stop with `Ctrl+C` and run `npx expo start -c`. |
| "Invalid or expired OTP" | Request a new OTP (each code works once). On your own API, check `DEV_OTP_ENABLED=true` in its `.env`. |
| Login works but lists are empty | Run `python -m app.seed` in the API folder (demo data), then pull down to refresh in the app. |
| Changed `.env` but nothing changed | Stop (`Ctrl+C`) and run `npx expo start -c`. |

---

## How the code is organised

```
src/
  app/                     every file here is a screen (Expo Router: file name = route)
    _layout.tsx            fonts, login check, navigation
    login.tsx, otp.tsx, venture.tsx
    (tabs)/                bottom tabs: home, inbox, units, visits, studio
    lead/new.tsx           add lead
    lead/[id]/index.tsx    Lead Intel  (/lead/7)
    lead/[id]/edit.tsx     edit lead   (/lead/7/edit)
    lead/[id]/call.tsx     call screen
    lead/[id]/loan.tsx     loan & CIBIL check
    lead/[id]/brochure.tsx send documents
    call/[id]/outcome.tsx  call outcome
    unit/[id]/index.tsx    unit detail;  unit/[id]/hold.tsx  token hold
    hold/[id].tsx          hold confirmed, receipt; the unit is sold once the token is paid
    visit/new.tsx          book a visit;  visit/[id].tsx  visit detail
    alerts.tsx, profile.tsx
  components/ui.tsx        building blocks: Header, Card, Button, Chip, Field, Steps, Sheet…
  components/*.tsx         lead row, visit card, unit/lead/fleet pickers
  lib/api.ts               calls the FastAPI backend (adds the login token, turns errors into messages)
  lib/auth.tsx             login session (token saved securely on the phone)
  lib/theme.ts             colours and fonts from Figma
  lib/format.ts            ₹ lakh/crore, dates, labels
  lib/types.ts             shapes of the API responses
```

Data loading uses **TanStack Query** (`useQuery` to read, `useMutation` or `api()` to write). After a write, the screen
calls `invalidateQueries` so lists refresh.

**Add a screen:** create `src/app/something.tsx` exporting a component, then open it with `router.push('/something')`.

---

## Secrets

The app holds no secrets. Everything in `EXPO_PUBLIC_*` (and in `eas.json` → `build.*.env`) is built into the app
and readable by anyone who installs it, so put only public values there, like the API address. Users sign in with an
OTP and the API token is kept in `expo-secure-store`. API keys (MSG91, Razorpay, Gemini) stay on the server, in AWS
Secrets Manager (`realfunnel-crm-api` → `docs/secrets.md`). Signing keys and store credentials are managed by EAS
(`eas credentials`); never commit `.jks`, `.keystore`, `.p8`, `.p12` or `.mobileprovision` files. The **Secret
scan** GitHub Action (gitleaks) fails any push that adds a secret.

## Deploy: install the app without Expo Go

Builds run in Expo's cloud (EAS Build), so you don't need Android Studio or Xcode. Settings are in `eas.json`
(build profiles) and `app.json` (app name, IDs, icons).

| Profile | Gives you | Server it uses |
|---|---|---|
| `preview` | Android **.apk** you share by link (internal testers) | `EXPO_PUBLIC_API_URL` in `eas.json` (EC2 dev server) |
| `production` | Play Store **.aab** / App Store build | same; change it to your HTTPS address before a store release |

`.env` is not used by cloud builds: it is in `.gitignore`, so the build never sees it. Set the server address in `eas.json` → `build.base.env`.

### One-time setup

```bash
npm install -g eas-cli        # Expo's build tool
eas login                     # make a free account at https://expo.dev/signup first
eas init                      # links this folder to a project on expo.dev (adds projectId to app.json; commit it)
```

### Android APK for your team (start here)

```bash
eas build -p android --profile preview
```

- First time: answer **Yes** to "Generate a new Android Keystore". Expo stores it safely; keep using the same one.
- About 10–20 minutes later you get a link and QR code (also under expo.dev → your project → Builds).
- Open the link on an Android phone → download → install (allow "Install unknown apps" for your browser once).
- Send the same link to the sales team.

### Phone notifications (Android, one-time)

The app asks for notification permission after login and shows alerts (new leads, visits, holds) as phone
notifications. Android delivers pushes through Google's Firebase, so set this up once:

1. **Firebase project.** Open console.firebase.google.com → **Add project** (any name, e.g. `RealFunnel CRM`).
2. **Add the Android app.** Project overview → **Add app** → Android. Package name: `com.realfunnel.crm`.
   Download **google-services.json** and put it in this folder (it is git-ignored).
3. **Give EAS the file for cloud builds:**
   ```bash
   eas env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --environment preview --environment production --visibility secret
   ```
4. **Let Expo send pushes.** Firebase → Project settings → **Service accounts** → **Generate new private key**
   (a JSON file; keep it private, never commit it). Then run `eas credentials` → Android → production →
   Google Service Account → *Set up a Google Service Account Key for Push Notifications (FCM V1)* → upload that file.
5. **Rebuild the APK** (next section). A new native module was added, so an over-the-air update is not enough.

Without steps 1 to 4 the app still works: it can be allowed to notify, but no pushes arrive, and alerts stay on the
Alerts screen. Pushes do not work in Expo Go on Android; test them on the APK.

### iPhone

Apple doesn't allow sideloading like Android does. You need an **Apple Developer account** (USD 99/year), then either:

- **TestFlight** (easiest for a team): `eas build -p ios --profile production`, then `eas submit -p ios`. Invite testers in App Store Connect → TestFlight.
- **Ad hoc**: register each iPhone with `eas device:create`, then run `eas build -p ios --profile preview`.

### Publish on the stores

1. **Use HTTPS on the API first** (domain + Nginx + Let's Encrypt on EC2). Then remove the plain-http allowances: in `app.json`, remove the
   `expo-build-properties` `usesCleartextTraffic` entry and `NSAllowsArbitraryLoads`. Set the https address in `eas.json`, and set `DEV_OTP_ENABLED=false` on the server.
2. **Google Play**: Play Console account (USD 25 one-time) → create the app → `eas build -p android --profile production` (.aab) → `eas submit -p android`.
   You need a privacy policy URL and the Data safety form (the app handles phone numbers and leads).
3. **App Store**: `eas build -p ios --profile production` → `eas submit -p ios` → fill in the listing in App Store Connect → submit for review.

The app ID is `com.realfunnel.crm` (Android `package`, iOS `bundleIdentifier` in `app.json`). It can't change after the first
store upload, so change it now if you want a different one.

### Ship JavaScript fixes without a new build (optional)

Screen and logic changes can be pushed straight to installed apps with EAS Update: run `npx expo install expo-updates` and
`eas update:configure` once, make a new build, then `eas update --branch preview -m "Fix inbox search"` after each change.
New native libraries or `app.json` changes still need a new build.



