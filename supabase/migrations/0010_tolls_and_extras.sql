-- Add optional Tolls + Extras (parking, snacks, etc.) to rides and ride_posts.
-- Both are added to the total before splitting equally across passengers.

alter table public.rides
  add column if not exists tolls_amount numeric not null default 0,
  add column if not exists extras_amount numeric not null default 0;

do $$ begin
  alter table public.rides add constraint rides_tolls_nonneg check (tolls_amount >= 0);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.rides add constraint rides_extras_nonneg check (extras_amount >= 0);
exception when duplicate_object then null; end $$;

alter table public.ride_posts
  add column if not exists tolls_amount numeric not null default 0,
  add column if not exists extras_amount numeric not null default 0;

do $$ begin
  alter table public.ride_posts add constraint ride_posts_tolls_nonneg check (tolls_amount >= 0);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.ride_posts add constraint ride_posts_extras_nonneg check (extras_amount >= 0);
exception when duplicate_object then null; end $$;

-- ---------- create_ride: new signature adds tolls + extras ----------
drop function if exists public.create_ride(
  text, numeric, numeric, text, numeric, numeric,
  numeric, numeric, numeric, numeric, uuid, uuid[], numeric, timestamptz
);

create or replace function public.create_ride(
  p_dest_label text,
  p_dest_lat numeric,
  p_dest_lng numeric,
  p_origin_label text,
  p_origin_lat numeric,
  p_origin_lng numeric,
  p_distance_mi numeric,
  p_mpg_snapshot numeric,
  p_price_per_gal numeric,
  p_total_cost numeric,
  p_vehicle_id uuid,
  p_passenger_ids uuid[],
  p_per_passenger numeric,
  p_scheduled_for timestamptz,
  p_tolls_amount numeric,
  p_extras_amount numeric
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_ride_id uuid;
  v_passenger uuid;
  v_tolls numeric := coalesce(p_tolls_amount, 0);
  v_extras numeric := coalesce(p_extras_amount, 0);
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if p_distance_mi is null or p_distance_mi <= 0 then raise exception 'invalid distance'; end if;
  if p_mpg_snapshot is null or p_mpg_snapshot <= 0 then raise exception 'invalid mpg'; end if;
  if p_price_per_gal is null or p_price_per_gal < 0 then raise exception 'invalid price'; end if;
  if p_scheduled_for is null then raise exception 'scheduled_for required'; end if;
  if v_tolls < 0 or v_extras < 0 then raise exception 'tolls and extras must be non-negative'; end if;

  insert into public.rides (
    driver_id, vehicle_id,
    origin_label, origin_lat, origin_lng,
    dest_label, dest_lat, dest_lng,
    distance_mi, mpg_snapshot, price_per_gal, total_cost,
    scheduled_for, status,
    tolls_amount, extras_amount
  ) values (
    v_me, p_vehicle_id,
    p_origin_label, p_origin_lat, p_origin_lng,
    p_dest_label, p_dest_lat, p_dest_lng,
    p_distance_mi, p_mpg_snapshot, p_price_per_gal, p_total_cost,
    p_scheduled_for, 'active',
    v_tolls, v_extras
  )
  returning id into v_ride_id;

  if p_passenger_ids is not null then
    foreach v_passenger in array p_passenger_ids loop
      if v_passenger <> v_me then
        insert into public.ride_participants (ride_id, passenger_id, share_amount)
          values (v_ride_id, v_passenger, p_per_passenger)
          on conflict do nothing;
      end if;
    end loop;
  end if;

  return v_ride_id;
end $$;

grant execute on function public.create_ride(
  text, numeric, numeric, text, numeric, numeric,
  numeric, numeric, numeric, numeric, uuid, uuid[], numeric, timestamptz, numeric, numeric
) to authenticated;

-- ---------- update_ride: new signature adds tolls + extras ----------
drop function if exists public.update_ride(
  uuid, text, numeric, numeric, numeric, numeric, numeric, numeric, uuid, uuid[], numeric, timestamptz
);

create or replace function public.update_ride(
  p_ride_id uuid,
  p_dest_label text,
  p_dest_lat numeric,
  p_dest_lng numeric,
  p_distance_mi numeric,
  p_mpg_snapshot numeric,
  p_price_per_gal numeric,
  p_total_cost numeric,
  p_vehicle_id uuid,
  p_passenger_ids uuid[],
  p_per_passenger numeric,
  p_scheduled_for timestamptz,
  p_tolls_amount numeric,
  p_extras_amount numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_driver uuid;
  v_passenger uuid;
  v_ids uuid[] := coalesce(p_passenger_ids, '{}'::uuid[]);
  v_tolls numeric := coalesce(p_tolls_amount, 0);
  v_extras numeric := coalesce(p_extras_amount, 0);
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if v_tolls < 0 or v_extras < 0 then raise exception 'tolls and extras must be non-negative'; end if;

  select driver_id into v_driver from public.rides where id = p_ride_id;
  if v_driver is null then raise exception 'ride not found'; end if;
  if v_driver <> v_me then raise exception 'not authorized'; end if;

  update public.rides set
    dest_label = p_dest_label,
    dest_lat = p_dest_lat,
    dest_lng = p_dest_lng,
    distance_mi = p_distance_mi,
    mpg_snapshot = p_mpg_snapshot,
    price_per_gal = p_price_per_gal,
    total_cost = p_total_cost,
    vehicle_id = p_vehicle_id,
    scheduled_for = p_scheduled_for,
    tolls_amount = v_tolls,
    extras_amount = v_extras
    where id = p_ride_id;

  delete from public.ride_participants
    where ride_id = p_ride_id
      and passenger_id <> all(v_ids);

  foreach v_passenger in array v_ids loop
    if v_passenger <> v_me then
      insert into public.ride_participants (ride_id, passenger_id, share_amount)
        values (p_ride_id, v_passenger, p_per_passenger)
        on conflict do nothing;
    end if;
  end loop;

  update public.ride_participants
    set share_amount = p_per_passenger
    where ride_id = p_ride_id;
end $$;

grant execute on function public.update_ride(
  uuid, text, numeric, numeric, numeric, numeric, numeric, numeric, uuid, uuid[], numeric, timestamptz, numeric, numeric
) to authenticated;
