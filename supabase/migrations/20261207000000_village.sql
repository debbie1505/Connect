-- Village (village.ai) integration: each user can link their own Village account, so Connect's
-- server can ask Village who in *their* network can introduce them to someone.

-- One Village account per Connect user. We keep only Village's user id (the OIDC `sub`).
-- RLS lets a user write their own row, so `sig` (an HMAC over user_id + sub, keyed by a
-- server-only secret) is what proves the server wrote it: a row with a forged sub fails the
-- check on read and is treated as "not linked". See src/lib/village.ts.
create table public.village_links (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  sub        text not null check (char_length(sub) between 1 and 200),
  sig        text not null check (char_length(sig) = 64),
  linked_at  timestamptz not null default now()
);

alter table public.village_links enable row level security;

create policy "village_links: owner only" on public.village_links for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- A company's website domain (stripe.com): Village looks companies up by domain, not by name.
alter table public.contacts
  add column company_domain text check (company_domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$');

alter table public.targets
  add column company_domain text check (company_domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'),
  -- Village's intro paths to this person, saved so the Grow page doesn't call Village (or spend
  -- credits) on every load. Refreshed when older than a week.
  add column village_paths jsonb,
  add column village_checked_at timestamptz;
