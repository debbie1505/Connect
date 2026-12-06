-- Gmail: the connected account per user. The refresh token is read and written only by the server
-- (service role): RLS is on with no policies, so no user session can read it, not even the owner's.
create table public.google_accounts (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  email         text not null check (char_length(email) <= 320),
  refresh_token text not null,
  -- Gmail's change cursor: each sync reads only what's new since the last one.
  history_id    text,
  synced_at     timestamptz,
  last_error    text check (char_length(last_error) <= 500),
  connected_at  timestamptz not null default now()
);
alter table public.google_accounts enable row level security;

-- When a contact with an open ask emails you back: shown on Today as "They replied".
alter table public.asks add column replied_at timestamptz;
