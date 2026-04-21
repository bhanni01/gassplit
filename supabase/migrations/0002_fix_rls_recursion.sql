-- Fix infinite RLS recursion between profiles, rides, and ride_participants.
--
-- Root cause: profiles_self_read referenced rides + ride_participants in a
-- subquery; those tables' own RLS policies reference each other, which
-- triggers infinite recursion when Postgres evaluates the subquery's RLS.
--
-- Fix: (a) simplify profiles SELECT policies, (b) introduce a SECURITY DEFINER
-- helper that bypasses RLS inside, and use it from rides / ride_participants
-- policies so cross-table checks don't re-enter RLS.

drop policy if exists profiles_self_read on public.profiles;
drop policy if exists profiles_lookup_by_code on public.profiles;
drop policy if exists rides_visible on public.rides;
drop policy if exists rp_visible on public.ride_participants;
drop policy if exists rp_driver_write on public.ride_participants;
drop policy if exists rp_driver_update on public.ride_participants;

-- --- profiles: any authenticated user can read any profile (needed for
-- add-by-code + joined driver/passenger lookups). Tighten in v2 with an RPC.
create policy profiles_read_authenticated on public.profiles
  for select using (auth.role() = 'authenticated');

-- --- helper: ride IDs I'm involved in. SECURITY DEFINER so its inner SELECTs
-- don't re-trigger RLS.
create or replace function public.my_ride_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select ride_id from public.ride_participants where passenger_id = auth.uid()
  union
  select id from public.rides where driver_id = auth.uid()
$$;

grant execute on function public.my_ride_ids() to authenticated;

-- --- rides: driver or passenger
create policy rides_visible on public.rides
  for select using (id in (select public.my_ride_ids()));

-- --- ride_participants: passenger reads own, driver reads all in their rides
create policy rp_visible on public.ride_participants
  for select using (
    passenger_id = auth.uid()
    or ride_id in (select public.my_ride_ids())
  );

create policy rp_driver_write on public.ride_participants
  for insert with check (
    ride_id in (select id from public.rides where driver_id = auth.uid())
  );

create policy rp_driver_update on public.ride_participants
  for update using (
    ride_id in (select id from public.rides where driver_id = auth.uid())
  );
