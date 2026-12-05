-- Core network data: contacts, their interaction timeline, asks (referral/intro/advice…), and
-- daily outreach counts. Powers the Today page; M1/M2 build the full contacts and pipeline UIs on it.
--
-- Ownership pattern (same as profiles):
--   * every row has user_id, defaulting to the caller, so inserts never have to send it
--   * one RLS policy per table limits every operation to the owner
--   * child rows reference (contact_id, user_id) together, so a user can't attach a note or an
--     ask to someone else's contact even if they guess its id

-- ─── Contacts ────────────────────────────────────────────────────────────────

create table public.contacts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  full_name     text not null check (char_length(full_name) between 1 and 200),
  company       text check (char_length(company) <= 200),
  role          text check (char_length(role) <= 200),
  email         text check (char_length(email) <= 320),
  linkedin_url  text check (char_length(linkedin_url) <= 500),
  how_met       text check (char_length(how_met) <= 500),
  notes         text check (char_length(notes) <= 10000),
  tags          text[] not null default '{}',
  -- Keep in touch every N days (null = no reminders). next_touch_on is maintained by triggers.
  cadence_days  int check (cadence_days between 1 and 365),
  last_touch_at timestamptz,
  next_touch_on date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, user_id)  -- target for the composite foreign keys below
);

create index contacts_user_next_touch on public.contacts (user_id, next_touch_on) where next_touch_on is not null;
create index contacts_user_name on public.contacts (user_id, full_name);

-- ─── Interactions (the timeline) ─────────────────────────────────────────────

create type public.interaction_kind as enum (
  'connection_request', 'message', 'email', 'call', 'meeting', 'event', 'comment', 'note'
);

create table public.interactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  contact_id  uuid not null,
  kind        public.interaction_kind not null,
  summary     text check (char_length(summary) <= 5000),
  occurred_at timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  foreign key (contact_id, user_id) references public.contacts (id, user_id) on delete cascade
);

create index interactions_user_recent on public.interactions (user_id, occurred_at desc);
create index interactions_contact_recent on public.interactions (contact_id, occurred_at desc);

-- ─── Asks (the pipeline) ─────────────────────────────────────────────────────

create type public.ask_kind as enum ('referral', 'intro', 'advice', 'partnership', 'hire', 'other');
create type public.ask_status as enum ('planned', 'asked', 'following_up', 'won', 'declined');

create table public.asks (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  contact_id     uuid not null,
  kind           public.ask_kind not null default 'referral',
  title          text not null check (char_length(title) between 1 and 300), -- "Referral for SWE Intern at Stripe"
  status         public.ask_status not null default 'planned',
  next_action_on date,           -- when to act next (send it, follow up); null once closed
  follow_ups     int not null default 0,
  closed_at      timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  foreign key (contact_id, user_id) references public.contacts (id, user_id) on delete cascade
);

create index asks_user_open_due on public.asks (user_id, next_action_on) where closed_at is null;

-- ─── Daily outreach log ──────────────────────────────────────────────────────

create table public.daily_logs (
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day       date not null,
  requests  int not null default 0 check (requests >= 0),  -- connection requests sent
  messages  int not null default 0 check (messages >= 0),  -- messages / emails sent
  accepts   int not null default 0 check (accepts >= 0),   -- requests accepted
  primary key (user_id, day)
);

-- ─── Row-level security ──────────────────────────────────────────────────────

alter table public.contacts     enable row level security;
alter table public.interactions enable row level security;
alter table public.asks         enable row level security;
alter table public.daily_logs   enable row level security;

create policy "contacts: owner only" on public.contacts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "interactions: owner only" on public.interactions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "asks: owner only" on public.asks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "daily_logs: owner only" on public.daily_logs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ─── Triggers ────────────────────────────────────────────────────────────────

create trigger contacts_updated_at before update on public.contacts
  for each row execute function public.set_updated_at();
create trigger asks_updated_at before update on public.asks
  for each row execute function public.set_updated_at();

-- Changing a contact's cadence reschedules their next touch.
create function public.contacts_schedule_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.cadence_days is null then
    new.next_touch_on := null;
  elsif tg_op = 'INSERT' or new.cadence_days is distinct from old.cadence_days then
    new.next_touch_on := (coalesce(new.last_touch_at, now()))::date + new.cadence_days;
  end if;
  return new;
end;
$$;

create trigger contacts_schedule_touch before insert or update of cadence_days on public.contacts
  for each row execute function public.contacts_schedule_touch();

-- Logging an interaction (other than a private note) counts as staying in touch.
-- Runs as the caller (no security definer), so RLS still applies to the update.
create function public.interactions_touch_contact() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind <> 'note' then
    update public.contacts c
       set last_touch_at = greatest(coalesce(c.last_touch_at, new.occurred_at), new.occurred_at),
           next_touch_on = case
             when c.cadence_days is null then null
             else (greatest(coalesce(c.last_touch_at, new.occurred_at), new.occurred_at))::date + c.cadence_days
           end
     where c.id = new.contact_id and c.user_id = new.user_id;
  end if;
  return new;
end;
$$;

create trigger interactions_touch_contact after insert on public.interactions
  for each row execute function public.interactions_touch_contact();

-- Atomic "+1" for the daily counters (avoids read-then-write races from double clicks).
-- security invoker + RLS: it can only ever touch the caller's own row.
create function public.bump_daily_log(p_day date, p_field text, p_delta int default 1)
returns public.daily_logs
language plpgsql security invoker set search_path = '' as $$
declare
  result public.daily_logs;
begin
  if p_field not in ('requests', 'messages', 'accepts') then
    raise exception 'invalid field %', p_field;
  end if;
  if p_delta not between -1 and 1 then
    raise exception 'delta must be -1, 0 or 1';
  end if;

  insert into public.daily_logs (user_id, day) values (auth.uid(), p_day)
    on conflict (user_id, day) do nothing;

  execute format(
    'update public.daily_logs set %1$I = greatest(0, %1$I + $1) where user_id = auth.uid() and day = $2 returning *',
    p_field
  ) into result using p_delta, p_day;
  return result;
end;
$$;

revoke execute on function public.bump_daily_log(date, text, int) from public, anon;
grant execute on function public.bump_daily_log(date, text, int) to authenticated;

-- Backfill: accounts created before the profiles trigger existed have no profile row.
insert into public.profiles (id, full_name)
select u.id, u.raw_user_meta_data ->> 'full_name' from auth.users u
on conflict (id) do nothing;
