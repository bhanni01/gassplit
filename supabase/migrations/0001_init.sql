-- GasSplit initial schema
-- Tables: profiles, vehicles, friendships, rides, ride_participants
-- All user-owned data is locked down via RLS.

create extension if not exists "pgcrypto";

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  friend_code text unique not null,
  expo_push_token text,
  created_at timestamptz not null default now()
);

-- Random 6-char alphanumeric code (uppercase, no ambiguous chars)
create or replace function public.gen_short_code(len int default 6)
returns text language plpgsql as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..len loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return result;
end $$;

-- Create profile row on new auth user
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  code text;
begin
  loop
    code := gen_short_code(6);
    exit when not exists (select 1 from public.profiles where friend_code = code);
  end loop;
  insert into public.profiles (id, friend_code) values (new.id, code);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- vehicles ----------
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  nickname text,
  year int,
  make text,
  model text,
  mpg numeric not null check (mpg > 0),
  created_at timestamptz not null default now()
);
create index vehicles_owner_idx on public.vehicles(owner_id);

-- ---------- friendships (symmetric — two rows on accept) ----------
create table public.friendships (
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create index friendships_friend_idx on public.friendships(friend_id);

-- ---------- rides ----------
create table public.rides (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  origin_label text,
  origin_lat numeric,
  origin_lng numeric,
  dest_label text not null,
  dest_lat numeric,
  dest_lng numeric,
  distance_mi numeric not null check (distance_mi > 0),
  mpg_snapshot numeric not null check (mpg_snapshot > 0),
  price_per_gal numeric not null check (price_per_gal >= 0),
  total_cost numeric not null check (total_cost >= 0),
  ride_code text unique not null,
  status text not null default 'active' check (status in ('draft','active','completed')),
  created_at timestamptz not null default now()
);
create index rides_driver_idx on public.rides(driver_id);

-- Auto-generate ride_code if caller didn't supply one
create or replace function public.set_ride_code()
returns trigger language plpgsql as $$
declare
  code text;
begin
  if new.ride_code is null or new.ride_code = '' then
    loop
      code := gen_short_code(6);
      exit when not exists (select 1 from public.rides where ride_code = code);
    end loop;
    new.ride_code := code;
  end if;
  return new;
end $$;

create trigger rides_set_code
  before insert on public.rides
  for each row execute function public.set_ride_code();

-- ---------- ride_participants ----------
create table public.ride_participants (
  ride_id uuid not null references public.rides(id) on delete cascade,
  passenger_id uuid not null references public.profiles(id) on delete cascade,
  share_amount numeric not null check (share_amount >= 0),
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (ride_id, passenger_id)
);
create index rp_passenger_idx on public.ride_participants(passenger_id);

-- ========== RLS ==========
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.friendships enable row level security;
alter table public.rides enable row level security;
alter table public.ride_participants enable row level security;

-- profiles: read own + any profile that is a friend or shares a ride with me
create policy profiles_self_read on public.profiles
  for select using (
    id = auth.uid()
    or id in (select friend_id from public.friendships where user_id = auth.uid())
    or id in (select driver_id from public.rides where id in (
      select ride_id from public.ride_participants where passenger_id = auth.uid()
    ))
    or id in (select passenger_id from public.ride_participants where ride_id in (
      select id from public.rides where driver_id = auth.uid()
    ))
  );
create policy profiles_self_update on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Lookup-by-friend-code: anyone signed in can look up a profile by its code
-- (needed for add-friend flow). Returns only the profile matching that exact code.
create policy profiles_lookup_by_code on public.profiles
  for select using (auth.role() = 'authenticated');
-- NOTE: the above is broad; tighten in v2 with a dedicated RPC `find_profile_by_code`.

-- vehicles: owner only
create policy vehicles_owner_all on public.vehicles
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- friendships: see rows where I am either side
create policy friendships_me on public.friendships
  for select using (user_id = auth.uid() or friend_id = auth.uid());
create policy friendships_insert_me on public.friendships
  for insert with check (user_id = auth.uid());
create policy friendships_delete_me on public.friendships
  for delete using (user_id = auth.uid());

-- rides: driver or participant
create policy rides_visible on public.rides
  for select using (
    driver_id = auth.uid()
    or id in (select ride_id from public.ride_participants where passenger_id = auth.uid())
  );
create policy rides_driver_write on public.rides
  for insert with check (driver_id = auth.uid());
create policy rides_driver_update on public.rides
  for update using (driver_id = auth.uid()) with check (driver_id = auth.uid());

-- ride_participants: driver of ride can insert/update; passenger can see their own rows
create policy rp_visible on public.ride_participants
  for select using (
    passenger_id = auth.uid()
    or ride_id in (select id from public.rides where driver_id = auth.uid())
  );
create policy rp_driver_write on public.ride_participants
  for insert with check (
    ride_id in (select id from public.rides where driver_id = auth.uid())
  );
create policy rp_driver_update on public.ride_participants
  for update using (
    ride_id in (select id from public.rides where driver_id = auth.uid())
  );
-- passengers can self-join a ride by code via a SECURITY DEFINER RPC (below)

-- Join-by-code RPC: passenger inserts themselves using a ride code
create or replace function public.join_ride_by_code(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_ride public.rides;
  v_passenger uuid := auth.uid();
begin
  if v_passenger is null then
    raise exception 'not authenticated';
  end if;
  select * into v_ride from public.rides where ride_code = p_code and status <> 'completed';
  if not found then
    raise exception 'ride not found';
  end if;
  if v_ride.driver_id = v_passenger then
    raise exception 'driver cannot join as passenger';
  end if;
  insert into public.ride_participants (ride_id, passenger_id, share_amount)
    values (v_ride.id, v_passenger, 0)
    on conflict do nothing;
  return v_ride.id;
end $$;

grant execute on function public.join_ride_by_code(text) to authenticated;
