-- Private drive requests: the creator of a driver_wanted post asks a specific
-- friend to drive. Implemented as a pending driver-role row on the shared
-- ride_post_interests table — same decline/accept surface as passenger invites,
-- but accept routes through the volunteer flow (needs MPG).

-- ---------- friends_with_vehicles: surface which friends have cars ----------
create or replace function public.friends_with_vehicles()
returns table (user_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select distinct f.friend_id
  from public.friendships f
  inner join public.vehicles v on v.owner_id = f.friend_id
  where f.user_id = auth.uid()
$$;

grant execute on function public.friends_with_vehicles() to authenticated;

-- ---------- send_drive_request ----------
create or replace function public.send_drive_request(p_post_id uuid, p_target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_post public.ride_posts;
  v_is_friend boolean;
  v_existing_status text;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if p_target_user_id = v_me then raise exception 'cannot request yourself'; end if;

  select * into v_post from public.ride_posts where id = p_post_id;
  if not found then raise exception 'post not found'; end if;
  if v_post.creator_id <> v_me then raise exception 'only the post creator can request a driver'; end if;
  if v_post.kind <> 'driver_wanted' then raise exception 'only driver_wanted posts can request drivers'; end if;
  if v_post.status <> 'open' then raise exception 'post not open'; end if;

  select true into v_is_friend
  from public.friendships
  where user_id = v_me and friend_id = p_target_user_id;
  if v_is_friend is null then raise exception 'not friends with this user'; end if;

  if exists (
    select 1 from public.ride_post_interests
    where post_id = p_post_id and role = 'driver' and status = 'accepted'
  ) then
    raise exception 'this ride already has a driver';
  end if;

  select status into v_existing_status
  from public.ride_post_interests
  where post_id = p_post_id and user_id = p_target_user_id;
  if v_existing_status = 'accepted' then
    raise exception 'that user is already going on this ride';
  end if;

  insert into public.ride_post_interests (post_id, user_id, role, status)
    values (p_post_id, p_target_user_id, 'driver', 'pending')
    on conflict (post_id, user_id)
    do update set role = 'driver', status = 'pending';
end $$;

grant execute on function public.send_drive_request(uuid, uuid) to authenticated;

-- ---------- volunteer_as_driver: clean up remaining pending drive requests ----------
create or replace function public.volunteer_as_driver(
  p_post_id uuid,
  p_mpg numeric,
  p_max_seats integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_post public.ride_posts;
  v_existing_driver uuid;
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if p_mpg is null or p_mpg <= 0 then raise exception 'mpg must be positive'; end if;

  select * into v_post from public.ride_posts where id = p_post_id for update;
  if not found then raise exception 'post not found'; end if;
  if v_post.status <> 'open' then raise exception 'post not open'; end if;
  if v_post.creator_id = v_me then raise exception 'creator cannot volunteer on own post'; end if;

  select user_id into v_existing_driver
    from public.ride_post_interests
    where post_id = p_post_id and role = 'driver' and status = 'accepted'
    limit 1;
  if v_existing_driver is not null and v_existing_driver <> v_me then
    raise exception 'this ride already has a driver';
  end if;

  insert into public.ride_post_interests (post_id, user_id, role, status)
    values (p_post_id, v_me, 'driver', 'accepted')
    on conflict (post_id, user_id) do update
      set role = 'driver', status = 'accepted';

  update public.ride_posts
    set
      mpg = p_mpg,
      max_seats = coalesce(max_seats, p_max_seats)
    where id = p_post_id;

  -- Clear remaining pending drive requests — the seat is filled.
  delete from public.ride_post_interests
    where post_id = p_post_id
      and role = 'driver'
      and status = 'pending'
      and user_id <> v_me;
end $$;

grant execute on function public.volunteer_as_driver(uuid, numeric, integer) to authenticated;
