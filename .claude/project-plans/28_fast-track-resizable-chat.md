---
feature: fast-track-resizable-chat
status: landed
created: 2026-12-11
---
# 28 Fast track — a resizable reply box in the chat

## Goal

Long follow-ups and long replies no longer fight a box of fixed size.
The reviewer drags the chat's reply box to the size the follow-up needs, and it grows with the text by itself.

## The ask (2026-12-11, in a review of the presentations repo's drawing gallery)

- "The size of the input for a chat window in edit-md should be adjustable, mouse by mouse."
- "Sometimes the replies can get lengthy within the chips window as well."

The author asked for it on a fast track, as plan 24 was.
First in 01's order since 2026-12-14, ahead of sealed words (29).

## What is there already (checked 2026-12-14)

- **The chat panel a chip opens** (⤢, `client/thread.js`) is a placed box (`client/floating.js`), as the comment popup is: it moves by any empty spot, resizes from all four edges and corners, and keeps its place for the document, the session or this PC through ⤢ Place.
  It has done so since plan 02, in the release too.
  Its edges are 6 px strips with no look of their own: only the cursor changes over them.
- **Its reply box** is a two-row textarea with `resize: none`: it never grows, by text or by mouse.
  The turns above it take all the rest of the panel.
- **The small card** a highlight opens is fixed at 380 px wide and at most 320 px tall; Reply and ⤢ move on to the panel.
- **The hover card** over a chip clips each message at 10 lines with a fade, and takes no pointer; its last line says *Click opens the chat*.
- `edit-md settings` has no setting for the size of a reply box or a chat window.

## Decided (2026-12-14, "roll all in")

- **Sizes are kept** by ⤢ Place's own scopes — the document, the session, this PC — together with the panel's place.
- **A double-click on a resize edge resets** it, as for the panes.
- **The reply box grows with its text** up to a limit, before any dragging.
  As waiting for the mouse is viable too, it is a ⚙ setting, growing on by default.

## Steps & gates

1. **The reply box resizes.**
   A splitter between the turns and the reply box, as the panes have: drag it up for a taller box, double-click for two rows again.
   The dragged height is the box's least; with ⚙ `chats.replyGrows` on, it grows with its text from there up to half the panel, then scrolls.
   *Keep* in ⤢ Place keeps the splitter with the panel's place; *Back to the default* resets both.
   *Gate:* in the dev build, a follow-up of twenty lines shows whole up to half the panel; the dragged height survives closing and reopening the chat; a kept place brings it back in a new tab.
2. **The small card resizes** (round 1, a2): the card a highlight opens takes the same edges and corners as the panel.
   Its place still follows the click; its size is kept for this PC, and a double-click on an edge brings back 380 × 320.
   *Gate:* a card dragged larger opens at that size on the next highlight, after a reload too.
3. **Gate of the whole plan:** a long follow-up written and a long reply read in real use, neither box in the way.

## Tasks

- [x] Step 1: the splitter, `chats.replyGrows`, kept with ⤢ Place — built 2026-12-14 (`client/thread.js`, `placedBox`'s `alsoKeep` in `client/floating.js`, a `changed` hook in `client/spoken.js` so dictated words grow the box too).
- [x] Step 2: the small card's edges and its kept size — built 2026-12-14 (`sizedBox` in `client/floating.js`).
  Both gates checked in `roundtrip.mjs`, one new check; 69 checks and the 257 unit tests pass. Deployed to the dev build for your try.
- [ ] Real use (step 3).

## Decisions / notes

- **The ask is the reply box alone** (round 1, a1 and its follow-up): the panel resizes and you found it does; what stays fixed at two rows, however large the panel, is the box you dictate into, and a larger panel only gives the turns more room.
  So the step that would have shown the panel's edges is dropped.
- **The small card resizes too** (round 1, a2): leaving it as a glance was rejected.
- **The reply box grows by itself up to half the panel** (round 1, a3), not a fixed number of lines.
