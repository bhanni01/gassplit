-- Server-side create-ride: inserts the ride + ride_participants atomically
-- using the caller's auth.uid() as driver. Avoids RLS check dance on the
-- two-table write from the client.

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
  p_per_passenger numeric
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

  insert into public.rides (
    driver_id, vehicle_id,
    origin_label, origin_lat, origin_lng,
    dest_label, dest_lat, dest_lng,
    distance_mi, mpg_snapshot, price_per_gal, total_cost,
    status
  ) values (
    v_me, p_vehicle_id,
    p_origin_label, p_origin_lat, p_origin_lng,
    p_dest_label, p_dest_lat, p_dest_lng,
    p_distance_mi, p_mpg_snapshot, p_price_per_gal, p_total_cost,
    'active'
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
  numeric, numeric, numeric, numeric, uuid, uuid[], numeric
) to authenticated;
