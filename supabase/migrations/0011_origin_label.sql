-- Add origin (from) to ride_posts and let update_ride persist the origin fields
-- that already exist on rides but weren't included in the earlier update RPC.

alter table public.ride_posts
  add column if not exists origin_label text;

-- Re-create update_ride to include origin fields.
drop function if exists public.update_ride(
  uuid, text, numeric, numeric, numeric, numeric, numeric, numeric, uuid, uuid[], numeric, timestamptz, numeric, numeric
);

create or replace function public.update_ride(
  p_ride_id uuid,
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
    origin_label = p_origin_label,
    origin_lat = p_origin_lat,
    origin_lng = p_origin_lng,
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
  uuid, text, numeric, numeric, text, numeric, numeric, numeric, numeric, numeric, numeric, uuid, uuid[], numeric, timestamptz, numeric, numeric
) to authenticated;
