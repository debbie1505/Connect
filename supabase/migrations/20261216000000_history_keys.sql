-- LinkedIn history import: each imported timeline entry carries a stable key (person, conversation,
-- day), so importing the same download twice adds nothing. Null for everything logged in the app.
alter table public.interactions add column source_key text check (char_length(source_key) <= 200);
-- Not partial (nulls never collide), so inserts can use ON CONFLICT (user_id, source_key) DO NOTHING.
create unique index interactions_user_source_key on public.interactions (user_id, source_key);
