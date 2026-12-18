---
feature: chat-overview
status: active
created: 2026-12-09
---
# 27 Chat overview — every chat on one screen, searchable

## Goal
Once a review holds many chats, the strip and its hover card only find a chat you can already place.
One gesture covers the screen with every chat's content, as much of it as fits, and a search across all of them, so you find the one you want by what was said in it.

## The ask (2026-12-09, a side idea in the sealed-words review)
Raw, as dictated; misheard words left in (*ships* = chips, *charts* = chats).

<!-- 🔏 sealed s1 · the reviewer's own words, dictated 2026-12-09 · do not edit; comment beside it -->
> I have like additional site idea I'm still not quite happy with the way that ships are being presented the hyperfaction is fine however function is fine or I think we should hope to aim instead of is to have some sort of like a place where we can just hover with the mouse or click that's just invests the whole screen with some overlay that shows the content of the charts as far as it's able to so that they can be reasonably old just just really invest in in the overlay of the chats so the searching and information can be used at large because at some point people are just searching for a chat and of this part to find the right one and we should be able to meet this need Mark this up as another feature the plan
<!-- /sealed s1 -->

## What is there today
- **The strip** (`client/chats.js`, plan 16): a chip per chat in the top bar, slots that never move, `+N ▾` for the rest, 📌 pins; ⏳ due, ● unread, 🤖 the agent's own.
- **The card on hover** (01's *Next* item 10, ⚙ `chats.hoverPreview`): one chat's whole label, your last follow-up and the agent's last reply.
- **The thread panel** ⤢ (`client/thread.js`): one chat in full.
- **`edit-md thread`** and *Show* (`--thread aN`): the agent finds a chat for you when asked in words.

## The overview (decided in review, 2026-12-14)
- **Opened by** a double-click on the strip's empty background, as a double-click on a card's background in the right pane opens its chat: not on a chip or a button, and not a double-click that selects a word (round 1, a1).
  Also by a button at the end of the strip, beside `+N ▾`, which stays (a9).
  No hotkey by default (a7): ⚙ *Hotkeys* lists the action with no key, for whoever wants one.
  Never by hover: an overlay over the whole screen, opened by a pointer passing on its way to a chip, would be worse than the hunt it saves.
  Esc or a click outside closes it.
- **The overlay** covers the page: a grid of cards, one per chat, each with its label, its passage and as many turns as fit, newest last; ⏳, ● and 📌 as on the chips.
- **This document's chats only** (a10): the page holds its own threads, and no other.
- **Search** at the top, focused on open: it filters the cards by any word in any turn, the passage or the label, and highlights the hits (a2).
- **What a card shows** (a8): with no search, the label, the passage and the last turns that fit; while searching, the turns that match, with a line of context each.
  Hovering a card while searching rolls it out over its neighbours, showing more of what matched.
- **Order** (a3, a4): with no search, last active first; while searching, cards whose label matches first, then by how many hits their passage and turns hold.
- **A click on a card** closes the overlay, scrolls to its passage, and opens the chat in ⤢.
- **The agent's part:** none needed; the page has every thread already (a5).

## Room by the count, and a reader at the bottom (drafted 2026-12-18, from the showcase)
> notes on shit overview overlay especially when there is not many states it should devote much more space to the ones that are present so delay should be more dynamical and currently represented packing should be only present if that's the number of chats that warrant this reduction in space currently the overview for example has only one chat viable so opening it really wastes space it should adjust dynamically to the number of chats present and and hovering over over an item in the chat should somehow devoted this say bottom part of the screen to as much information from that actual video as it's possible that is to say rolling out the reason conversation items for me to read

Dictated; read as *chat overview*, *not many chats*, *the layout should be more dynamic*, *that actual chat*, *the recent conversation items*.
- **Room by the count:** the grid picks its columns and rows so the cards fill the overlay: one chat takes it whole, two sit side by side, four make a 2×2, six a 3×2.
  Today's packing, 300 by 240 pixels and scrolling, comes only once that many no longer fit.
  Each card shows as many turns as its size holds, as now.
- **A reader at the bottom:** hovering a card shows that chat in the overlay's lower third, its passage and its turns, newest last, scrolled to the end, as much as fits; it follows the pointer from card to card and keeps the last one when the pointer leaves the cards.
  While searching, its hits are highlighted there too.
- **A click** still closes the overlay and opens the chat in ⤢.

**Open for review**
1. **The reader replaces** today's roll-out over the neighbours while searching (recommended: one way to read more), or both?
2. **The reader's room:** the lower third, kept for it from two chats up (recommended: the cards don't jump as the pointer moves), or only once the cards get too small to show their chat whole? One chat takes the whole overlay either way.

## Steps & gates
1. **The overlay and its search.** `client/overview.js`: the double-click on the strip, the button, the hotkey action with no key, the grid, the search with its order and hits, the roll-out on hover; a click on a card closes it, scrolls to the passage and opens the chat in ⤢.
   *Gate:* in a throwaway page with twenty chats, a word said once in one reply finds that chat in under three keystrokes after the double-click, with that card first.
2. **The tour takes a line for it** (01, item 14): page 8's chats in the top bar.
3. **Real use:** a review with enough chats that the strip got in the way, and the overview found the one wanted.

## Tasks
- [x] Work it out as a plan (2026-12-14); reviewed in edit-md, round 1 the same day.
- [x] Step 1: the overlay and its search — built 2026-12-16 (`client/overview.js`, the ▦ button beside the strip with a width of its own, `hotkeys.chats.overview` with no default key, `isUnread` from the strip); gate passed in `tests/e2e/overview.mjs`, 4 checks; `roundtrip.mjs` 69 green, its strip widths now giving the button its own room.
  Searching matches every word as typed, anywhere in a card, so a part of a word finds it; while searching, a turn shows two lines around its first hit, unclamped on hover.
- [ ] Step 2: the tour's line — with onboarding (05), which goes last (01, item 17).
- [ ] Real use (step 3).
- [ ] Room by the count and the reader at the bottom: drafted 2026-12-18 from the showcase, open for review.

## Decisions / notes
- **Asking the agent to find a chat** (a6) is not this plan's: it works today, in the chat or a comment — "take me to the chat where we settled the export" — through `edit-md thread`, `events` and `show --thread`. Anything more wants a plan of its own.
