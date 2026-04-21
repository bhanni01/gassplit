-- Loosen ride_post_interests SELECT so anyone who can view the post can see
-- who else is in the room. Previous policy only let you see your own rows +
-- rows on posts you created, which hid other joiners from later joiners.
--
-- `post_id in (select id from public.ride_posts)` implicitly applies the
-- ride_posts SELECT policy (creator OR friend-of-creator), so this doesn't
-- leak to non-friends.

drop policy if exists ride_post_interests_visible on public.ride_post_interests;

create policy ride_post_interests_visible on public.ride_post_interests
  for select using (
    post_id in (select id from public.ride_posts)
  );
