-- Grow, part 2.

-- Target companies: the places the user wants a way into. People are matched to a company by name
-- (lib/grow.ts companyKey), so nothing links rows here to contacts or targets directly.
create table public.target_companies (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 120),
  domain     text check (domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' and char_length(domain) <= 253),
  why        text check (char_length(why) <= 300),
  created_at timestamptz not null default now()
);
create unique index target_companies_user_name on public.target_companies (user_id, lower(name));
alter table public.target_companies enable row level security;
create policy "target companies: owner only" on public.target_companies for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- After they accept: thank them, invite them to a chat, have the chat. closed_on: the user moved
-- on without one of those steps. Only connections from the last few weeks show in the pipeline.
alter table public.targets
  add column connected_on      date,
  add column thanked_on        date,
  add column chat_invited_on   date,
  add column chatted_on        date,
  add column followup_closed_on date;

-- Existing connections: their date is the last update (when they were marked connected). They're
-- older than the pipeline window in practice, so they won't flood it.
update public.targets set connected_on = (updated_at at time zone 'utc')::date where status = 'connected';
