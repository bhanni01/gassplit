-- Add scheduled date/time to rides; add update_ride + delete_ride RPCs;
-- re-create create_ride with a new signature that accepts scheduled_for.

-- ---------- schema ----------
alter table public.rides
  add column if not exists scheduled_for timestamptz not null default now();

-- ---------- create_ride (new signature) ----------
drop function if exists public.create_ride(
  text, numeric, numeric, text, numeric, numeric,
  numeric, numeric, numeric, numeric, uuid, uuid[], numeric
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
  p_scheduled_for timestamptz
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
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if p_distance_mi is null or p_distance_mi <= 0 then raise exception 'invalid distance'; end if;
  if p_mpg_snapshot is null or p_mpg_snapshot <= 0 then raise exception 'invalid mpg'; end if;
  if p_price_per_gal is null or p_price_per_gal < 0 then raise exception 'invalid price'; end if;
  if p_scheduled_for is null then raise exception 'scheduled_for required'; end if;

  insert into public.rides (
    driver_id, vehicle_id,
    origin_label, origin_lat, origin_lng,
    dest_label, dest_lat, dest_lng,
    distance_mi, mpg_snapshot, price_per_gal, total_cost,
    scheduled_for, status
  ) values (
    v_me, p_vehicle_id,
    p_origin_label, p_origin_lat, p_origin_lng,
    p_dest_label, p_dest_lat, p_dest_lng,
    p_distance_mi, p_mpg_snapshot, p_price_per_gal, p_total_cost,
    p_scheduled_for, 'active'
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
  numeric, numeric, numeric, numeric, uuid, uuid[], numeric, timestamptz
) to authenticated;

-- ---------- update_ride ----------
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
  p_scheduled_for timestamptz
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
begin
  if v_me is null then raise exception 'not authenticated'; end if;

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
    scheduled_for = p_scheduled_for
    where id = p_ride_id;

  -- remove participants no longer in the list
  delete from public.ride_participants
    where ride_id = p_ride_id
      and passenger_id <> all(v_ids);

  -- add new participants (webhook on INSERT will push-notify them)
  foreach v_passenger in array v_ids loop
    if v_passenger <> v_me then
      insert into public.ride_participants (ride_id, passenger_id, share_amount)
        values (p_ride_id, v_passenger, p_per_passenger)
        on conflict do nothing;
    end if;
  end loop;

  -- update share amounts for all current participants
  update public.ride_participants
    set share_amount = p_per_passenger
    where ride_id = p_ride_id;
end $$;

grant execute on function public.update_ride(
  uuid, text, numeric, numeric, numeric, numeric, numeric, numeric, uuid, uuid[], numeric, timestamptz
) to authenticated;

-- ---------- delete_ride ----------
create or replace function public.delete_ride(p_ride_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  delete from public.rides where id = p_ride_id and driver_id = v_me;
end $$;

grant execute on function public.delete_ride(uuid) to authenticated;
