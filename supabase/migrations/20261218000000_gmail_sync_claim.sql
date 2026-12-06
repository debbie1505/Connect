-- One Gmail sync per user at a time: a sync sets this when it starts and clears it when it ends.
alter table public.google_accounts add column sync_started_at timestamptz;
