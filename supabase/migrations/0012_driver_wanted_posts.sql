-- Bring back driver_wanted posts as "I'm looking for a driver" bulletins.
-- The poster (a passenger) can pre-invite friends who also want to go — those
-- rows need to be inserted on behalf of other users, which RLS blocks for a
-- client-side insert, so we provide a SECURITY DEFINER RPC.
--
-- For passengers_wanted posts (driver mode), the existing client-side insert
-- still applies; no RPC needed.

create or replace function public.create_driver_wanted_post(
  p_origin_label text,
  p_dest_label text,
  p_scheduled_for timestamptz,
  p_notes text,
  p_invited_user_ids uuid[]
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

  insert into public.ride_posts (creator_id, kind, origin_label, dest_label, scheduled_for, notes)
    values (v_me, 'driver_wanted', p_origin_label, p_dest_label, p_scheduled_for, p_notes)
    returning id into v_post_id;

  foreach v_invitee in array v_ids loop
    if v_invitee <> v_me then
      insert into public.ride_post_interests (post_id, user_id)
        values (v_post_id, v_invitee)
        on conflict do nothing;
    end if;
  end loop;

  return v_post_id;
end $$;

grant execute on function public.create_driver_wanted_post(text, text, timestamptz, text, uuid[]) to authenticated;
