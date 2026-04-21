-- Replace auto-accept add_friend flow with a proper request/accept model.
-- Also update the new-user trigger to persist display_name from signup metadata.

-- ---------- friend_requests table ----------
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references public.profiles(id) on delete cascade,
  to_user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check (from_user_id <> to_user_id),
  unique (from_user_id, to_user_id)
);

create index if not exists fr_to_user_idx on public.friend_requests(to_user_id);
create index if not exists fr_from_user_idx on public.friend_requests(from_user_id);

alter table public.friend_requests enable row level security;

drop policy if exists fr_me_visible on public.friend_requests;
create policy fr_me_visible on public.friend_requests
  for select using (from_user_id = auth.uid() or to_user_id = auth.uid());

-- ---------- send_friend_request ----------
-- If the other party has already sent me a pending request, auto-accept it.
-- Otherwise create or refresh a pending request from me to them.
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

  select id into v_target from public.profiles where friend_code = upper(trim(p_code));
  if v_target is null then
    raise exception 'no user with that code';
  end if;
  if v_target = v_me then
    raise exception 'that is your own code';
  end if;

  if exists (select 1 from public.friendships where user_id = v_me and friend_id = v_target) then
    raise exception 'already friends';
  end if;

  -- Auto-accept if they already requested me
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

grant execute on function public.send_friend_request(text) to authenticated;

-- ---------- accept_friend_request ----------
create or replace function public.accept_friend_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.friend_requests;
begin
  select * into v_req from public.friend_requests where id = p_request_id;
  if not found then raise exception 'request not found'; end if;
  if v_req.to_user_id <> auth.uid() then raise exception 'not authorized'; end if;
  if v_req.status <> 'pending' then raise exception 'request already decided'; end if;

  update public.friend_requests
    set status = 'accepted', decided_at = now()
    where id = p_request_id;

  insert into public.friendships (user_id, friend_id)
    values (v_req.to_user_id, v_req.from_user_id),
           (v_req.from_user_id, v_req.to_user_id)
    on conflict do nothing;
end $$;

grant execute on function public.accept_friend_request(uuid) to authenticated;

-- ---------- reject_friend_request ----------
create or replace function public.reject_friend_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.friend_requests
    set status = 'rejected', decided_at = now()
    where id = p_request_id and to_user_id = auth.uid() and status = 'pending';
end $$;

grant execute on function public.reject_friend_request(uuid) to authenticated;

-- Drop the old auto-accept RPC so it can't be called by mistake
drop function if exists public.add_friend_by_code(text);

-- ---------- update handle_new_user to copy display_name from auth metadata ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  code text;
  v_name text;
begin
  loop
    code := gen_short_code(6);
    exit when not exists (select 1 from public.profiles where friend_code = code);
  end loop;

  v_name := nullif(trim(coalesce(new.raw_user_meta_data->>'display_name', '')), '');

  insert into public.profiles (id, friend_code, display_name)
    values (new.id, code, v_name);
  return new;
end $$;
