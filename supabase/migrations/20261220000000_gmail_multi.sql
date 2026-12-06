-- More than one Gmail account per user (e.g. personal and school). Each account has its own row,
-- token, change cursor and sync lock; the same address can't be connected twice.
alter table public.google_accounts add column id uuid not null default gen_random_uuid();
alter table public.google_accounts drop constraint google_accounts_pkey;
alter table public.google_accounts add primary key (id);
alter table public.google_accounts add constraint google_accounts_user_email unique (user_id, email);
