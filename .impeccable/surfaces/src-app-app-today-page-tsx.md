---
version: 1
slug: "src-app-app-today-page-tsx"
primary_target: "src/app/(app)/today/page.tsx"
related_targets: ["src/app/(app)/layout.tsx","src/app/(app)/contacts/page.tsx","src/app/page.tsx","src/app/(auth)/layout.tsx"]
---

# Today (and the Connect app shell)

Scope: the signed-in Today page, the app shell, Contacts, auth pages and the landing page.
Mode: Operate (app, auth). The landing page is Persuade.

Audience and job: job seekers working through their daily networking session (laptop, often evenings; phone right after a coffee chat). Task: send due asks, follow up, reconnect, log outreach, quick-add a person.

## Direction contract

THESIS: A professional, modern product in the category standard (2026-12-04, user-pinned; replaces the Heat Sheet world). Connect should look established and trustworthy, like Linear, Attio or Notion: familiar patterns, no themed concept, not a design showcase.

OWN-WORLD: Neutral zinc surfaces (#fafafa ground, white cards with 1px #e4e4e7 borders and a soft shadow, 12px radius), ink #18181b, muted #63636b, one indigo accent #4f46e5 for primary actions, links, selection and the active nav item. Semantic colours only where they carry meaning: red = overdue/destructive, amber = due, green = done. Inter throughout; lucide icons at 2px stroke.

STORY: The visitor opens Today, sees which asks are overdue or due from the badges, acts with standard buttons, logs outreach, and leaves.

FIRST VIEWPORT: Left sidebar (logo, Today and Contacts nav, sign out at the bottom; a top bar on phones). Greeting and date. Left column: "Due today" card listing asks with avatar, name and company, kind tag, status badge, a small wait meter (days waited of 5 or 7), and actions; then Recent activity. Right column: Today's outreach (count of goal, progress bar, 7-day bars, counters, daily goal), Reconnect, Quick add.

FORM: seed: none (pinned): "go away from the track meet concept... make this look like a modern website and something that is legit". Pinned first surface: the existing Today layout (due list, outreach, reconnect, quick add) in the category-standard sidebar shell.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
