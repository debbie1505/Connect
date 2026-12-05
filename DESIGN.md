---
name: Connect
description: One hub for a professional network, in a clean, category-standard product look.
colors:
  bg: "#fafafa"
  card: "#ffffff"
  subtle: "#f4f4f5"
  ink: "#18181b"
  muted: "#63636b"
  line: "#e4e4e7"
  line-strong: "#d4d4d8"
  accent: "#4f46e5"
  accent-strong: "#4338ca"
  accent-soft: "#eef2ff"
  accent-ink: "#3730a3"
  danger: "#dc2626"
  danger-soft: "#fef2f2"
  danger-ink: "#b91c1c"
  warn: "#f59e0b"
  warn-soft: "#fffbeb"
  warn-ink: "#92400e"
  success: "#16a34a"
  success-soft: "#f0fdf4"
  success-ink: "#15803d"
  bar-quiet: "#8a8a93"
typography:
  display:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.022em"
  title:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "\"cv11\", \"ss01\""
  body-sm:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.49
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.43
  caption:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.33
  figure:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
    fontFeature: "\"tnum\""
rounded:
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.75rem"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.card}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "7px 16px"
    height: "38px"
  button-primary-hover:
    backgroundColor: "{colors.accent-strong}"
  button-secondary:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "7px 16px"
    height: "38px"
  button-secondary-hover:
    backgroundColor: "{colors.subtle}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.md}"
    padding: "6px 14px"
  button-ghost-hover:
    backgroundColor: "{colors.subtle}"
    textColor: "{colors.ink}"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.card}"
    rounded: "{rounded.md}"
    padding: "6px 14px"
  button-danger-hover:
    backgroundColor: "{colors.danger-ink}"
  button-lg:
    padding: "9px 20px"
    height: "44px"
  button-icon:
    rounded: "{rounded.md}"
    size: "38px"
  field:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.lg}"
    padding: "24px"
  tag:
    backgroundColor: "{colors.subtle}"
    textColor: "#3f3f46"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: "1px 7px"
  badge-overdue:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  badge-due:
    backgroundColor: "{colors.warn-soft}"
    textColor: "{colors.warn-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  badge-send:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  badge-later:
    backgroundColor: "{colors.subtle}"
    textColor: "{colors.muted}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  avatar:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.full}"
    size: "36px"
  nav-item:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  nav-item-active:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
---

# Design System: Connect

## Overview

**Creative North Star: "The Quiet Workbench"**

Connect looks like an established, trustworthy product in its category: the familiar SaaS grammar of Linear, Attio or Notion, used plainly. Neutral zinc surfaces carry almost everything. A near-white page ground holds white cards with hairline borders and a barely-there shadow; ink text sits on them, muted grey carries the secondary line. One indigo accent marks what you can act on and where you are. Red, amber and green appear only when a row has a state that needs them.

The app feels open rather than packed: each page does one job, in a single centred column with generous space between cards, and a page that grows a second job splits it into tabs. Cards are titled, and their lists run edge to edge, ruled by one-pixel dividers. Type is Inter throughout, at a small set of sizes, with tabular figures wherever numbers line up. There is no themed concept, no novelty metaphor and no decorative flourish: the product earns trust by being familiar and calm.

The system is light only. `color-scheme: light` is declared on the root and there are no dark variants.

**Key Characteristics:**
- Neutral zinc ground (bg, card, subtle, line) with a single indigo accent.
- Semantic colour only where it carries meaning: red overdue/destructive, amber due, green done.
- White cards, 1px hairline border, 12px radius, soft two-layer shadow.
- Inter at 16px base; semibold headings with tight tracking; tabular numerals.
- lucide-react icons at 16px, 2px stroke.
- Standard patterns: sidebar nav, titled cards, list rows with avatar and badge, pill status badges.

## Colors

A neutral zinc palette with one indigo voice and a small semantic set that only speaks when a state demands it.

