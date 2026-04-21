-- Symmetric add-friend via SECURITY DEFINER so the caller can insert the
-- reverse row (friend_id -> user_id) without needing RLS write access on
-- behalf of the other user.

create or replace function public.add_friend_by_code(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_friend_id uuid;
begin
  if v_me is null then
    raise exception 'not authenticated';
  end if;

  select id into v_friend_id
  from public.profiles
  where friend_code = upper(trim(p_code));

  if v_friend_id is null then
    raise exception 'no user with that code';
  end if;
  if v_friend_id = v_me then
    raise exception 'that is your own code';
  end if;

  insert into public.friendships (user_id, friend_id)
  values (v_me, v_friend_id), (v_friend_id, v_me)
  on conflict do nothing;

  return v_friend_id;
end $$;

grant execute on function public.add_friend_by_code(text) to authenticated;
