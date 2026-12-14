---
feature: fast-track-resizable-chat
status: draft
created: 2026-12-11
---
# 28 Fast track — resizable reply box and chat window

## Goal

Long follow-ups and long replies no longer fight a box of fixed size.
The reviewer drags the chat's reply box, and the chat window itself, to the size the conversation needs.

## The ask (2026-12-11, in a review of the presentations repo's drawing gallery)

- "The size of the input for a chat window in edit-md should be adjustable, mouse by mouse."
- "Sometimes the replies can get lengthy within the chips window as well."

The author asked for it on a fast track, as plan 24 was.

## What is there already

- The comment popup moves, resizes from its edges and keeps its place (plan 06).
- The left and right panes resize by their inner edge, and a double-click resets them (plan 01, C1).
- `edit-md settings` has no setting for the size of a reply box or a chat window (checked 2026-12-11).

## Steps

1. Pin down the views the ask covers: the reply box in a chat, and the chat opened from a chip in the top bar (small card or large panel); confirm with the author.
2. The reply box resizes by dragging, at least in height.
3. The chat window opened from a chip resizes from its edges, as the comment popup does.

## Open

- Whether chosen sizes are kept, and at what scope (document, session, PC), as the comment popup keeps its place.
- Whether a double-click on a resize edge resets, as for the panes.
- Whether the reply box should also grow with its text, up to a limit, before any dragging.

## Done when

The author has written a long follow-up and read a long reply in real use without the box or the window getting in the way.
