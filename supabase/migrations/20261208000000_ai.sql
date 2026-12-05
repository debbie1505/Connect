-- M4: AI assist. Drafts, a brief before a call, and "where to start" suggestions on Today.
--
-- Cost control: every user gets a fixed number of AI uses per day (src/lib/ai/config.ts). The
-- count lives in ai_usage, which users can read but never write directly: the only way to change
-- it is record_ai_use(), which can only add one to the caller's own row. So nobody can lower their
-- count to get more uses; calling the function by hand only uses up your own allowance.

create table public.ai_usage (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day     date not null,
  uses    int  not null default 0 check (uses >= 0),
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

-- Read only. No insert/update/delete policy, so writes from the client are refused.
create policy "ai_usage: owner reads" on public.ai_usage for select to authenticated
  using ((select auth.uid()) = user_id);

-- +1 for the caller, atomically. security definer so it can write past the read-only policy;
-- it only ever touches auth.uid()'s row. Returns the new count.
create function public.record_ai_use(p_day date)
returns int
language plpgsql security definer set search_path = '' as $$
declare
  result int;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  -- The app passes the user's local day; it is never more than a day from UTC.
  if p_day not between current_date - 1 and current_date + 1 then
    raise exception 'day out of range';
  end if;
  insert into public.ai_usage (user_id, day, uses) values (auth.uid(), p_day, 1)
    on conflict (user_id, day) do update set uses = public.ai_usage.uses + 1
    returning uses into result;
  return result;
end;
$$;

revoke execute on function public.record_ai_use(date) from public, anon;
grant execute on function public.record_ai_use(date) to authenticated;

-- The brief before a call, kept so opening the page again doesn't cost another use.
alter table public.contacts
  add column brief    text check (char_length(brief) <= 2000),
  add column brief_at timestamptz;

-- Today's "where to start" picks, kept for the day they were made.
alter table public.profiles
  add column suggestions     jsonb,
  add column suggestions_day date;

-- "About you" (Settings) feeds every draft; keep it short.
alter table public.profiles
  add constraint profiles_headline_length check (char_length(headline) <= 120),
  add constraint profiles_blurb_length check (char_length(blurb) <= 600);
