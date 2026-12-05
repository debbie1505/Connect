# Conexus: product and build plan

> It grows out of the Referral Pipeline artifact (`/Users/taiwo/career/referrals/index.html`, db doc `crm/main`).

## 1. The problem

Managing a professional network is spread across too many places:

| Where it lives today | What's in it |
|---|---|
| LinkedIn | connections, DMs, who works where |
| Email / calendar | coffee chats, follow-ups, thank-yous |
| Spreadsheets / Notion | "who did I ask for a referral, and when" |
| Your head | what you talked about, their kid's name, who could introduce you |

As a result, follow-ups get dropped, referral asks go stale, relationships cool off without you noticing, and every outreach message starts from a blank page.

## 2. The product

**One hub for your professional network.** It holds every person, every touchpoint, every referral ask, and a daily plan for growing the network, with AI drafting the messages.

**For anyone building a professional network:** job seekers, career switchers, founders, freelancers and consultants finding clients, salespeople, recruiters, people looking for mentors, and anyone who wants to keep in touch with the people they've met.

The product is goal-agnostic. At onboarding you pick goals (job search, finding clients, hiring, mentorship, staying in touch), and those goals tune the Today view, templates and AI drafts. Referrals are one kind of **ask**; intros, advice, partnerships and hiring are others.

**Launch channel (not the boundary):** Taiwo's own circles (RIT, ColorStack, MLH, the Vanguard network, LinkedIn build-in-public) give the first 20 to 50 users. Those communities have both students and working professionals.

### Four pillars (all in v1)

1. **Contacts CRM + timeline**
   - One profile per person: company, role, how you met, facts ("runs marathons", "went to RIT"), tags.
   - **Timeline** of every interaction: connection request, accept, DM, email, call, coffee chat, event, comment.
   - **Relationship strength**, computed from how recent, how frequent and how deep your interactions are, so you can see who's cooling off.
   - **Keep-in-touch cadence** per person (e.g. every 60 days), which drives reminders.
2. **Asks pipeline** (the referral board, generalized)
   - An **ask** is anything you want from your network: a referral, an intro, advice, a partnership, a hire. A referral ask can be tied to a specific job posting.
   - Stages carry over: Target → Request sent → Connected → Messaged → Talking → Referral asked → Referred → Thanked.
   - Follow-up dates are set automatically when the stage changes, and backup contacts are kept per company.
   - Per company: application status (applied/OA/interview/offer), warm leads, and whether a referral is in place.
3. **Network growth engine**
   - Daily goals (requests, accepts, comments), a streak, and today's "daily hour" blocks.
   - A target queue of people you want to meet, with the reason for each.
   - **Warm paths** computed from your own data: who you know at company X, alumni and ex-employees.
   - A "Today" view: actions due, follow-ups, keep-in-touch nudges and the next people to reach.
4. **AI assist** (Claude API)
   - Drafts connection notes (300 characters max), referral asks, follow-ups and thank-yous from the person's profile, your history with them and your blurb.
   - **Next best actions**: ranks who to contact today and why.
   - A one-paragraph contact summary before a call.

