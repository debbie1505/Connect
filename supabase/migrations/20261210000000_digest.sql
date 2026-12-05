-- Daily digest email: "what's due today", sent in the morning where the user is.
--
-- time_zone      the browser's IANA zone, saved by the app (the cookie alone isn't visible to a job)
-- digest_enabled on by default; the email only goes out on days something is due
-- digest_hour    local hour to send it, 0-23 (default 7am)
-- digest_sent_on the user's local day it was last sent: the job claims a day by setting it, so
--                a run that fires twice, or overlaps the next, never sends a second email
alter table public.profiles
  add column time_zone      text check (char_length(time_zone) between 1 and 64),
  add column digest_enabled boolean not null default true,
  add column digest_hour    smallint not null default 7 check (digest_hour between 0 and 23),
  add column digest_sent_on date;

-- The hourly job looks for people whose digest could be due.
create index profiles_digest_idx on public.profiles (digest_hour) where digest_enabled and time_zone is not null;

