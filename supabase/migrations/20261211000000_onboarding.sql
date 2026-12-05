-- First-run setup (/welcome). Null until the user finishes or skips it; the app sends anyone
-- without it to /welcome first.
alter table public.profiles add column onboarded_at timestamptz;

-- Everyone who already uses Connect has set things up their own way: they skip it.
update public.profiles set onboarded_at = created_at where onboarded_at is null;
