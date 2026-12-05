-- M1: contacts page + LinkedIn import.

-- Where a contact came from, and when you connected on LinkedIn (from Connections.csv).
alter table public.contacts
  add column source       text not null default 'manual' check (source in ('manual', 'linkedin')),
  add column connected_on date;

-- The app stores LinkedIn links in one canonical form (src/lib/linkedin.ts), so the database can
-- enforce "one contact per LinkedIn profile per user". Re-importing the same file is then a no-op.
-- NULLs don't collide, so contacts without a LinkedIn link are unaffected.
alter table public.contacts
  add constraint contacts_linkedin_canonical
  check (linkedin_url ~ '^https://www\.linkedin\.com/in/[^/?#]+$') not valid;  -- not valid: don't re-check old rows

create unique index contacts_user_linkedin on public.contacts (user_id, linkedin_url);

-- Contacts list: sorting by most recently in touch, and by company.
create index contacts_user_last_touch on public.contacts (user_id, last_touch_at desc nulls last);
create index contacts_user_company on public.contacts (user_id, company);
