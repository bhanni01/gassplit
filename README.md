# GasSplit

A phone app for splitting gas money on rides with friends. The driver picks their car, enters the trip, and every passenger sees what they owe.

## The problem

Splitting gas on a road trip or a weekly carpool usually comes down to someone guessing. "Twenty each?" Nobody knows the car's real MPG, tolls and parking get forgotten, and the driver ends up chasing people in a group chat. Venmo and Splitwise can divide a number once you have one. They don't help you work out the number, and they don't help with the part before that: figuring out who is going and who is driving.

## What it does

- Rides: The driver picks a saved car, enters the distance and the price per gallon, adds tolls or extras like parking, and picks passengers from their friends. The app works out gallons used and each person's share, rounded up to the next dollar.
- Real MPG: Cars are looked up by year, make and model on the EPA's fueleconomy.gov API, and the app stores the EPA combined rating.
- Friends: Add someone with their friend code or by scanning their QR code. Requests have to be accepted.
- Ride posts: Before there's a ride, you can post "need a driver" or "need passengers" to your friends. Friends can say they're in, the poster can invite people or ask a specific friend to drive, and anyone with a car can volunteer. Each post has its own chat with read receipts.
- Join codes: Every ride and post gets a 6-character code, so a friend can join from a text message.
- Push notifications when you're added to a ride, once the Edge Function below is deployed.

## Stack

Expo SDK 54 with Expo Router, React Native, NativeWind (Tailwind), TanStack Query and Zustand. Supabase handles auth, Postgres and Edge Functions. Jest for the unit tests.

Every table has row-level security. Actions that write rows for other users, like creating a ride with passengers or inviting a friend to a post, go through `SECURITY DEFINER` RPCs instead of client-side inserts. The schema lives in 21 migrations under `supabase/migrations/`.

## Run it locally

1. Create a project at [supabase.com](https://supabase.com). In the SQL editor, run every file in `supabase/migrations/` in order, `0001_init.sql` through `0021_ride_post_codes.sql`.
2. Copy `.env.example` to `.env` and fill in the project URL and `anon` key from Project Settings > API.
3. Install and start:

   ```bash
   npm install
   npx expo start
   ```

4. Scan the QR code with your phone's camera to open it in Expo Go.

`npm test` runs the Jest tests for the cost and gas-price logic.

To try the full flow you need two accounts (two phones, or a simulator and a phone): add each other as friends, save a car on one, create a ride and pick the other as a passenger.

### Push notifications (optional)

Push needs a physical device. On sign-in the app saves the user's Expo push token to `profiles.expo_push_token`. To send the notifications:

```bash
supabase link --project-ref YOUR_REF
supabase functions deploy notify-ride-participants
```

Then in the Supabase dashboard, add a database webhook on inserts into `ride_participants` that calls `https://YOUR_REF.functions.supabase.co/notify-ride-participants`.

## Project layout

```
app/              screens (Expo Router): auth, tabs, rides, ride posts, QR, vehicles
components/       UI primitives and the ride form
hooks/            TanStack Query hooks for rides, posts, friends, vehicles, chat
lib/              cost math, EPA MPG lookup, gas price providers, Supabase client
supabase/         SQL migrations and two Edge Functions
__tests__/        Jest tests
```

## Limitations

- Gas price is typed in by hand. `lib/gas-price` defines a provider interface, but the manual provider is the only one so far.
- Distance is typed in by hand too. There's a `directions-proxy` Edge Function for Google Maps, but the app doesn't call it yet.
- The split is equal. A passenger who gets dropped off halfway pays the same as one who rides the whole way.
