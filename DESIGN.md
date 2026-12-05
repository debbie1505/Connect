---
name: Connect
description: One hub for a professional network, set as a track-meet heat sheet.
colors:
  track: "#c2412a"
  track-deep: "#9c3120"
  track-tint: "#fbe9e5"
  paper: "#f6f6f3"
  card: "#ffffff"
  ink: "#141414"
  muted: "#5c5c56"
  line: "#cfcfc8"
  line-soft: "#e3e3dc"
  amber: "#f0a81e"
  amber-ink: "#7d5200"
  win: "#2e7d4f"
  win-tint: "#e6f2ea"
  bar-quiet: "#87877f"
typography:
  display:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "clamp(3rem, 8vw, 6rem)"
    fontWeight: 700
    lineHeight: 0.9
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.01em"
  title:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.03em"
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.5
  clock-xl:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "6rem"
    fontWeight: 700
    lineHeight: 0.85
    fontFeature: "tnum"
  clock-lg:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
  clock-md:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
  clock-sm:
    fontFamily: "Barlow Condensed, Barlow, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.12em"
    fontFeature: "tnum"
rounded:
  xs: "2px"
spacing:
  gutter: "20px"
  gutter-wide: "40px"
  section: "48px"
  column-gap: "40px"
  lane-y: "16px"
components:
  button:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xs}"
    padding: "6px 12px"
  button-hover:
    backgroundColor: "{colors.paper}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.xs}"
    padding: "6px 12px"
  button-primary-hover:
    backgroundColor: "#2e2e2b"
  button-track:
    backgroundColor: "{colors.track}"
    textColor: "{colors.card}"
    rounded: "{rounded.xs}"
    padding: "10px 18px"
  button-track-hover:
    backgroundColor: "{colors.track-deep}"
  button-danger:
    backgroundColor: "{colors.card}"
    textColor: "{colors.track}"
    rounded: "{rounded.xs}"
    padding: "6px 12px"
  button-danger-hover:
    backgroundColor: "{colors.track}"
    textColor: "{colors.card}"
  input-field:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xs}"
    padding: "8px 12px"
  tag:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xs}"
    padding: "1px 6px"
  panel:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.xs}"
  nav-band:
    backgroundColor: "{colors.track}"
    textColor: "{colors.card}"
    height: "64px"
  lane-overdue:
    backgroundColor: "{colors.track-tint}"
    padding: "16px 12px"
---

# Design System: Connect

## Overview

**Creative North Star: "The Heat Sheet"**

Connect is set like a track-meet heat sheet and timing board (direction seed 4bf91c7d745ec81d). Track red is the running surface: it owns the top band and the active, overdue lane as flat fields. Everything else is ink on cool infield paper, divided by one-pixel lane lines. Figures are timing numerals in condensed tabular type at four fixed sizes; states are marks on a line rather than badges or glows.

The density is a working sheet, not a dashboard of cards. Sections have no boxes: a condensed caps title sits over a two-pixel ink rule, and rows below are ruled by one-pixel lines. The one distinctive graphic is the split bar, whose length is exactly the days an ask has waited against its follow-up mark. The system is light only; heat sheets are printed.

The world lives in the form, never in the words. Copy stays plain, direct and non-gamified ("Nothing due today", "I followed up"): no race metaphors in labels, no confetti, badges, points or mascots.

**Key Characteristics:**
- Flat track-red fields for the top band, landing hero and overdue lanes; no gradients, no shadows.
- Ink on paper; one-pixel lane lines carry all division; corners at 2px at most.
- Barlow Condensed tabular numerals at four clock sizes; Barlow for UI text.
- Amber and green are lamps with one meaning each, never decoration.
- The split bar is the signature: one shared day scale per sheet.

## Colors

A single hot accent on a cool neutral ground, with two single-purpose signal lamps.

