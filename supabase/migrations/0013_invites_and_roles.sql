-- Ride-post interests get:
--   * role:   'passenger' | 'driver'
--   * status: 'pending'   | 'accepted'
-- Invited friends are created as pending; they see an invitation card and
-- tap Accept to become accepted (or Decline to remove the row).
-- "Going" list = interests where status='accepted'.

alter table public.ride_post_interests
  add column if not exists role text not null default 'passenger',
  add column if not exists status text not null default 'accepted';

do $$ begin
  alter table public.ride_post_interests
    add constraint ride_post_interests_role_chk check (role in ('passenger', 'driver'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.ride_post_interests
    add constraint ride_post_interests_status_chk check (status in ('pending', 'accepted'));
exception when duplicate_object then null; end $$;

-- ---------- create_driver_wanted_post: now persists cost fields + invites pending ----------
drop function if exists public.create_driver_wanted_post(text, text, timestamptz, text, uuid[]);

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

-- ---------- join_ride_post: accepts role; upserts to 'accepted' ----------
drop function if exists public.join_ride_post(uuid);

create or replace function public.join_ride_post(p_post_id uuid, p_role text default 'passenger')
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_post public.ride_posts;
  v_accepted_count int;
  v_role text := coalesce(p_role, 'passenger');
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if v_role not in ('passenger', 'driver') then raise exception 'invalid role'; end if;

  select * into v_post from public.ride_posts where id = p_post_id for update;
  if not found then raise exception 'post not found'; end if;
  if v_post.status <> 'open' then raise exception 'post not open'; end if;
  if v_post.creator_id = v_me then raise exception 'creator cannot join own post'; end if;

  -- Only passengers_wanted posts have a seat cap
  if v_post.kind = 'passengers_wanted'
     and v_role = 'passenger'
     and v_post.max_seats is not null then
    select count(*) into v_accepted_count
      from public.ride_post_interests
      where post_id = p_post_id and status = 'accepted' and role = 'passenger';
    if v_accepted_count >= v_post.max_seats then
      raise exception 'ride is full';
    end if;
  end if;

  insert into public.ride_post_interests (post_id, user_id, role, status)
    values (p_post_id, v_me, v_role, 'accepted')
    on conflict (post_id, user_id) do update
      set role = excluded.role, status = 'accepted';
end $$;

grant execute on function public.join_ride_post(uuid, text) to authenticated;

-- ---------- accept / decline invitation ----------
create or replace function public.accept_ride_post_invitation(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_exists boolean;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  select true into v_exists from public.ride_post_interests
    where post_id = p_post_id and user_id = v_me and status = 'pending';
  if v_exists is null then raise exception 'no pending invitation'; end if;

  update public.ride_post_interests
    set status = 'accepted'
    where post_id = p_post_id and user_id = v_me and status = 'pending';
end $$;

grant execute on function public.accept_ride_post_invitation(uuid) to authenticated;

create or replace function public.decline_ride_post_invitation(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  delete from public.ride_post_interests
    where post_id = p_post_id and user_id = v_me and status = 'pending';
end $$;

grant execute on function public.decline_ride_post_invitation(uuid) to authenticated;
