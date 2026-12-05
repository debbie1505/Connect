-- M3: network growth. A queue of people you want to meet ("targets"), each with the reason why.
-- When they accept your request, the target becomes a contact and keeps a link to it.

create type public.target_status as enum ('queued', 'requested', 'connected', 'dropped');

create table public.targets (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  full_name     text not null check (char_length(full_name) between 1 and 200),
  company       text check (char_length(company) <= 200),
  role          text check (char_length(role) <= 200),
  -- Canonical form, same as contacts (src/lib/linkedin.ts).
  linkedin_url  text check (linkedin_url ~ '^https://www\.linkedin\.com/in/[^/?#]+$'),
  why           text check (char_length(why) <= 500),
  status        public.target_status not null default 'queued',
  requested_on  date,
  -- Set when the target accepts and is saved as a contact. The contact can be deleted later.
  contact_id    uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (contact_id, user_id) references public.contacts (id, user_id) on delete set null (contact_id)
);

-- The same person can't be queued twice (by LinkedIn link); NULLs don't collide.
create unique index targets_user_linkedin on public.targets (user_id, linkedin_url);
create index targets_user_status on public.targets (user_id, status, created_at);

alter table public.targets enable row level security;

create policy "targets: owner only" on public.targets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create trigger targets_set_updated_at
  before update on public.targets
  for each row execute function public.set_updated_at();
