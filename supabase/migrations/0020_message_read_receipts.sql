-- iMessage-style read receipts for ride-post chats.
-- Each message tracks which members have read it via a uuid[] column.
-- A SECURITY DEFINER RPC lets members mark all unread messages read in one
-- call (and prevents non-members from tampering).

alter table public.ride_post_messages
  add column if not exists read_by uuid[] not null default '{}'::uuid[];

create or replace function public.mark_ride_post_messages_read(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not authenticated'; end if;
  if not public.is_ride_post_member(p_post_id, v_me) then
    raise exception 'not a member';
  end if;

  update public.ride_post_messages
    set read_by = array_append(coalesce(read_by, '{}'::uuid[]), v_me)
    where post_id = p_post_id
      and sender_id <> v_me
      and not (v_me = any(coalesce(read_by, '{}'::uuid[])));
end $$;

grant execute on function public.mark_ride_post_messages_read(uuid) to authenticated;
