# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary: job seekers.** Students, new grads and career switchers who are chasing referrals and introductions. They run many asks in parallel, follow up under time pressure (application deadlines, recruiting seasons), and usually manage it today across LinkedIn, a spreadsheet, their inbox and memory. When needs conflict, theirs win.

**Also served:** anyone building a professional network: working professionals keeping relationships warm, founders and freelancers networking for clients or hires, and people who make introductions for others. The product stays goal-agnostic so these users are never shut out, but the defaults, copy and first-run experience are tuned for job seekers.

The job: turn a scattered network into a short, concrete list of what to do today, and make sure no conversation, follow-up or thank-you gets dropped.

## Product Purpose

Conexus is one hub for a professional network: every person, every touchpoint, every ask, and a daily plan for growing the network. It replaces the fragmented mix of LinkedIn, spreadsheets, notes apps and memory.

Success means a user opens Conexus daily, works through Today in a few minutes, and gets the referrals and introductions they asked for because their follow-ups went out on time.

## Positioning

Three things together define Conexus against LinkedIn, spreadsheets and personal CRMs (Dex, Folk):

1. **It tells you what to do today.** The Today page is a coach, not a database: asks that are due, people to reconnect with, and a daily outreach goal with a streak.
2. **Asks are a pipeline.** A referral, intro, advice, partnership or hire request is tracked from the first message to the thank-you, with polite follow-up timing built in (wait 5 days, then a week, at most two follow-ups, then close gracefully).
3. **AI writes the message** (planned, milestone M4): drafts connection notes, asks, follow-ups and thank-yous from the user's shared history with that person.

## Operating Context

- Daily ritual: a short session (the "daily hour", or less) working through Today: send due asks, follow up, reconnect, log outreach counts.
- Logging happens right after real-world moments, often on a phone: a coffee chat, a career fair, an event, a call.
- Data comes in through the user's own LinkedIn data export (`Connections.csv`), quick add, or the full contact form. Conexus never asks for LinkedIn credentials and never scrapes LinkedIn.
- The product grew out of the founder's own referral-tracking page, used during a Summer 2027 internship search.

## Capabilities and Constraints

**Built (as of 2026-12-04):**
- Accounts: email + password (strict policy: 12+ characters, all character classes, no sequences or personal info, breach check) and passwordless email links.
- Today: greeting in the user's time zone, Due today (asks), Reconnect (keep-in-touch cadence), Today's outreach (goal, counters, streak), Recent activity, Quick add, first-run welcome.
- Contacts: search, filters, sorting, pagination; profile with details, asks, interaction timeline and notes; add/edit/delete; LinkedIn CSV import that never duplicates.

**Planned:** growth engine (target queue, warm paths, relationship strength), AI drafting and next-best-action ranking, onboarding goals, data export/delete, Gmail/Calendar sync, a browser extension.

**Terminology:** *contact* (a person in your network), *interaction* (a timeline entry), *ask* (a referral, intro, advice, partnership, hire or other request), *follow-up*, *keep in touch* / *cadence*, *Today*.

**Constraints:**
- Free to start. Paid plans (for example around AI drafting) are not decided; never show pricing or plan claims.
- Users store personal details about third parties: every table is owner-only (Postgres row-level security), and AI features must disclose what they send.
- No LinkedIn scraping or automation, ever.
- Stack: Next.js 16 (App Router, Cache Components) on Vercel, Supabase (Postgres, Auth), Tailwind CSS.

## Brand Commitments

- Name: **Conexus**.
- Voice so far: plain, direct, encouraging; short sentences; speaks to "you"; no jargon ("Nothing due today", "Met someone? Save them now.").
- No logo yet. Visual direction (decided 2026-12-04): a professional, modern product look in the category standard (clean neutrals, one accent colour, familiar app patterns); no themed or novelty visual concept.

## Evidence on Hand

- No users, testimonials, metrics or press yet. Do not invent any.
- The founder is the first user (dogfooding), with about 300 LinkedIn connections to import.

## Product Principles

1. **Tell people what to do next.** Every screen should end in a clear next action, not a pile of data.
2. **Never drop a thread.** Follow-ups, reconnects and thank-yous are scheduled for the user, so remembering isn't their job.
3. **Respect the people in the network.** Polite follow-up limits, no spam tactics, no scraping; the user's contacts are treated as people, not leads.
4. **Fast in the moment.** Logging a conversation or adding a person takes seconds, including on a phone.
5. **Looks legit.** Conexus should feel like an established, trustworthy product: a clean, modern, conventional interface people already know how to use. It is not a design showcase.

## Accessibility & Inclusion

- WCAG 2.2 AA is a hard requirement: full keyboard use, visible focus, sufficient contrast, screen-reader labels, and live announcements for changes (for example, form results and counters).
- Mobile is a first-class context: every flow must work well on a phone.
- The founder has shipped WCAG fixes professionally; accessibility is a deliberate strength, not an afterthought.
