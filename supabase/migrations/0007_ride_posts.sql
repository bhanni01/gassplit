-- Open ride posts: a creator broadcasts intent ("need a driver" or "need passengers")
-- to their friends. Friends can express interest; creator decides whom to take
-- and then creates a real ride via the existing flow.

create table if not exists public.ride_posts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('driver_wanted', 'passengers_wanted')),
  dest_label text not null,
  scheduled_for timestamptz not null,
  notes text,
  status text not null default 'open' check (status in ('open', 'cancelled', 'fulfilled')),
  created_at timestamptz not null default now()
);
create index if not exists ride_posts_creator_idx on public.ride_posts(creator_id);
create index if not exists ride_posts_scheduled_idx on public.ride_posts(scheduled_for);

create table if not exists public.ride_post_interests (
  post_id uuid not null references public.ride_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists ride_post_interests_user_idx on public.ride_post_interests(user_id);

alter table public.ride_posts enable row level security;
alter table public.ride_post_interests enable row level security;

-- Posts visible to creator and their friends
drop policy if exists ride_posts_visible on public.ride_posts;
create policy ride_posts_visible on public.ride_posts
  for select using (
    creator_id = auth.uid()
    or creator_id in (select friend_id from public.friendships where user_id = auth.uid())
  );

drop policy if exists ride_posts_insert_me on public.ride_posts;
create policy ride_posts_insert_me on public.ride_posts
  for insert with check (creator_id = auth.uid());

drop policy if exists ride_posts_update_me on public.ride_posts;
create policy ride_posts_update_me on public.ride_posts
  for update using (creator_id = auth.uid()) with check (creator_id = auth.uid());

drop policy if exists ride_posts_delete_me on public.ride_posts;
create policy ride_posts_delete_me on public.ride_posts
  for delete using (creator_id = auth.uid());

-- Interest rows: visible to the interested user + the post creator
drop policy if exists ride_post_interests_visible on public.ride_post_interests;
create policy ride_post_interests_visible on public.ride_post_interests
  for select using (
    user_id = auth.uid()
    or post_id in (select id from public.ride_posts where creator_id = auth.uid())
  );

-- Anyone who can read the post can express interest in it
drop policy if exists ride_post_interests_insert_me on public.ride_post_interests;
create policy ride_post_interests_insert_me on public.ride_post_interests
  for insert with check (user_id = auth.uid());

drop policy if exists ride_post_interests_delete_me on public.ride_post_interests;
create policy ride_post_interests_delete_me on public.ride_post_interests
  for delete using (user_id = auth.uid());
