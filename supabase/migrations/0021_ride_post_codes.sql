-- Give open ride posts a shareable code (same format as confirmed rides).
-- Backfills existing rows so every post has a code.

alter table public.ride_posts
  add column if not exists ride_code text;

-- Backfill existing rows with a unique code
do $$
declare
  r record;
  new_code text;
begin
  for r in select id from public.ride_posts where ride_code is null loop
    loop
      new_code := public.gen_short_code(6);
      exit when not exists (select 1 from public.ride_posts where ride_code = new_code);
    end loop;
    update public.ride_posts set ride_code = new_code where id = r.id;
  end loop;
end $$;

-- Make it unique and required going forward
create unique index if not exists ride_posts_ride_code_unique
  on public.ride_posts (ride_code);

alter table public.ride_posts
  alter column ride_code set not null;

-- Trigger to auto-generate on insert when not supplied
create or replace function public.set_ride_post_code()
returns trigger
language plpgsql
as $$
declare
  code text;
begin
  if new.ride_code is null or new.ride_code = '' then
    loop
      code := public.gen_short_code(6);
      exit when not exists (select 1 from public.ride_posts where ride_code = code);
    end loop;
    new.ride_code := code;
  end if;
  return new;
end $$;

drop trigger if exists ride_posts_set_code on public.ride_posts;
create trigger ride_posts_set_code
  before insert on public.ride_posts
  for each row execute function public.set_ride_post_code();
