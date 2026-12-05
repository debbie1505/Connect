---
version: 1
slug: "src-app-app-today-page-tsx"
primary_target: "src/app/(app)/today/page.tsx"
related_targets: ["src/app/(app)/layout.tsx","src/app/(app)/contacts/page.tsx","src/app/page.tsx","src/app/(auth)/layout.tsx"]
---

# Today (and the Connect app shell)

Scope: the signed-in Today page, which leads the new Connect visual world; the same world extends to the app shell, Contacts, auth pages and the landing page in this build.
Mode: Operate (Today, Contacts, auth). The landing page is Persuade and expresses the same world louder.

Audience and job: job seekers working through their daily networking session (laptop, often evenings; phone right after a coffee chat). Task: send due asks, follow up, reconnect, log outreach, quick-add a person. Success feeling: momentum, never gamified (no confetti, badges, points, mascots).

## Direction contract

THESIS: Today is race day. Every ask runs in its own numbered lane with its waiting time on the clock against its follow-up mark. Refuses the category's grey card dashboard with an indigo accent and a sidebar.

OWN-WORLD: Track red #C2412A owns the top bar and the active lane as flat fields; cool infield paper #F6F6F3 ground, ink #141414, white cards, amber #F0A81E only for "due" lamps, infield green #2E7D4F only for done/won. Barlow Condensed (tabular) for display, lane numbers and every clock figure, at four fixed sizes; Barlow for UI text. One-pixel lane lines carry all division; radius 2px at most; states are marks on the line.

STORY: The visitor sees at once which asks are over the mark, acts on each lane with standard buttons, logs outreach on a lap counter, and leaves knowing the race moved forward.

FIRST VIEWPORT: Track-red top bar (brand, Today and Contacts nav, sign out) with faint lane-line stripes. Left 2/3: kicker date, condensed greeting, then the heat sheet: header row, then numbered lanes (number, person and ask with actions, split bar drawn to the day against the 5d/7d mark, clock figure). Overdue lane tinted with a red inset edge. Right 1/3: Today's outreach as a 96px lap counter with five ticks, streak and a 7-day bar run; then Reconnect; then Quick add. Primary action: the black "I followed up" / "I sent it" button in lane 1.

FORM: grounded candidate 6 of 7 (track-meet heat sheets and timing boards), seed:4bf91c7d745ec81d. Signature move: the split bar, whose length is exactly the days an ask has waited against its follow-up mark. Raises: from labanotation (length is exact duration), from zoo guide map (flat fields own regions), from bitmap specimen (one numeral at four sizes), from centre rail (one-pixel lines, states as marks).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- Logo mark: none yet; the wordmark is set in Barlow Condensed for now.
