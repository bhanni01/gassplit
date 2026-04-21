# GasSplit — local setup

## 1. Provision Supabase

1. Create a project at https://supabase.com.
2. In the SQL editor, run the contents of `supabase/migrations/0001_init.sql`.
3. Copy the project URL and `anon` key from Project Settings → API.
4. Copy `.env.example` to `.env` and paste:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```

## 2. Run the app

```
npm install
npx expo start
```

Open the Camera app on your iPhone and scan the QR code. Expo Go will open and load the app.

Run `npm test` to run the Jest unit tests for the pure cost/gas-price logic.

## 3. Push notifications (optional for first-run)

Push requires a physical device. When a user signs in, the app requests permission and writes their Expo push token to `profiles.expo_push_token`.

To actually send the push, deploy the Edge Function and wire a DB webhook:

1. Install the Supabase CLI and `supabase login`.
2. `supabase link --project-ref YOUR_REF`
3. `supabase functions deploy notify-ride-participants`
4. In Supabase Dashboard → Database → Webhooks, create a webhook on `ride_participants` insert pointing at `https://YOUR-REF.functions.supabase.co/notify-ride-participants`.

## 4. Directions / Places (v2)

To enable destination autocomplete + auto distance calculation:

1. Get a Google Maps API key with Directions, Places, and Geocoding enabled.
2. `supabase secrets set GOOGLE_MAPS_API_KEY=...`
3. `supabase functions deploy directions-proxy`
4. Wire `lib/directions.ts` into the ride-new flow (currently the driver types distance manually).

## 5. Test the happy path

1. Sign up two accounts (on two devices, or simulator + device).
2. On A: tap Friends → share code → on B: tap Friends → add by code.
3. On A: tap Profile → + Add → look up `2020 Honda Civic` → save.
4. On A: tap Rides → Create → fill in destination, distance, pick the saved car, price, select B → Create.
5. B should see the ride in their list; if push is wired, they receive a notification with their share.
