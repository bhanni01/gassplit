-- Evolve ride_posts into a "room" model: creator-as-driver, fixed seat capacity,
-- live cost splitting across joined passengers. Adds join_ride_post RPC that
-- atomically checks capacity.

alter table public.ride_posts
  add column if not exists distance_mi numeric,
  add column if not exists mpg numeric,
  add column if not exists price_per_gal numeric,
  add column if not exists max_seats integer;

-- Constraints for new rows; existing rows stay null until updated.
-- Use a deferred check so the column addition doesn't fail for legacy rows.
do $$ begin
  alter table public.ride_posts
    add constraint ride_posts_distance_positive check (distance_mi is null or distance_mi > 0);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.ride_posts
    add constraint ride_posts_mpg_positive check (mpg is null or mpg > 0);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.ride_posts
    add constraint ride_posts_price_nonneg check (price_per_gal is null or price_per_gal >= 0);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.ride_posts
    add constraint ride_posts_seats_positive check (max_seats is null or max_seats > 0);
exception when duplicate_object then null; end $$;

-- Atomically join a ride-post room: checks capacity, creator-lock, and status.
create or replace function public.join_ride_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_post public.ride_posts;
  v_count int;
begin
  if v_me is null then raise exception 'not authenticated'; end if;

  select * into v_post from public.ride_posts where id = p_post_id for update;
  if not found then raise exception 'post not found'; end if;
  if v_post.status <> 'open' then raise exception 'post not open'; end if;
  if v_post.creator_id = v_me then raise exception 'driver cannot join own post'; end if;

  select count(*) into v_count from public.ride_post_interests where post_id = p_post_id;
  if v_post.max_seats is not null and v_count >= v_post.max_seats then
    raise exception 'ride is full';
  end if;

  insert into public.ride_post_interests (post_id, user_id)
    values (p_post_id, v_me)
    on conflict do nothing;
end $$;

grant execute on function public.join_ride_post(uuid) to authenticated;

-- Symmetric leave function, just for clarity at the RPC layer (clients could
-- also just delete via RLS, but this keeps both sides of the interaction named).
create or replace function public.leave_ride_post(p_post_id uuid)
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
    where post_id = p_post_id and user_id = v_me;
end $$;

grant execute on function public.leave_ride_post(uuid) to authenticated;
