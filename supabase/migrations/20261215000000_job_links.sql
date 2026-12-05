-- "Start from a job": a referral ask keeps the link to the job posting it's for.
alter table public.asks
  add column job_url text check (char_length(job_url) <= 2000 and job_url ~* '^https?://');
