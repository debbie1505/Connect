-- New jobs in your network: when a LinkedIn re-import shows a contact at a new company or in a new
-- role, Conexus records it and suggests a congratulations on Today. Free: no lookups, just the
-- Company and Position columns of Connections.csv compared with what we had.

create type public.job_change_status as enum ('new', 'congratulated', 'dismissed');

create table public.job_changes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  contact_id  uuid not null,
  old_company text check (char_length(old_company) <= 200),
  old_role    text check (char_length(old_role) <= 200),
  new_company text check (char_length(new_company) <= 200),
  new_role    text check (char_length(new_role) <= 200),
  status      public.job_change_status not null default 'new',
  created_at  timestamptz not null default now(),
  foreign key (contact_id, user_id) references public.contacts (id, user_id) on delete cascade
);

create index job_changes_user_new on public.job_changes (user_id, created_at desc) where status = 'new';

alter table public.job_changes enable row level security;
create policy "own job changes" on public.job_changes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
