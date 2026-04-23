-- Group chat per ride post. Members = creator + accepted interests
-- (passengers + driver). A SECURITY DEFINER helper keeps the RLS check
-- simple and avoids cross-table recursion inside policies.

create table if not exists public.ride_post_messages (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.ride_posts(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (length(trim(content)) > 0 and length(content) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists ride_post_messages_post_idx on public.ride_post_messages(post_id, created_at);

alter table public.ride_post_messages enable row level security;

create or replace function public.is_ride_post_member(p_post_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    exists(select 1 from public.ride_posts
           where id = p_post_id and creator_id = p_user_id)
    or exists(select 1 from public.ride_post_interests
              where post_id = p_post_id and user_id = p_user_id and status = 'accepted')
  );
$$;

grant execute on function public.is_ride_post_member(uuid, uuid) to authenticated;

drop policy if exists ride_post_messages_read on public.ride_post_messages;
create policy ride_post_messages_read on public.ride_post_messages
  for select using (public.is_ride_post_member(post_id, auth.uid()));

drop policy if exists ride_post_messages_write on public.ride_post_messages;
create policy ride_post_messages_write on public.ride_post_messages
  for insert with check (
    sender_id = auth.uid()
    and public.is_ride_post_member(post_id, auth.uid())
  );
