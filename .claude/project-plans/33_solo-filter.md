---
feature: solo-filter
status: landed
created: 2026-12-18
---
# 33 Solo filter — Alt+click one box in the left pane, Alt+click again for the rest

> **Fast-tracked, 2026-12-18:** drafted, reviewed in one round ("you can fast track this implement", every open question taken as recommended), built the same day; your try on the dev build is next.

## Goal
The left pane's filters tick on and off one box at a time.
With many seek sets, labels and changes listed, seeing just one means unticking every other box, then ticking them all back.
Alt+click on a box shows only what it filters; Alt+click on it again brings the filters back as they were.

## The ask (2026-12-18)
Your request as it came in the chat, word for word.

> I have an idea that I need to fast track but maybe it's already implemented. I forgot how. The question revolves largely around the seek result left pane. Question is whether we have a quick hotkey modifier plus mouse click on a specific item to activate only it. Inside the filters logic being, but more often than not, we find ourselves in a situation where we do want to target only a specific item and unchecking all the boxes if categories grow large is very unwieldy. The logic of this click and focus would be double. It should implement the return of the original filter setup upon additional click. So it's one click to focus and then one click to back up into original filter settings. And the shortcut should be explicitly spelled out somewhere in the label.

## Was it there already?
No.
`renderFilters` and `toneFilters` in `client/outline.js` gave each box a plain `change` handler; no modifier was read in the left pane.

## The gesture
- **Alt+click a box shows only it:** the filters as they stand are kept aside, then every other box is unticked.
  Photoshop does this with Alt+click on a layer's eye: Alt+click again restores the rest, unless you changed one by hand in between.
- **A category** (Outline, Changes, a mark set such as `seek: retention`) shows with all its tones, even ones you had unticked.
- **A tone** (a label in a mark set, *added* in Changes) shows alone, its category with it.
- **Outline unticked** unless it is what you soloed: as before, a heading stays as a plain group label over the items still shown.
- **Alt+click the same box again** restores the filters you had before, every tone included.
- **Alt+click another box** while soloed moves the solo there, starting from the filters kept aside; Alt+click on it restores them.
- **A plain click** while soloed ticks or unticks as usual and ends the solo: what you now have is yours, and Alt+click no longer goes back.
- **A set arriving meanwhile** (a new seek) shows, as a new set does, and the solo holds; the soloed set dropped (`unmark`) restores the earlier filters.
- **Kept in the tab only,** as the filters are: a reload starts with everything shown.

## Spelled out
- **A muted line under the filters:** *Alt+click a box: only it · again: back*.
  While soloed it reads *Only seek: retention · Alt+click it again, or ↶ Back* (a tone: *Only risk in decisions*), ↶ restoring on a plain click, for when you lose track of which box holds.
- **The soloed box's label** is outlined in its colour.
- **Every box's hover** says it too: *Alt+click: show only this · Alt+click again: back to your filters*; ↶ says *Back to your filters*.
- **Kept out of the labels' own text:** `tests/e2e/roundtrip.mjs` reads it, and a long label wraps.
- **The tour,** page 4's *Good to know*: one line.

## Not in
- **No ⚙ setting:** Alt+click is an action you take on purpose.
- **No keyboard path:** Alt+Space on a focused box opens Windows' window menu.
- **HTML review (31)** has no left pane yet; its outline, when built, comes with this gesture.

## Where it lives
- `client/outline.js`: the solo state (the box soloed, the `hiddenCategories` and `hiddenTones` kept aside), Alt+click read on the label's `click`, whose default cancelled leaves the box as it was, the hint line built in `renderFilters`, a soloed category dropped in `setSectionItems`.
- `client/app.css`: the hint line and the soloed label's outline.
- `tests/e2e/roundtrip.mjs`: *left pane filters: Alt+click…*, in the marks part, with screenshot `16-solo`.
- `onboarding/tour/04_marks-and-seek.md`: the line.

## Steps & gates
1. **The gesture and its hint.**
   *Gate:* e2e — with two mark sets, one with a tone unticked: Alt+click a set leaves only its items; Alt+click it again, on the box itself, brings back every box as it was, the unticked tone included; a soloed set shows all its tones; Alt+click a tone shows only it; Alt+click a second box, then on it, restores the filters from before the first; a plain click while soloed ends it; ↶ restores; the soloed set dropped restores.
   Then your try on the dev build, with a few seeks.

## Decided in review
Round 1, 2026-12-18, *Apply silently* with "you can fast track this implement": every open question as recommended.
1. **Alt+click,** not Ctrl+click: free in the left pane, and Photoshop's gesture. On the popup's label chips Ctrl tags and Alt saves the draft.
2. **A soloed category shows all its tones.**
3. **A plain click while soloed ends the solo.**
4. **↶ Back in the hint line:** in.

## Tasks
- [x] Draft (2026-12-18).
- [x] Review in edit-md, round 1.
- [x] Step 1: the gesture and its hint — the roundtrip e2e passes, 70 checks.
- [x] Your try on the dev build: showcase round 2, 2026-12-18, "proposed works".

## Decisions / notes
- A box unticked by hand stays unticked by name: a set dropped and sent again under that name comes back hidden. That was so before; a solo leaves it as it is.
