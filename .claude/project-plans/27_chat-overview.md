---
feature: chat-overview
status: draft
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

## Sketch — to be worked out with /planup
- **Opened by** a button at the end of the strip, a hotkey, and perhaps a long hover over the strip; Esc or a click outside closes it.
- **The overlay** covers the page: a grid of cards, one per chat, each with its label, its passage and as many turns as fit, newest last; ⏳, ● and 📌 as on the chips.
- **Search** at the top, focused on open: it filters the cards by any word in any turn, the passage or the label, and highlights the hits.
- **A click on a card** closes the overlay, scrolls to its passage, and opens the chat in ⤢.
- **Order:** as the strip, or last active; grouped by section of the document, perhaps.
- **The agent's part:** none needed; the page has every thread already.

## Open — for /planup
1. Hover, click or hotkey to open it, and which one by default (a ⚙ setting if two are viable)?
2. How much of each chat a card shows: the last turns, or the turns matching the search?
3. Does it replace `+N ▾`, or sit beside it?
4. One overlay for this document, or every open document of the session?

## Tasks
- [ ] Work it out with `/planup`, reviewed in edit-md.

## Decisions / notes
