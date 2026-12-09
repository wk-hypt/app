# Park Lah!

Park Lah! is a campus parking app for Tunku Abdul Rahman University of Management and Technology (TARUMT). Students find a zone, register a parking session, apply for a pass, top up a wallet, and pay penalties. Staff manage zones and reserved slots, approve passes, issue penalties, send broadcast notices, and review an audit log.

The app is built with Expo (SDK 58), Expo Router, and React Native. Data lives in Supabase.

## Get started

1. Install dependencies.

   ```bash
   npm install
   ```

2. Set the Supabase connection. The app reads these environment variables:

   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`

   EAS build profiles in `eas.json` already set them for cloud builds. For a local run, put the same names in a `.env` file at the project root.

3. Start the app.

   ```bash
   npx expo start
   ```

   From the terminal you can open Expo Go, an Android emulator, an iOS simulator, or the web build (`npm run web`).

Other commands:

| Command | What it does |
| --- | --- |
| `npm run android` | Build and run the Android app |
| `npm run ios` | Build and run the iOS app |
| `npm run web` | Start the web version |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Type-check the project |

## How a request moves through the code

A screen in `src/app` draws the page. It calls a controller in `src/controllers` for the action (sign in, apply for a pass, issue a penalty). The controller checks rules in `src/rules`, then reads and writes rows through `src/services/api.ts`. That service talks to Supabase using the client in `lib/supabase.ts`. Shapes of those rows live in `src/models`. Request and response field lists live in `src/dto`.

Routes are role-gated. `src/app/_layout.tsx` only shows the login screen when nobody is signed in, the student tabs for a student, and the staff tabs for a staff member.

## Root files

| File | Purpose |
| --- | --- |
| `package.json` | App name, scripts, and the libraries the project depends on |
| `package-lock.json` | Locked versions of those libraries so installs stay the same |
| `app.json` | Expo config: app name Park Lah!, icons, splash screen, camera and biometric permissions, and plugins |
| `eas.json` | EAS Build profiles (`development` and `preview`) and the Supabase env vars used in those builds |
| `tsconfig.json` | TypeScript settings. `@/*` maps to `src/*` and `@/assets/*` maps to `assets/*` |
| `eslint.config.js` | ESLint setup using the Expo flat config |
| `metro.config.js` | Metro bundler config. Points `bcryptjs` at its browser build and replaces Node `crypto` with `src/shims/crypto.js` |
| `expo-env.d.ts` | Generated Expo TypeScript references. Do not edit |
| `AGENTS.md` | Notes for coding agents working in this Expo project |
| `.gitignore` | Files Git should ignore, such as `node_modules` and local env files |

## `lib/`

Supabase client and photo uploads. These sit outside `src` because both screens and the API service import them.

| File | Purpose |
| --- | --- |
| `lib/supabase.ts` | Creates the Supabase client from `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` |
| `lib/storage.ts` | Uploads and deletes road-tax photos and zone photos in Supabase Storage buckets `road_tax` and `zone_photos` |

## `src/app/`

Expo Router screens. Every file here is a route. `_layout.tsx` files define the navigator for that folder.

| File | Purpose |
| --- | --- |
| `src/app/_layout.tsx` | Root layout. Wraps the app in the auth provider and toast host, and guards login, student, and staff routes by role |
| `src/app/index.tsx` | Entry redirect. Sends a guest to login, a student to Home, and staff to the dashboard |
| `src/app/login.tsx` | Login route. Shows the auth form and offers fingerprint registration after a successful sign-in |
| `src/app/(student)/_layout.tsx` | Student tab bar: Home, Maps, Wallet, Pass, and Account. A red dot on Wallet means an unpaid penalty |
| `src/app/(student)/home.tsx` | Student home. Shows the current pass, open parking session, campus zones, and shortcuts |
| `src/app/(student)/maps.tsx` | Campus map on iOS and Android. Lists zones, occupancy colour, and opens the park screen |
| `src/app/(student)/maps.web.tsx` | Same map flow for the web build, without the native map view |
| `src/app/(student)/wallet.tsx` | Student wallet. Shows balance, top-up, unpaid penalties, and opens pay and transaction history |
| `src/app/(student)/pass.tsx` | Student pass list. Opens apply-pass and pass detail |
| `src/app/(student)/account.tsx` | Student profile, password, programme, registered vehicles, and parking history |
| `src/app/(staff)/_layout.tsx` | Staff tab bar: Dashboard, Slot, Approvals, Penalty, and Profile. Approvals shows a pending-count badge |
| `src/app/(staff)/dashboard.tsx` | Staff home. Live occupancy, recent activity, student lookup, and links to broadcasts and the audit log |
| `src/app/(staff)/slot.tsx` | Zone list. Create a zone and open a zone to edit slots, status, and holds |
| `src/app/(staff)/approvals.tsx` | Pending pass applications. Opens one application for approve or reject |
| `src/app/(staff)/penalty.tsx` | Issue a penalty, pick a violation, and show the notice QR. Opens the penalty list |
| `src/app/(staff)/profile.tsx` | Staff profile, department, on-duty switch, and the audit log |

## `src/screens/`

Full-page views opened from a tab route. They are not routes themselves. The route file in `src/app` decides when to show them.

| File | Purpose |
| --- | --- |
| `src/screens/park.tsx` | Register a parking session, see the running fee, and exit or cancel |
| `src/screens/apply-pass.tsx` | Apply for a Monthly, Yearly, or Semester pass on a registered vehicle |
| `src/screens/pass-detail.tsx` | One pass: dates, status, plate, and cancel or delete |
| `src/screens/pay.tsx` | Scan a penalty QR (or type the code) and pay it from the wallet, with fingerprint confirm on Android |
| `src/screens/transactions.tsx` | Wallet history: top-ups, pass fees, parking fees, and penalty fines |
| `src/screens/zone.tsx` | One parking zone for staff: name, capacity, status, photo, occupancy, and date holds |
| `src/screens/approval.tsx` | One pending pass. Staff approve or reject it and can leave feedback |
| `src/screens/penalties.tsx` | Staff list of issued penalties, with edit and delete for unpaid ones |
| `src/screens/broadcasts.tsx` | Staff notices. Create, edit, and delete broadcast alerts |
| `src/screens/audit.tsx` | Read-only list of staff audit log entries |

## `src/component/`

Shared UI used by more than one screen.

| File | Purpose |
| --- | --- |
| `src/component/Auth.tsx` | Sign-in, student sign-up, and password-reset form |
| `src/component/Scene.tsx` | Blue (student) and purple (staff) page backgrounds, empty-state art, and the pill button |
| `src/component/ScreenHeader.tsx` | Back button plus title and subtitle |
| `src/component/DbPicker.tsx` | Dropdown that picks one value from a list (programme, colour, department, violation) |
| `src/component/ThemedDatePicker.tsx` | Date field styled for student and staff forms |
| `src/component/Toast.tsx` | Short success, error, and info messages. `showToast` sends one; `ToastHost` draws it |

## `src/context/`

| File | Purpose |
| --- | --- |
| `src/context/AuthContext.tsx` | Remembers who is signed in and whether they are a student or staff. `useAuth()` reads that session |

## `src/controllers/`

Business actions. Screens call these instead of talking to Supabase directly.

| File | Purpose |
| --- | --- |
| `src/controllers/AuthController.ts` | Student and staff login, student sign-up, and the email reset code flow |
| `src/controllers/student/home.ts` | Builds the student home dashboard: current pass, vehicles, wallet, and alerts |
| `src/controllers/student/account.ts` | Update a student profile and confirm sign-out |
| `src/controllers/student/map.ts` | Load every zone with slots left after holds |
| `src/controllers/student/parking.ts` | Wallet top-up, start and end a parking session, parking fees, and paying a penalty |
| `src/controllers/student/pass.ts` | Apply for a pass, register or edit a vehicle, cancel a pass, and campus or VIP quota checks |
| `src/controllers/staff/dashboard.ts` | Staff dashboard numbers and the recent-activity list |
| `src/controllers/staff/account.ts` | Update a staff profile, on-duty flag, profile metrics, and remove a student |
| `src/controllers/staff/zone.ts` | Create, edit, and delete zones, change occupancy, and hold slots for a date range |
| `src/controllers/staff/pass.ts` | List pending pass applications and approve, reject, or remove one |
| `src/controllers/staff/penalty.ts` | Issue a penalty and edit or remove an unpaid one |
| `src/controllers/staff/broadcast.ts` | List, send, edit, and delete broadcast alerts |
| `src/controllers/staff/access.ts` | Confirm the caller is staff, and write a row to the audit log |

## `src/models/`

TypeScript shapes of the Supabase tables, plus a few helpers that belong with that data.

| File | Purpose |
| --- | --- |
| `src/models/user.ts` | `Student`, `Staff`, and the shared `AuthUser` type. Role is `student` or `staff` |
| `src/models/vehicles.ts` | A student's car: plate, model, colour, and road-tax photo URL |
| `src/models/parking_zones.ts` | A parking zone, campus map centre, occupancy colour (green, yellow, red), and zone photo fallback |
| `src/models/zone_holds.ts` | Slots held in a zone between two dates (an event or reserved block) |
| `src/models/parking_passes.ts` | A parking pass. Types are Monthly, Yearly, and Semester. Status runs from Pending to Approved & Active, Rejected, Expired, or Cancelled |
| `src/models/parking_logs.ts` | One parking session: zone, vehicle, parked time, exit time, fee, and status `parked` or `exited` |
| `src/models/wallets.ts` | A student's wallet balance |
| `src/models/transactions.ts` | A wallet movement. Types are top-up, pass fee, penalty fine, and parking |
| `src/models/penalties.ts` | A fine: plate, reason, amount, QR hash, issuing staff, and paid or unpaid |
| `src/models/broadcast_alerts.ts` | A staff notice with title, message, and who sent it |
| `src/models/audit_logs.ts` | A staff action record: who, what action, which record, and the details |

## `src/dto/`

Data transfer objects. `requests` is the shape sent when creating or updating a row. `responce` is the shape read back from Supabase (the folder name is spelled that way in the project). Each pair matches one table.

| Request | Response | Purpose |
| --- | --- | --- |
| `src/dto/requests/students.ts` | `src/dto/responce/students.ts` | Student id, name, email, programme, and password |
| `src/dto/requests/staff.ts` | `src/dto/responce/staff.ts` | Staff id, name, email, department, and password |
| `src/dto/requests/vehicles.ts` | `src/dto/responce/vehicles.ts` | Vehicle fields written for a student |
| `src/dto/requests/parking_zones.ts` | `src/dto/responce/parking_zones.ts` | Zone name, capacity, location, status, and photo |
| `src/dto/requests/parking_passes.ts` | `src/dto/responce/parking_passes.ts` | Pass type, status, vehicle, and valid dates |
| `src/dto/requests/parking_logs.ts` | `src/dto/responce/parking_logs.ts` | A parking session being started or closed |
| `src/dto/requests/wallets.ts` | `src/dto/responce/wallets.ts` | Wallet owner and balance |
| `src/dto/requests/transactions.ts` | `src/dto/responce/transactions.ts` | A wallet charge or top-up, including which pass, penalty, or parking log it belongs to |
| `src/dto/requests/penalties.ts` | `src/dto/responce/penalties.ts` | A penalty being issued or updated |
| `src/dto/requests/broadcast_alerts.ts` | `src/dto/responce/broadcast_alerts.ts` | A broadcast title and message |
| `src/dto/requests/audit_logs.ts` | `src/dto/responce/audit_logs.ts` | An audit row: staff, action, target, and details |

## `src/rules/`

Numbers and checks that stay the same no matter which screen calls them.

| File | Purpose |
| --- | --- |
| `src/rules/parkingFees.ts` | Parking rates (with pass, without pass, after 24 and 48 hours), pass prices, campus pass cap (500), VIP student cap (20), and cancel-refund math |
| `src/rules/fields.ts` | Input limits and error text for plates, emails, passwords, and dates |
| `src/rules/choices.ts` | Fixed lists: TARUMT departments, programmes, and car colours |
| `src/rules/violations.ts` | Penalty types and their fines, from unregistered parking (RM 50) to a fire lane (RM 100) |
| `src/rules/penaltyNotice.ts` | Builds and reads the penalty QR text, and splits a stored reason into violation plus remarks |
| `src/rules/zoneHolds.ts` | Date math for held slots: which days a hold covers, how many slots stay free, and whether a day is closed |

## `src/services/`

| File | Purpose |
| --- | --- |
| `src/services/api.ts` | All Supabase reads and writes: students, staff, vehicles, zones, zone holds, passes, parking logs, wallets, transactions, penalties, broadcasts, and audit logs |
| `src/services/password.ts` | Hash a password with bcrypt and check a typed password against the stored hash |
| `src/services/biometric.ts` | Android fingerprint prompt used after login and before a wallet payment |

## `src/hooks/` and `src/theme/`

| File | Purpose |
| --- | --- |
| `src/hooks/useLiveRefresh.ts` | Re-runs a load function every 2 seconds while the screen is focused, so lists stay current |
| `src/theme/palette.ts` | Colour tokens. Students use blue (`studentTheme`). Staff use purple (`staffTheme`) |
| `src/theme/useLayout.ts` | Screen size helper: phone, tablet, and landscape gutters, icon size, and tab bar height |

## `src/shims/`

| File | Purpose |
| --- | --- |
| `src/shims/crypto.js` | Small stand-in for Node's `crypto.randomBytes`, backed by `expo-crypto`, so bcrypt can hash passwords in the app |

## `assets/`

Images shipped with the app.

| File | Purpose |
| --- | --- |
| `assets/images/logo_park.png` | App icon, splash image, favicon, and the logo on the student home screen |
| `assets/images/logo(horizontal).png` | Wide student logo on the login screen, and the fallback zone photo |
| `assets/images/logo(horizontal)_staff.png` | Wide staff logo on the login screen |
| `assets/images/car_image.png` | Car illustration on the student home and park screens |
| `assets/images/city_car.png` | Campus illustration on the student home screen |
| `assets/images/android-icon-foreground.png` | Android adaptive icon foreground |
| `assets/images/android-icon-background.png` | Android adaptive icon background |
| `assets/images/android-icon-monochrome.png` | Android themed (monochrome) icon |
| `assets/expo.icon/icon.json` | Icon Composer source for the Expo icon |

Other files under `assets/images/` (`react-logo.png`, `expo-logo.png`, `splash-icon.png`, `tabIcons/`, and similar) are leftover images from the Expo starter template. The screens above do not use them.
