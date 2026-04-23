-- Let users edit their friend_code (now an editable username).
-- Rules: 3–20 chars, alphanumeric + underscore, unique case-insensitive.
-- Lookups become case-insensitive so users can type @MyHandle or @myhandle.

-- Replace the default case-sensitive unique constraint with a lower() unique index
alter table public.profiles drop constraint if exists profiles_friend_code_key;

create unique index if not exists profiles_friend_code_lower_unique
  on public.profiles (lower(friend_code));

do $$ begin
  alter table public.profiles
    add constraint profiles_friend_code_format
      check (friend_code ~ '^[a-zA-Z0-9_]{3,20}$');
exception when duplicate_object then null; end $$;

-- Case-insensitive friend lookup for send_friend_request.
create or replace function public.send_friend_request(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_target uuid;
  v_request_id uuid;
begin
  if v_me is null then
    raise exception 'not authenticated';
  end if;

  select id into v_target
  from public.profiles
  where lower(friend_code) = lower(trim(p_code));

  if v_target is null then
    raise exception 'no user with that code';
  end if;
  if v_target = v_me then
    raise exception 'that is your own code';
  end if;

  if exists (
    select 1 from public.friendships where user_id = v_me and friend_id = v_target
  ) then
    raise exception 'already friends';
  end if;

  if exists (
    select 1 from public.friend_requests
    where from_user_id = v_target and to_user_id = v_me and status = 'pending'
  ) then
    update public.friend_requests
      set status = 'accepted', decided_at = now()
      where from_user_id = v_target and to_user_id = v_me and status = 'pending';
    insert into public.friendships (user_id, friend_id)
      values (v_me, v_target), (v_target, v_me)
      on conflict do nothing;
    return null;
  end if;

  insert into public.friend_requests (from_user_id, to_user_id)
    values (v_me, v_target)
    on conflict (from_user_id, to_user_id)
    do update set status = 'pending', created_at = now(), decided_at = null
    returning id into v_request_id;

  return v_request_id;
end $$;
