-- "About you" filled in automatically from the user's own professional profile (through Village,
-- looked up by their email). Remembered so it runs once: a lookup that finds no one isn't retried
-- on every draft, and a profile the user has edited is never overwritten without them asking.
alter table public.profiles
  add column about_autofill_at     timestamptz,
  add column about_autofill_status text check (about_autofill_status in ('filled', 'not_found'));
