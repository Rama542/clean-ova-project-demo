# Cleanova — On-Demand Doorstep Car Wash

| Folder | Stack | What it is |
|---|---|---|
| `backend/` | Node.js 22+ · Express 5 · MySQL 8 (`mysql2`, no ORM) | Slim REST API: 5 route files |
| `customer-app/` | React Native · Expo SDK 58 · NativeWind | Customer booking app |
| `staff-app/` | React Native · Expo SDK 58 · NativeWind | Partner/field-staff app |
| `admin-web/` | React 19 · Vite · Tailwind v4 · Lucide | Dispatch / pricing / staff admin |
| `flutter-companion/` | Flutter 3 · Dio · flutter_secure_storage · Pinput | Optional Flutter staff app on the same API |

**Sign-in everywhere is plain Google Sign-In.** Each app gets a Google ID token, and the backend verifies it with `google-auth-library` and issues its own JWT with a role:
- **customer**: any Google account. A mobile number is asked for once, after the first sign-in.
- **staff**: the Google email must already be in the `staff` table (an admin adds it) and the account must be `active`.
- **admin**: the Google email must be listed in `ADMIN_EMAILS`.

## Booking lifecycle

```
Customer: Google login → phone → pincode → car + wash → date/slot → Razorpay → ✅ Booking + 4-digit start OTP
Admin:    Dispatch board → Assign staff (MySQL row lock, 409 on double-booking)
Staff:    Job list → Navigate (Google Maps) → enter customer's OTP → 4 before photos → wash → 4 after photos → Complete
Customer: push notification + before/after photos in "My bookings"
```

## 1. Google Cloud setup (one-time, about 10 min)

In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), configure the OAuth consent screen, then create these OAuth client IDs:
1. **Web application**: add `http://localhost:5173` under *Authorized JavaScript origins*. Use this ID for the admin web, and as the `webClientId` / `serverClientId` in the mobile apps (that's what makes Google return an `idToken`).
2. **Android**: one client each for package `com.cleanova.customer` and `com.cleanova.staff`, with the SHA-1 of your signing key (`eas credentials`, or `cd android && ./gradlew signingReport` after prebuild).
3. **iOS** (optional): bundle IDs `com.cleanova.customer` / `com.cleanova.staff`. Put the reversed client ID in `app.json` → `iosUrlScheme`.

Put **all** of these client IDs, comma-separated, in `backend/.env` → `GOOGLE_CLIENT_IDS`.

## 2. Backend

```bash
cd backend
cp .env.example .env          # fill DB_PASSWORD, JWT_SECRET, GOOGLE_CLIENT_IDS, ADMIN_EMAILS
mysql -u root -p < database/schema.sql
npm install
npm run dev                   # http://localhost:5000/api/health
```

Development defaults, so you can run the full flow with no third-party accounts except Google:
- `PAYMENT_MOCK=true` skips Razorpay. The app goes straight from "Pay" to the success screen. **Set it to false with real test keys before launch.** It is ignored when `NODE_ENV=production`.
- R2 left blank: photos are saved to `backend/uploads/` and served at `/uploads`. Only URLs are stored in MySQL, never base64.
- `FIREBASE_SERVICE_ACCOUNT_PATH` left blank: push notifications are logged to the console instead of sent.

## 3. Admin web

```bash
cd admin-web
cp .env.example .env          # VITE_API_URL, VITE_GOOGLE_CLIENT_ID (Web client)
npm install && npm run dev    # http://localhost:5173
```
**Add at least one staff member first.** Slot capacity equals the number of active staff, so with 0 staff there are no slots to book.

## 4. Mobile apps (customer-app and staff-app)

Google Sign-In and Razorpay are native modules, so the apps need a **development build** (Expo Go won't work):

```bash
cd customer-app               # same steps for staff-app
cp .env.example .env          # EXPO_PUBLIC_API_URL = http://<your-LAN-IP>:5000, Google client IDs
npm install
npx expo run:android          # or: npx eas-cli@latest build --profile development
```
- For push notifications on Android, put Firebase's `google-services.json` in `customer-app/` and add `"googleServicesFile": "./google-services.json"` under `android` in `app.json`.
- If Android Studio or Xcode isn't installed locally, build in the cloud with EAS.

## 5. Flutter companion (optional)

```bash
cd flutter-companion
flutter create . --org com.cleanova --platforms android,ios   # generates platform folders once
flutter pub get
flutter run --dart-define=API_URL=http://<LAN-IP>:5000 --dart-define=GOOGLE_SERVER_CLIENT_ID=<web-client-id>
```

## API reference

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/auth/google` | — | `{ id_token, role }` → `{ token, user }` |
| GET/PATCH | `/api/auth/me`, `/api/auth/profile` | customer | profile and phone |
| POST | `/api/auth/fcm-token` | customer | register device for push |
| POST | `/api/check-pincode` | — | `{ pincode }` |
| GET | `/api/get-pricing?car_type=` | — | full matrix if `car_type` omitted |
| POST | `/api/check-slot-availability` | — | `{ date }` → 30-min slots, capacity = active staff |
| GET | `/api/my-bookings` | customer | history, start OTP, photos |
| POST | `/api/create-razorpay-order` | customer | price computed server-side; slot re-checked under lock |
| POST | `/api/verify-payment` | customer | HMAC-SHA256 signature check |
| GET | `/api/staff/jobs?status=` | staff | `upcoming` / `in_progress` / `completed` |
| POST | `/api/partner/verify-otp` | staff | 5 attempts per 15 min |
| POST | `/api/upload-photos` | staff | multipart, exactly 4 photos per phase, sent to R2 |
| POST | `/api/complete-job` | staff | needs before and after photos; sends FCM push |
| GET | `/api/admin/bookings`, `/api/admin/stats` | admin | filters: status, date, q |
| POST | `/api/admin/assign-staff` | admin | `FOR UPDATE` lock → `409` on double-booking |
| POST | `/api/admin/cancel-booking`, `/api/admin/pricing` | admin | |
| GET/POST | `/api/admin/staff`, `/api/admin/staff/toggle` | admin | soft activate/deactivate |
| GET/POST | `/api/admin/service-areas` | admin | add or toggle pincodes |

## Before going live (checklist)
- [ ] Strong `JWT_SECRET`, `NODE_ENV=production`, `PAYMENT_MOCK=false`, Razorpay **live** keys
- [ ] Cloudflare R2 bucket and public URL configured (the local `uploads/` folder is for development only)
- [ ] Firebase service account set for push
- [ ] HTTPS in front of the API (e.g. Nginx/Caddy, Railway, Render) and `CORS_ORIGINS` set to the admin domain
- [ ] Refunds: cancelling marks the booking cancelled; issue the refund itself from the Razorpay dashboard (or add the Refunds API)
- [ ] Razorpay webhook (`payment.captured`) as a backup for when the app closes mid-payment
