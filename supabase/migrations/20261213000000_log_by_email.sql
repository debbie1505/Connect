-- Log by email: each user gets a private address (<log_token>@<INBOUND_DOMAIN>). BCC it on an
-- email to a contact, or forward a sent email to it, and Conexus logs the touch. Emails arrive
-- through a Resend webhook (no user signed in), so writes here come from the server's secret key.

alter table public.profiles
  add column log_token text unique
    default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)
    check (log_token ~ '^[a-z0-9]{16}$');
update public.profiles set log_token = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16) where log_token is null;
alter table public.profiles alter column log_token set not null;

create type public.inbound_status as enum ('logged', 'unmatched', 'dismissed');

create table public.inbound_emails (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  -- Resend's id for the received email: a redelivered webhook is ignored.
  resend_id   text not null unique,
  subject     text check (char_length(subject) <= 300),
  -- The other people on the email (lower-cased), used to find or pick the contact.
  addresses   text[] not null default '{}' check (cardinality(addresses) <= 20),
  status      public.inbound_status not null,
  contact_ids uuid[] not null default '{}',
  received_at timestamptz not null,
  created_at  timestamptz not null default now()
);

create index inbound_emails_user_unmatched on public.inbound_emails (user_id, received_at desc) where status = 'unmatched';

alter table public.inbound_emails enable row level security;
-- Users see and resolve their own; only the server (secret key) inserts.
create policy "own inbound emails: read" on public.inbound_emails for select to authenticated using (user_id = (select auth.uid()));
create policy "own inbound emails: update" on public.inbound_emails for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- bump_daily_log for the webhook, which has no auth.uid(): one message for p_user on p_day.
create function public.bump_messages_for(p_user uuid, p_day date)
returns void language sql security invoker set search_path = '' as $$
  insert into public.daily_logs (user_id, day, messages) values (p_user, p_day, 1)
  on conflict (user_id, day) do update set messages = public.daily_logs.messages + 1;
$$;
revoke execute on function public.bump_messages_for(uuid, date) from public, anon, authenticated;
grant execute on function public.bump_messages_for(uuid, date) to service_role;
