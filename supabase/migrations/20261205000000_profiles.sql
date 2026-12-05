-- M0: one profile row per user, created automatically at sign-up.
-- Pattern for every Connect table: it carries the owner's id, and RLS limits rows to that owner.

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  headline    text,          -- e.g. "Product designer at Acme" or "CS student at RIT"
  goals       text[] not null default '{}',  -- e.g. {job_search, mentorship, clients, hiring}
  blurb       text,          -- short intro the AI uses when drafting messages (M4)
  daily_goal  int  not null default 5 check (daily_goal between 0 and 100),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- (select auth.uid()) instead of auth.uid(): Postgres evaluates it once per query, not once per row.
create policy "profiles: owner can read"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: owner can update"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
-- No insert/delete policies: rows are created by the trigger below and removed by the FK cascade.

-- Keep updated_at honest.
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create the profile when a user signs up. security definer so it can write past RLS;
-- the empty search_path stops anyone from shadowing public.profiles with their own table.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
