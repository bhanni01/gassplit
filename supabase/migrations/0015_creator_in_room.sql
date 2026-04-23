-- For driver_wanted posts, the creator is a passenger going on the trip —
-- they should already be in the Going list from the moment the post exists.
-- Before: we only inserted rows for invitees; the creator was invisible.
--
-- (a) Backfill existing driver_wanted posts that are missing the creator row.
-- (b) Recreate create_driver_wanted_post to insert the creator as 'passenger'
--     (status 'accepted') at post-creation time.

-- ---------- (a) backfill ----------
insert into public.ride_post_interests (post_id, user_id, role, status)
select p.id, p.creator_id, 'passenger', 'accepted'
from public.ride_posts p
where p.kind = 'driver_wanted'
  and not exists (
    select 1 from public.ride_post_interests rpi
    where rpi.post_id = p.id and rpi.user_id = p.creator_id
  );

-- ---------- (b) recreate RPC ----------
drop function if exists public.create_driver_wanted_post(
  text, text, timestamptz, text, uuid[], numeric, numeric, numeric, numeric, integer
);

create or replace function public.create_driver_wanted_post(
  p_origin_label text,
  p_dest_label text,
  p_scheduled_for timestamptz,
  p_notes text,
  p_invited_user_ids uuid[],
  p_distance_mi numeric,
  p_price_per_gal numeric,
  p_tolls_amount numeric,
  p_extras_amount numeric,
  p_max_seats integer
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_post_id uuid;
  v_invitee uuid;
  v_ids uuid[] := coalesce(p_invited_user_ids, '{}'::uuid[]);
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if p_dest_label is null or length(trim(p_dest_label)) = 0 then
    raise exception 'destination required';
  end if;
  if p_scheduled_for is null then raise exception 'scheduled_for required'; end if;

  insert into public.ride_posts (
    creator_id, kind, origin_label, dest_label, scheduled_for, notes,
    distance_mi, price_per_gal, tolls_amount, extras_amount, max_seats
  ) values (
    v_me, 'driver_wanted', p_origin_label, p_dest_label, p_scheduled_for, p_notes,
    p_distance_mi, p_price_per_gal, coalesce(p_tolls_amount, 0), coalesce(p_extras_amount, 0),
    p_max_seats
  )
  returning id into v_post_id;

  -- Creator is a passenger on their own driver_wanted post.
  insert into public.ride_post_interests (post_id, user_id, role, status)
    values (v_post_id, v_me, 'passenger', 'accepted');

  foreach v_invitee in array v_ids loop
    if v_invitee <> v_me then
      insert into public.ride_post_interests (post_id, user_id, role, status)
        values (v_post_id, v_invitee, 'passenger', 'pending')
        on conflict do nothing;
    end if;
  end loop;

  return v_post_id;
end $$;

grant execute on function public.create_driver_wanted_post(
  text, text, timestamptz, text, uuid[], numeric, numeric, numeric, numeric, integer
) to authenticated;
