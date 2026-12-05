-- Deadlines on asks: "applications close Dec 15". The app moves the next step earlier so the ask
-- (and its follow-ups) land in time; see fitDeadline in src/lib/asks.ts.
alter table public.asks add column deadline date;

-- Sorting an imported network a few people at a time (Today: "Sort your network").
--   keep  = keep in touch (a cadence is set)   later = ask again in a month   skip = not now
alter table public.contacts
  add column sort_status text check (sort_status in ('keep', 'later', 'skip')),
  add column sorted_at   timestamptz;

-- People already on a keep-in-touch rhythm are sorted.
update public.contacts set sort_status = 'keep', sorted_at = now() where cadence_days is not null;

create index contacts_user_unsorted on public.contacts (user_id, connected_on desc)
  where sort_status is null and cadence_days is null;