### Primary
- **Indigo** (accent): primary buttons, links, the active nav icon, focus rings, caret, progress fills, the logo tile and "send today" state. 6.3:1 on white.
- **Deep Indigo** (accent-strong): hover state of primary buttons.
- **Indigo Wash** (accent-soft): avatar fill, feature-icon tiles, the "send today" badge ground.
- **Indigo Ink** (accent-ink): text on Indigo Wash (avatar initials, badge text, the intro panel's title).
- **Indigo Muted** (accent-muted, #55558a): secondary text on Indigo Wash, 6.2:1. Use it instead of Muted Zinc on an indigo ground.
- **Where indigo owns a region:** the "Who can introduce you" panel on Grow (Indigo Wash with a 15% indigo ring), because the warm intro is that row's main action. Nowhere else gets an indigo ground.

### Neutral
- **Page Ground** (bg): the app and auth page background; also the footer strip under a list ("1 more ask coming up this week").
- **Card White** (card): cards, inputs, secondary buttons, the active nav item, the landing page ground.
- **Subtle Zinc** (subtle): hover fills, tags, skeletons, empty tracks of meters and progress bars, the "Coming later" badge.
- **Ink** (ink): primary text.
- **Muted Zinc** (muted): secondary text, hints, inactive nav, ghost buttons. 5.9:1 on white.
- **Hairline** (line): card borders and row dividers.
- **Strong Hairline** (line-strong): button and input borders; scrollbar thumb.
- **Quiet Bar** (bar-quiet): under-goal bars in the 7-day outreach chart. 3.4:1 on white, which meets the 3:1 non-text minimum; never use it for text.

### Semantic
- **Danger Red** (danger) with **Red Wash** (danger-soft) and **Red Ink** (danger-ink, 5.9:1 on its wash): overdue badges, invalid fields, destructive buttons.
- **Amber** (warn) with **Amber Wash** (warn-soft) and **Amber Ink** (warn-ink, 7:1 on its wash): "due today" badges; Reconnect badges on Today and Contacts (a check-in that is due or late stays amber: it is never as urgent as an overdue ask); a connection request with no reply after 14 days ("Request sent 20 days ago · no reply yet", Amber Ink text on white, 7:1).
- **Green** (success) with **Green Wash** (success-soft) and **Green Ink** (success-ink, 4.8:1 on its wash): a met outreach goal ("Goal met for today") and done states. Days that met the goal in the 7-day chart use Green Ink, not Green: Green has the same lightness as Quiet Bar, so the two would only differ by hue.

### Named Rules
**The One Accent Rule.** Indigo is the only brand colour. It marks actions, links, selection, focus and progress; it is never a decorative fill, gradient or second-voice tint.

**The One Filled Button Rule.** In a list, only the top row gets the filled indigo button; every other row's main action is outlined. The accent says "do this next", once.

**The Meaning-Only Colour Rule.** Red, amber and green appear only when the element carries that state: red = overdue or destructive, amber = due, green = done. A row with no state gets no colour.

**The AA Floor Rule.** Text pairs meet WCAG AA at the ratios noted in globals.css: muted 5.9:1 and accent 6.3:1 on white, placeholder (#71717a) 4.8:1, danger-ink 5.9:1, warn-ink 7:1 and success-ink 4.8:1 on their washes. Badge text always uses the -ink shade on the -soft wash, never the raw semantic colour.

## Typography

**Display Font:** Inter (self-hosted via next/font, with ui-sans-serif, system-ui fallback)
**Body Font:** Inter
**Label/Mono Font:** Inter with tabular numerals; no mono face.

**Character:** One neutral grotesque used at a few weights. Stylistic sets cv11 and ss01 are on globally; headings get semibold weight and slightly negative tracking rather than a second family.

### Hierarchy
- **Display** (600, 2.25rem rising to 3.75rem at sm, tight tracking, balanced): the landing hero headline only. Landing section heads step down to 1.875rem and 1.5rem.
- **Headline** (600, 1.875rem, -0.022em, `.page-title`): every app page heading (the greeting, "Contacts", a contact's name), with a 16px muted line under it; auth headings use 1.25rem.
- **Title** (600, 1.0625rem, -0.01em): card section titles ("Due today", "Today's outreach").
- **Body** (400, 16px, 1.55): default text. Row names are body at 500.
- **Body small** (400, 0.9375rem): hints, row metadata, feature copy, nav items, tabs. Tailwind's `text-sm` is remapped to this size in `@theme`.
- **Label** (500, 0.9375rem): form labels; buttons at 0.875rem (0.9375rem large).
- **Caption** (500, 0.8125rem): tags, badges, chart axis letters, "Last 7 days" (`text-xs`, remapped).
- **Figure** (600, 2.25rem, tabular): the one big number on a card ("4 of 5 sent today").

### Named Rules
**The Tabular Figures Rule.** Any number that changes or aligns (counts, days waited, dates, times) uses tabular numerals.

**The Sentence Case Rule.** Headings, labels, buttons and badges are sentence case. There are no uppercase tracked labels or eyebrows above headings.

## Layout

The app shell is a fixed 256px left sidebar on desktop (lg and up): the wordmark, the main tabs (Today, Contacts, Grow, Activity), and Settings and Sign out pinned to the bottom. On phones it becomes one top bar of text tabs with a Settings icon. The wordmark sits on the page grid: on phones and tablets the logo tile's left edge lines up with the page heading (20px, then 40px from sm); in the sidebar it gets a row as tall as a nav link, with the name starting where the link labels start and the tile centred on the icon column. Content is a single centred column capped at 56rem, with 20px side padding on phones, 40px from sm, and 48-64px of space above the page heading.

**The One Job Rule.** Each page does one thing. Today holds three cards in deadline order (due today, reconnect, today's outreach), with "Where to start" above them when AI is set up: a one-line offer until the user asks, then Claude's three picks for the day; recent activity is its own Activity tab; Quick add, Add someone and "Who do I know at…" are their own pages behind buttons in the page header; settings (daily goal, Village) live in Settings. When a page needs several views, they become underline tabs under the page header (`Tabs` in components/ui.tsx: Grow's To reach / Request sent / Connected, a contact's Timeline / Asks / About, the contact filters). Tabs are links, so every view has its own URL. Cards stack with 40px gaps on Today and 32px elsewhere.

Inside cards, a header band (20px vertical, 24px horizontal) is separated from the body by a hairline. Lists run edge to edge with 20px by 24px rows divided by hairlines; non-list bodies get 24px padding. Form pages (Quick add, Add someone) centre one card capped at 36rem with 24-32px padding. Auth pages centre one card (max 26rem, 24px padding rising to 32px) under the wordmark. The landing page uses the same 72rem container with generous vertical rhythm (64-96px hero, 80px feature section) and a three-column feature grid at lg.

## Elevation & Depth

Depth is nearly flat: hairline borders do most of the separating, and a soft two-layer shadow lifts cards just off the ground. Buttons and fields carry a single 1px shadow. Focus adds a ring, not elevation.

### Shadow Vocabulary
- **Card** (`box-shadow: 0 1px 2px 0 rgb(24 24 27 / 0.04), 0 1px 3px 0 rgb(24 24 27 / 0.05)`): cards, panels, the active nav item, the skip link.
- **Control** (`box-shadow: 0 1px 2px 0 rgb(24 24 27 / 0.05)`): buttons and fields at rest. Ghost buttons drop it.
- **Focus ring** (`box-shadow: 0 0 0 3px rgb(79 70 229 / 0.2)` on fields; `outline: 2px solid accent, offset 2px` elsewhere): keyboard focus.

### Named Rules
**The Hairline First Rule.** Separate with a 1px line before reaching for a shadow; the card shadow is the strongest elevation in the app.

## Shapes

Gently rounded and consistent. Tags use 6px corners; buttons, inputs, nav items, inner tiles and skeleton rows use 8px; cards use 12px. Badges, avatars, meters and progress bars are fully round; chart bars use 2px corners. The logo is an indigo 24px tile with 6px corners holding two linked rings in white.

## Motion

Motion explains one thing: a list changed because you acted on it. Nothing animates on page load, navigation or streaming.

- **Row leaves** (I sent it, I reached out, Remove, Delete): the row fades and drifts 12px right in 120ms. After 70ms, the rows below and the card around them close the gap in 300ms, `cubic-bezier(0.16, 1, 0.3, 1)`. Cards further down move with it.
- **Row returns** (Undo): neighbours open the gap the same way. At 200ms the row fades in from 4px above (220ms).
- **Feedback message:** rises 8px and fades in (220ms). **Menus** (Snooze) drop 4px on open (120ms).
- **In-place changes** (outreach counters, settings) don't move anything: the number just changes.
- **Reduced motion:** no sliding. The list closes up at once, the leaving or returning row only fades (120–150ms), and the feedback message fades instead of rising.
- **Built with** React `<ViewTransition>` (`components/motion.tsx`), gated to the `row-action` transition type that `RowForm` and Undo add. The page itself never cross-fades.

## Components

### Buttons
Standard, compact and quiet; the primary is the only filled colour in a row of actions.
- **Shape:** gently rounded (8px), 38px minimum height (44px on touch screens), 14px medium text, 6px icon gap.
- **Primary:** indigo fill, white text; hover darkens to Deep Indigo. One per form, and in a list only on the most urgent row, so one thing reads as "do this next".
- **Secondary (default):** white with a Strong Hairline border and control shadow; hover fills Subtle Zinc.
- **Ghost:** transparent and muted; hover fills Subtle Zinc and turns ink. Used for "Sign in" in the landing header.
- **Danger:** red fill for destructive confirmation; hover goes to Red Ink.
- **Large:** 44px tall, 15px text, for page-header actions and landing calls to action.
- **Icon:** 38px square (44px on touch screens), for steppers (minus / plus).
- **States:** disabled at 50% opacity; busy shows a progress cursor and a pending label ("Saving…"). Transitions are 120ms ease-out on colour only.

### Chips
- **Tag:** Subtle Zinc ground, #3f3f46 caption text, 6px corners. Names an ask's kind (Referral, Intro, Advice) inline before its title.
- **Tag links** (a contact's tags) darken to Hairline on hover.
- **Badge:** fully round pill with a 1px inset ring of its own hue at 20-30% opacity. Overdue = red wash / red ink; due = amber wash / amber ink; send today = indigo wash / indigo ink; Coming later = Subtle Zinc / muted with a hairline ring.

### Feedback message
- One message at a time, pinned to the bottom centre: Card White, Hairline border, Card shadow, 12px corners, a green check (or a red wash for errors).
- Every row action (I sent it, I reached out, Remove, Delete…) reports in it, in a full sentence naming the person. Actions that can be taken back carry **Undo**.
- After a row leaves its list, keyboard focus moves to the next row (or the section title when it was the last).
- Stays 8 seconds (12 for errors), held while hovered or focused; announced through a polite live region.

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** Card White on the Page Ground.
- **Shadow Strategy:** the Card shadow.
- **Border:** 1px Hairline.
- **Internal Padding:** 24px; section cards have a titled header band (title plus optional muted hint) above a hairline.

### Inputs / Fields
- **Style:** white, 1px Strong Hairline, 8px corners, 8px by 12px padding, control shadow; placeholder #71717a; indigo caret.
- **Focus:** border turns indigo with a 3px indigo ring at 20%.
- **Hover:** border darkens to #a1a1aa.
- **Error:** `aria-invalid` turns the border red.

### Navigation
- **Sidebar:** wordmark at top, nav items stacked with 4px gaps, sign out pinned to the bottom. Each item is a 16px lucide icon plus a 14px medium label in an 8px-rounded row.
- **Inactive:** muted text; hover fills Subtle Zinc and turns ink.
- **Active:** white fill, hairline ring and Card shadow, ink text, indigo icon; marked `aria-current="page"`.
- **Phone:** the same items in a horizontal top bar; sign out keeps its icon and hides its label below sm.

### AI features
Drafts, the brief before a call, and "Where to start" share one pattern (components/ai.tsx). Nothing goes to Claude until the user presses a button. Under every AI button: "N of 20 AI uses left today" and a "What's sent to Claude?" disclosure that lists the exact fields. Drafts land in an editable textarea with Copy; Connect never sends a message for the user. A connection note shows a live "n / 300" count that turns Red Ink past LinkedIn's limit. No sparkle icons or gradient "AI" styling: AI buttons are ordinary outlined buttons (the draft panel's Write draft is filled, because the user opened the panel to do exactly that). Today and Grow rows link into drafts with a text link ("Draft it", "Draft a check-in") or a ghost button, so rows don't gain another button.

### Due List Row
The core row of Today: a 36px indigo-wash avatar with initials; name (medium, linked) with company in muted; a status badge at the right (under the name on phones); a kind tag and the ask title; a muted "Next:" line with plain timing ("Asked 7 days ago · follow up after 5 days"); then a row of buttons led by one primary.

### Outreach Progress
- **Outreach progress:** an 8px round track filled indigo, green once the goal is met, with a 500ms ease-out width transition; exposed as `role="progressbar"`.
- **7-day bars:** seven 40px-tall columns; days at goal solid Green Ink, days under goal Quiet Bar (3:1 non-text contrast); weekday initials below, today's set in semibold ink; each day has a screen-reader label.

## Do's and Don'ts

### Do:
- **Do** use one indigo accent for actions, links, selection, focus and progress, and nothing else.
- **Do** use red, amber and green only for overdue/destructive, due and done states.
- **Do** keep every surface light; the root declares `color-scheme: light`.
- **Do** put text on semantic washes in the matching -ink shade, at the AA ratios noted in globals.css.
- **Do** build screens from the standard parts: sidebar shell, titled cards, hairline-ruled list rows, pill badges, 8px-rounded buttons and fields.
- **Do** mark planned features with a "Coming later" badge (Subtle Zinc pill, muted text, hairline ring).
- **Do** label sample content in marketing illustrations as example data.
- **Do** use lucide-react icons at 16px with a 2px stroke, `aria-hidden` when a text label is present.

### Don't:
- **Don't** add a second brand colour, gradients or decorative tints.
- **Don't** ship dark mode or dark sections.
- **Don't** introduce a themed or novelty concept (track meets, games, metaphors in the visuals or copy); Connect looks like a standard product.
- **Don't** present planned features as available.
- **Don't** invent metrics, user counts, logos or testimonials.
- **Don't** use uppercase tracked eyebrows or labels above headings.
- **Don't** use bar-quiet or the raw semantic colours for text; they are for fills and bars only.