### Primary
- **Track Red** (#c2412a): the running surface. The app and auth top band, the landing hero, lane numbers, the follow-up mark on a split bar, a split bar that has run past its mark, today's bar in the weekly run, links, and the field focus ring. Text on it is solid white.
- **Deep Track** (#9c3120): hover and pressed state of track buttons, and every small red text that sits on the track tint (the due line in an overdue lane, mark labels, error alerts).
- **Track Tint** (#fbe9e5): the overdue lane field and the error alert ground.

### Secondary
- **Due Amber** (#f0a81e): the "due" lamp, used as a 25% field behind "Reconnect due" on contact rows. Never text.
- **Amber Ink** (#7d5200): text of a due lamp and due dates for reconnects (5.9:1 on white).

### Tertiary
- **Infield Green** (#2e7d4f): done and won only: the lap counter once the goal is met, "Goal met for today", satisfied password rules, success alerts.
- **Green Tint** (#e6f2ea): success alert ground.

### Neutral
- **Infield Paper** (#f6f6f3): page ground, button hover, tag ground, row hover.
- **Card White** (#ffffff): panels, inputs, default buttons, the landing sample sheet.
- **Ink** (#141414): body text, primary buttons, two-pixel section rules, split bars under the mark, met days in the weekly run.
- **Muted** (#5c5c56): secondary text, hints, column headers (6.3:1 on paper).
- **Lane Line** (#cfcfc8): every one-pixel divider, panel and input borders, day ticks on the split track.
- **Soft Line** (#e3e3dc): the track under a split bar, empty lap-counter ticks, skeleton rows.
- **Quiet Bar** (#87877f): under-goal days in the weekly bar run (3.3:1 on paper).

### Named Rules
**The Solid White Rule.** Text and icons on track red are solid white (#fff). No opacity, no tinted white, ever.

**The Deep on Tint Rule.** Small red text on the track tint uses Deep Track, not Track Red. Track Red is for large clock figures and marks.

**The Lamp Rule.** Amber means due; green means done or won. Neither is used for anything else, and neither is decoration.

**The Quiet Bar Rule.** Data bars that have not met their goal use Quiet Bar (3:1 on paper), not Soft Line; a bar must stay visible as data.

## Typography

**Display Font:** Barlow Condensed (with Barlow, system-ui), weights 500 to 700
**Body Font:** Barlow (with system-ui), weights 400 to 700

**Character:** A timing board's condensed caps over a sturdy grotesque. Condensed type carries headings, the wordmark and every number; Barlow carries reading and controls.

### Hierarchy
- **Display** (700, clamp(3rem, 8vw, 6rem), 0.9, uppercase): the landing hero headline only.
- **Headline** (700, 2.75rem, 1, uppercase): the page h1 (Today's greeting). Landing pillar heads use the same face at 1.75rem.
- **Title** (700, 1.375rem, 1, uppercase, 0.03em): section titles, always over a two-pixel ink rule.
- **Body** (400, 15px, 1.5): all UI text; secondary lines at 0.875rem in Muted; lane names at 17px semibold.
- **Label** (600, 0.875rem): form labels. Buttons are 600 at 0.8125rem (0.9375rem large).
- **Clock XL / LG / MD / SM** (700 6rem; 700 2.75rem; 700 1.875rem; 600 0.8125rem caps at 0.12em): the timing numeral. XL is the outreach count, LG the lane number, MD the days-waited clock and counters, SM column headers and mark labels.

### Named Rules
**The Four Clocks Rule.** Every figure that counts something is set in Barlow Condensed tabular at one of the four clock sizes. No other numeral sizes.

**The Wordmark Rule.** Until a mark exists, the wordmark is the word "Connect" in condensed caps at 26px, in whatever color surrounds it (white on the band).

## Layout

The app shell is a full-width track-red band (64px) over a centered column, max 80rem (max-w-7xl), with 20px gutters that widen to 40px from 640px. The landing and auth bands use a 72rem column; auth forms sit alone in a 28rem column on the paper. Today is a two-column sheet from 1024px: the heat sheet takes the flexible column and a 22rem aside holds outreach, reconnect and quick add, separated by a 40 to 48px gap. Sections stack 48px apart. Lanes are 16px tall-padded rows on a fixed grid (lane number 3rem, ask, split 9rem widening to 15rem at 1280px, clock 6.5rem); below 640px the split drops under the ask and the column header hides.

## Elevation & Depth

Flat. There are no shadows anywhere. Depth comes from field color alone: paper ground, white panels, the track-red band, and the track tint on an overdue lane. Hierarchy comes from rules: a two-pixel ink rule under a section title, one-pixel lane lines between rows.

### Named Rules
**The Flat Field Rule.** Track red and the tints are flat fields owning a whole region (band, hero, lane). The only pattern is the lane-band: one-pixel white rules every 180px at 45% in the band's bottom 6px.

## Shapes

Square-shouldered. One radius, 2px, on buttons, inputs, tags, panels and alerts; most rows and bars have none. Borders are one pixel; the only heavier line is the two-pixel ink rule under a section title and the 3px white underline marking the active nav item. Bars and lap-counter ticks are plain rectangles.

## Components

### Buttons
Standard, quiet controls; the sheet does the talking.
- **Shape:** gently squared (2px), one-pixel ink border, 600 weight at 0.8125rem, padding 6px 12px; large adds 10px 18px at 0.9375rem.
- **Default:** white with ink text; hover to paper.
- **Primary:** ink field, white text; hover to #2e2e2b. The one action per lane ("I followed up", "I sent it").
- **Track:** track-red field and border, white text; hover to Deep Track. Landing calls to action off the hero.
- **On the hero:** white field, ink text, white border.
- **Danger:** white with track-red border and text; hover fills track red with white text.
- **Disabled:** 45% opacity, not-allowed cursor. Transitions are 120ms ease-out on color only.

### Chips
- **Tag:** paper ground, one-pixel lane line, 0.75rem medium text, 1px 6px padding. Used for ask kind, contact tags, and "Coming later" on planned landing features.
- **Lamps:** "N open asks" is an ink-outlined chip; "Reconnect due" is a 25% amber field with Amber Ink text.

### Cards / Containers
- **Corner Style:** 2px.
- **Background:** white on paper.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** one-pixel lane line.
- **Internal Padding:** 24px for the getting-started panel. Most sections are unboxed: title, ink rule, ruled rows.

### Inputs / Fields
- **Style:** white, one-pixel lane line, 2px corners, 8px 12px padding; hover darkens the border to #a9a9a1; caret is track red; placeholder #75756e.
- **Focus:** two-pixel track-red outline at 0 offset with a track-red border.
- **Error:** aria-invalid turns the border track red; alerts are a track-tint field with a track-red border and Deep Track text.

### Navigation
The track-red band holds the wordmark, Today and Contacts at 15px semibold white, and Sign out at the far end. The active item carries a 3px white underline at the band's bottom edge; others underline on hover (2px, offset 8px). Lane-line stripes run along the band's bottom.

### Split Bar (signature)
A lane's waiting time drawn to scale. Each lane in a heat sheet shares one day scale: the larger of seven days and the longest waited or mark value on the sheet, so a day is the same length on every lane. The track is a 4px Soft Line strip with one-pixel Lane Line day ticks; the bar is an 8px ink rectangle as long as the days waited, turning track red once it passes the mark. The mark is a one-pixel, 20px track-red tick labelled in Clock SM Deep Track ("5d", or "SEND" for an ask not yet sent). The bar's width eases over 500ms. Beside it, the days-waited clock (Clock MD) turns track red on an overdue lane, with its due line in Deep Track.

### Lap Counter
Today's outreach as a Clock XL count over "/ goal" in Clock MD Muted, then a row of 10px ticks (one per unit up to 12, otherwise ten segments) filling track red, all green once the goal is met. Below, a seven-day bar run: today in track red, met days in ink, under-goal days in Quiet Bar.

## Do's and Don'ts

### Do:
- **Do** set text on track red in solid white (#fff).
- **Do** use Deep Track (#9c3120) for small red text on the track tint.
- **Do** keep the focus ring a two-pixel track-red outline, switching to white inside the track band or hero (lane-band, on-track).
- **Do** draw under-goal data bars in Quiet Bar (#87877f), never Soft Line.
- **Do** put every split bar on a sheet on one shared day scale, at least seven days wide.
- **Do** divide with one-pixel lane lines and head sections with condensed caps over a two-pixel ink rule.
- **Do** draw icons as authored inline SVG at a 2px stroke in currentColor.
- **Do** keep copy plain and non-gamified, in the product's own words (ask, follow-up, contact, Today).

### Don't:
- **Don't** put one-sided accent stripes on rows, cards or alerts; an overdue lane is a full tint field, not an edge.
- **Don't** put kickers or eyebrow labels above headings.
- **Don't** use Unicode glyphs (arrows, checks, stars) as icons.
- **Don't** carry track-meet vocabulary into UI copy (lanes, heats, races, laps, splits); the world is visual only.
- **Don't** add shadows, gradients, or radius above 2px.
- **Don't** use amber or green for anything but due and done.
- **Don't** add a dark theme; the system is light only.
