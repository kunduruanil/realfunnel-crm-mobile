This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## This project

RealFunnel Frontline Sales app. Backend: `kunduruanil/realfunnel-crm-api`, Mobile CRM API on port 8000 (`/docs` lists every endpoint).

- Login: the API finds the rep's company (organization database) from the phone number. A number in several companies gets a 409 with `organizations`; `login.tsx` shows "Which company?" and sends the choice as `X-Org` on `/auth/otp/request` and `/auth/otp/verify` (`otp.tsx`). The token then carries the company.
- Phone notifications: `src/lib/push.ts` (Android channel `alerts`, permission, Expo push token -> `PUT /profile/push-token`) and `src/lib/usePush.ts` (register after login, open the lead on tap; `usePush.web.ts` is a no-op). Firebase config comes from `app.config.js` (`GOOGLE_SERVICES_JSON` on EAS, else `./google-services.json`).
- Sending to a buyer: `useSend()` in `src/components/SendSheet.tsx` calls `compose()` in `src/lib/compose.ts`. WhatsApp opens the `wa.me` link; email uses `expo-mail-composer` (mail-app picker on Android); SMS uses `expo-sms`. If neither works, it falls back to the link, then to the system share sheet. iPhone reports "sent"/"cancelled", so the "Did you send it?" sheet only appears when the result is unknown (always on Android).
- Marketing Studio: finished videos and uploads come with a permanent link (`url`/`share_url`, `/public/studio/<token>`, kept in the organization's S3). `src/lib/media.ts` plays them in the in-app browser (`expo-web-browser`) and shares the link via the system Share menu. The "Finish next format (demo)" button shows only for `simulated` jobs.
- Visits: the rep stays in control. `RescheduleSheet` moves or rebooks a visit (`PUT /visits/{id}/schedule`); the visit screen records the buyer's confirmation (reminder via `GET /reminder`, `POST/DELETE /confirm`), undoes the last step (`POST /undo`), and lets the driver or cab change until the buyer arrives (`can_edit_pickup`). Trip steps open at `starts_from`; earlier, the app offers "Move to now". `attention` flags (`src/lib/visits.ts`) show as chips on the list and the visit.
- All network calls go through `api()` in `src/lib/api.ts`; response shapes live in `src/lib/types.ts`. Check field names against the API's `/docs` before using them.
- Build screens from `src/components/ui.tsx` (Header, Screen, Card, Button, Field, Chip, Steps, Sheet). Colours and fonts come from `src/lib/theme.ts` (taken from the Figma file); don't hardcode new colours.
- Reads use TanStack Query `useQuery`; after a write, `invalidateQueries` for the lists it changes.
- Units: `/plots` serves plots, apartments and villas (`kind`; helpers in `src/lib/units.ts`). Visits: pickup uses the builder's own drivers and cabs (`/visits/fleet`).
- Don't call `setState` inside `useEffect` to copy loaded data into a form (lint rule `react-hooks/set-state-in-effect`); set it during render once the data arrives, or when a sheet opens.
- Before committing: `npx tsc --noEmit` and `npx expo lint` must pass.