### Getting data in, without scraping
- **LinkedIn data export (Connections.csv)** upload. This is the legal path; scraping LinkedIn breaks its terms of service and gets accounts banned.
- Quick-add form, plus paste a LinkedIn URL.
- **Later:** Gmail and Calendar sync (needs Google's restricted-scope verification) and a Chrome extension that saves a profile in one click.

## 3. Stack, and why

| Layer | Choice | Why (the interview answer) |
|---|---|---|
| App | **Next.js (App Router) + TypeScript** | One codebase for UI and server; server actions remove most API boilerplate; you shipped Sensei on it. |
| DB + auth | **Supabase (Postgres)** | Relational data (people ↔ companies ↔ asks ↔ interactions) fits SQL; built-in auth; **row-level security** makes per-user isolation a database guarantee, not app logic. |
| Validation | Zod | One schema checks form input, server actions and AI output. |
| UI | Tailwind + shadcn/ui | Fast, accessible components (your WCAG work at Vanguard is a talking point). |
| AI | Anthropic Claude API | Drafting and ranking with Claude Haiku 5.5 (`claude-haiku-5-5`): short messages don't need a bigger model, and it costs about $0.0004 a draft. |
| Email / schedule | Resend + Vercel Schedules | Morning digest: an hourly job emails each user what's due at their chosen local hour (default 7am), only on days something is due, at most once a day. |
| Hosting | Vercel | Preview deploy per PR. |
| Tests | Vitest (logic) + Playwright (flows) | Stage logic and strength scoring are pure functions, so they're easy to unit test. |

## 4. Data model (first cut)

Every table has `user_id` and an RLS policy `user_id = auth.uid()`.

```
profiles      id, full_name, headline, goals[], blurb, daily_goal
companies     id, user_id, name, domain, tier(1-3), app_status, notes
contacts      id, user_id, name, company_id, role, linkedin_url, email, source,
              how_met, facts[], tags[], cadence_days, strength, last_touch_at
interactions  id, user_id, contact_id, type, direction(out/in), body, occurred_at
jobs          id, user_id, company_id, title, url, deadline
asks          id, user_id, contact_id, kind(referral|intro|advice|partner|hire|other),
              job_id?, stage(0-7), next_action_at, notes
              -- the referral pipeline; stage history = interactions of type 'stage'
targets       id, user_id, name, company, url, why, status   -- growth queue
daily_logs    user_id, date, requests, accepts, comments, blocks_done[]
templates     id, user_id, kind, body
imports       id, user_id, kind, file_name, rows, created_at
```

## 5. Milestones

Each milestone ends with something deployed, a walkthrough of the design choices, and a check by you.

| # | Milestone | You can do this afterward |
|---|---|---|
| **M0** ✅ done (+ Today page) | Scaffold: Next.js 16, Supabase, magic-link auth (Google sign-in added in M5), Vercel deploy, CI (lint, typecheck, test, build) | Sign in on a live URL |
| **M1** ✅ done | Contacts CRM: schema + RLS, contact list/search, contact page with timeline, log interaction, LinkedIn CSV import | Import your 306 connections |
| **M2** | Asks pipeline: companies, jobs, asks board (drag between stages), auto follow-ups, **Today** view, **import your `crm/main` data from the artifact** | Retire the artifact and use Conexus daily |
| **M3** 🚧 part 1 done: target queue + warm paths (by company), Grow page, "People to reach" on Today; daily goals + streak shipped with Today. Left: daily-hour blocks, relationship strength, alumni paths | Growth engine: daily goals and streak, target queue, daily-hour blocks, relationship strength, warm paths | Your daily hour runs in the app |
| **M4** 🚧 built (PR pending): drafts (check-in, ask, follow-up, thank-you, 300-char connection note), brief before a call, "Where to start" picks on Today; "About you" filled in from the user's LinkedIn link (Village lookup + Claude); Claude Haiku 5.5; 20 AI uses per user per day | AI assist: message drafts, next best actions, contact summaries; per-user rate limits and cost caps | One-click drafts |
| **M5** 🚧 first-run setup built (/welcome: about you and goals, profile from LinkedIn, import connections, first people on Today); morning digest built | Launch: onboarding with goals, data export/delete, privacy page, analytics, beta with 20 to 50 users (students and professionals) | Real users |
| **Fixes from the product critique** 🚧 built | Sends count toward the daily goal; "I did it" links in the morning email; Copy and mark sent, Open LinkedIn, Email it in drafts; Sort your network on Today; edit and delete asks; deadlines on asks (next step moves up to fit); outreach hidden until started; About you from the LinkedIn download (no Village needed). Left: log by forwarding an email (needs a verified domain and inbound mail) | |
| **Log by email** 🚧 built | Each user gets a private address; BCC it or forward a sent email to log the touch (counts toward the goal, resets the check-in). Unmatched emails wait on Today under "Emails to sort" and teach the contact their address. Resend inbound on its own subdomain + signed webhook `/api/inbound` | |
| **Production basics** 🚧 built | Download your data (JSON) and delete account (Settings → Account); friendly error and 404 pages; every server error logged as one "[server-error]" line; Playwright end-to-end tests (`npm run test:e2e`, dev database only); landing page updated | |
| **New jobs + Start from a job** 🚧 built | A LinkedIn re-import spots contacts who changed company or title → "New jobs in your network" on Today with a congratulations draft. "Start from a job" (Today): title, company, link, deadline → who you know there → one-press referral ask with the job link | |
| Later | Gmail/Calendar sync, Chrome extension, career-fair mode (scan a QR code to log a contact), PWA, shared networks for clubs | |

## 6. Risks and rules
- **Other people's data.** Users store personal details about third parties, so RLS on every table, export and delete in M5, and no selling or sharing of data.
- **AI privacy.** Drafting sends contact details to the Claude API, which the app has to disclose. Never send more fields than the draft needs.
- **AI cost.** You pay for other users' AI calls, so M4 needs a free-tier cap per user.
- **No LinkedIn scraping or automation.** Import from the user's own export only.

## 7. Decisions
- ✅ Name: **Conexus** (renamed from Connect on 2026-12-05: too generic to find or own). Hosted at conexus.taiwoomoya.com. Repo: github.com/debbie1505/Connect (public).
- ✅ Audience: anyone building a professional network, not only students.
- ✅ Supabase project: `gjqinjagmfuppufydbdd`.
- ⏳ Vercel: link the repo (M0).
- ⏳ Anthropic API key with a spending limit (M4).
- ❌ Juicebox (2026-12-05): no public API (only a per-user MCP server for recruiting work), and its terms bar use "for the benefit of a third party" and "resale or further distribution". Village covers profile lookup and warm paths.
