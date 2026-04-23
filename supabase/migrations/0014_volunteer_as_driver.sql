-- Dedicated RPC for volunteering as driver on a driver_wanted post.
-- The volunteer provides their car's MPG (and optional max_seats), which the
-- RPC persists onto the post so every passenger's cost locks in to the real
-- vehicle. Before a driver volunteers, cost is simply unknown.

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

  -- Only one accepted driver per post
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
end $$;

grant execute on function public.volunteer_as_driver(uuid, numeric, integer) to authenticated;
