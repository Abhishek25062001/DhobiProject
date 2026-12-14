# IndoDhobi mobile app

React Native (Expo) app for iOS and Android. It uses the same API as the website and imports the
business rules in `../shared` (pricing, order stages), so prices and statuses match the website and server.

## Run it

```bash
npm install
npm run ios       # builds and opens the iOS simulator (needs Xcode)
npm run android   # builds and opens an Android emulator (needs Android Studio)
```

The first run generates the native `ios/` and `android/` projects and compiles them, which takes several
minutes. Later runs are fast. These folders are generated from `app.json`; do not edit them by hand.
After the first build, `npm start` is enough to reload JavaScript changes.

## Run it on a real phone (Expo Go)

Install **Expo Go** on the phone and put the phone on the same Wi-Fi as this computer. Then, from the
project folder (`DhobiProject`), in two terminal tabs:

```bash
npm run mobile:test-backend   # disposable test API and media on this computer, reachable from the phone
npm run mobile:phone          # prints a QR code; scan it with the iPhone Camera app
```

The test backend uses an in-memory database with sample data and Razorpay test keys, so nothing booked
or paid from the phone is real. Its sample sign-in details are printed when it starts. To point the
phone at the live API instead, run `npm run mobile:phone -- --live` (orders placed there are real).

Phone sign-in by OTP and push notifications are not part of the Expo Go build; see "Not built yet".

## Configuration

Copy `.env.example` to `.env.local` to point the app at another API. With no file, the app talks to the
**live** API, so a sign-in or booking made from a development build is real.

## Testing bookings safely

Bookings from the app are real orders on whichever API it points at. To test without touching live data,
start the project's disposable API (in-memory database, seeded catalog, a test customer) from the repo root:

```bash
node server/scripts/browserAcceptance.mjs --isolated
```

Then start the app against it:

```bash
EXPO_PUBLIC_API_URL=http://127.0.0.1:5101/api EXPO_PUBLIC_MEDIA_URL=http://127.0.0.1:5174 npx expo start
```

The script prints the test customer's sign-in. Everything is discarded when it stops.

To test online payment, add `--razorpay-test` to the first command. It only accepts Razorpay **test** keys
from `server/.env`. In Razorpay's form choose Netbanking, any bank, then "Success" on the demo bank page.
Use a realistic mobile number; Razorpay rejects obvious fakes such as 9876543210.

## Layout

| Path | Contents |
| --- | --- |
| `src/app/(tabs)/` | Tab screens: `index` (Home), `book`, `orders`, `account`. |
| `src/app/checkout.tsx` | Basket review, care preferences, address, slots, coupon, bill, place order. |
| `src/app/order/[id].tsx` | Order tracking, pickup/delivery code, bill, pay now, cancel. |
| `src/app/pay/[id].tsx`, `src/lib/razorpay-page.ts` | Razorpay Standard Checkout in redirect mode inside a web view. Razorpay returns to the API's `/orders/payment-return` page, which hands the result to the app; the API then verifies the signature. |
| `src/app/addresses.tsx`, `src/app/register.tsx` | Saved addresses and account creation. |
| `src/app/profile.tsx` | Edit name and email; delete account (calls `DELETE /api/auth/account`). |
| `src/app/notifications.tsx` | Notifications inbox with read state. |
| `src/lib/invoice.ts` | Tax invoice built from the values saved on the order; opened in the system print/share sheet. |
| `src/components/` | Shared UI: text, buttons, chips, stepper, fields, address form, logo, managed images, tab bar. |
| `src/constants/theme.ts` | Colours, fonts, spacing mirrored from the website. |
| `src/context/auth.tsx` | Sign-in state. |
| `src/context/basket.tsx` | Basket, saved on the device and synced with the customer's saved bag on the server. |
| `src/hooks/queries.ts` | Data hooks for config, catalog, content, areas, slots, coverage and orders. |
| `src/lib/api.ts` | API client. Sends the session as a Bearer token; retries reads only. |
| `src/lib/session.ts` | Session token storage in the device keychain / keystore. |
| `src/lib/schedule.ts` | Pickup and delivery date rules (India time, minimum turnaround). |
| `src/lib/shared.ts` | Re-exports of the logic in `../shared`. |

## Checks

```bash
npm run typecheck
npm run lint
npx expo-doctor
npm test
```

`npm test` runs the tests in `tests/` with Node's own test runner (Node 22.18 or newer). They cover the
app's rules that have no screen attached: which action a rider is offered, when a doorstep code is shown,
booking dates and turnaround, and the invoice. The project's `npm test` at the repository root runs them too.

## Riders

A rider signs in on the same sign-in screen (email and password) and is taken to the rider side of
the app instead of the customer tabs. Admins are told to use the website.

- **Tasks** (`src/app/rider/index.tsx`): the pickups and deliveries assigned to this rider, grouped as
  on the website's rider dashboard, with search, counts and the cash the rider is carrying.
- **Task** (`src/app/rider-task/[id].tsx`): customer, address, call and directions, then the one action
  the server will accept right now: accept the task, verify the pickup (customer's code, bag tag,
  garment count, notes, photos) or verify the delivery (customer's code, and cash or company UPI QR
  for pay-on-delivery orders).
- The rules for which action is offered are in `src/lib/rider.ts` and follow the API's checks, so a
  button is never shown that the server would refuse. The rider never sees the doorstep codes.

To try it, sign in with the sample rider account that the test backend creates (its details are in
the seeder log). A rider only sees orders the hub has assigned to them, so assign one from the
website's admin screen first. Inspection photos need image storage, which the test backend does not have.

## Motion and touch feedback

Shared pieces live in `src/components/motion.tsx` (press springs, rise-in entrances, shimmer loaders,
rolling numbers, the pulse and the confirmation tick) and `src/lib/haptics.ts`. Screens use those
instead of defining their own animation, so the app moves the same way everywhere. Reanimated follows
the phone's Reduce Motion setting.

## Store builds (not done yet)

`eas.json` holds three build profiles for Expo's build service: `development` (a debug build that
replaces Expo Go and is needed for phone OTP sign-in and push notifications), `preview` (an installable
test build; an APK on Android) and `production` (the store build, with automatic build numbers).

Before the first build:

1. Create the Apple Developer and Google Play Console accounts, and confirm the app ID
   `com.indodhobi.app` in `app.json` (it cannot be changed after the first store upload).
2. `npm install -g eas-cli`, then `eas login` and `eas init` in this folder to link the project.
3. For the `development` profile, first run `npx expo install expo-dev-client`.
4. Set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_MEDIA_URL` for each profile if the build should not use
   the live defaults in `src/lib/config.ts`.

Then `eas build --profile preview --platform android` (or `ios`) produces a build to install on a phone.

## Where the app differs from the website

- Wording on Book and Checkout is written in the app. Home, the rate card, service areas, privacy,
  terms, order stage names and assurance strips come from the admin-managed content.
- A garment's service and finish are chosen in a sheet instead of inline chips.
- The app has account deletion; the website does not.

## Not built yet

Mobile OTP sign-in (needs the Firebase iOS/Android config files and a native build), push notifications
(need a native build and push credentials), and the rider screens.
